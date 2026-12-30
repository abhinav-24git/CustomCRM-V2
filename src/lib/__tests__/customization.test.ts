import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import { createBlankWorkspaceBundle } from '@/data/templates';
import {
  assessFieldTypeChange,
  cloneBundleIntoWorkspace,
  convertRecordFieldValues,
  createCustomObjectDefinition,
  generateUniqueFieldKey,
  reorderById,
  validateConfigImportJson,
} from '@/lib/customization';
import { buildCalendarEvents } from '@/lib/calendar';
import { computeStageCurrencyTotal } from '@/lib/kanban';
import type { CrmRecord, FieldDefinition } from '@/types/crm';

class MockStorage {
  private data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

describe('Phase 4: No-Code Customization, Data Integrity & Acceptance Test', () => {
  let storage: MockStorage;
  let repo: LocalStorageRepository;

  beforeEach(() => {
    storage = new MockStorage();
    repo = new LocalStorageRepository(storage, 'p4_test');
  });

  it('keeps field keys unique & stable when labels are renamed', () => {
    const existing: FieldDefinition[] = [
      { id: '1', key: 'name', label: 'Full Name', type: 'text', order: 0 },
      { id: '2', key: 'email', label: 'Email', type: 'email', order: 1 },
    ];
    expect(generateUniqueFieldKey('Email', existing)).toBe('email_2');
    expect(generateUniqueFieldKey('Purchase Date', existing)).toBe('purchase_date');
  });

  it('blocks incompatible field-type changes and converts safe ones', () => {
    const field: FieldDefinition = {
      id: 'f1',
      key: 'score',
      label: 'Score',
      type: 'text',
      order: 0,
    };

    const badRecords: CrmRecord[] = [
      { id: 'r1', workspaceId: 'ws', objectId: 'o', data: { score: '100' }, createdAt: '', updatedAt: '' },
      { id: 'r2', workspaceId: 'ws', objectId: 'o', data: { score: 'abc' }, createdAt: '', updatedAt: '' },
    ];
    const blocked = assessFieldTypeChange(field, 'number', badRecords);
    expect(blocked.safe).toBe(false);
    expect(blocked.incompatibleCount).toBe(1);

    const goodRecords: CrmRecord[] = [
      { id: 'r1', workspaceId: 'ws', objectId: 'o', data: { score: '₹1,250' }, createdAt: '', updatedAt: '' },
      { id: 'r2', workspaceId: 'ws', objectId: 'o', data: { score: '500' }, createdAt: '', updatedAt: '' },
    ];
    const safe = assessFieldTypeChange(field, 'currency', goodRecords);
    expect(safe.safe).toBe(true);
    expect(safe.convertibleCount).toBe(2);

    const converted = convertRecordFieldValues(goodRecords, 'score', 'currency');
    expect(converted[0].data.score).toBe(1250);
    expect(converted[1].data.score).toBe(500);
  });

  it('rejects invalid imported config JSON without throwing or mutating data', () => {
    expect(validateConfigImportJson('').valid).toBe(false);
    expect(validateConfigImportJson('{not valid json').valid).toBe(false);
    expect(validateConfigImportJson('{"hello":"world"}').valid).toBe(false);
    expect(validateConfigImportJson('{"workspace":{"id":"x"}}').valid).toBe(false);
  });

  it('reorders objects cleanly', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(reorderById(items, 'c', 'a').map((x) => x.id)).toEqual(['c', 'a', 'b']);
  });

  it('CRITICAL ACCEPTANCE TEST: blank workspace -> Vehicle object -> fields -> relation -> pipeline -> records -> export -> import into fresh blank workspace', async () => {
    // 1. Start with a completely blank workspace (Contacts only, 0 records, 0 modules)
    const blank1 = createBlankWorkspaceBundle({ workspaceName: 'AutoCare Blank 1' });
    await repo.saveWorkspaceBundle(blank1);
    const ws1 = blank1.workspace.id;
    const contactsObj = blank1.objects[0];

    // Add a customer contact record to link to
    const customerRec = await repo.createRecord(ws1, {
      id: 'rec_cust_1',
      workspaceId: ws1,
      objectId: contactsObj.id,
      data: { name: 'Ramesh Iyer', email: 'ramesh@example.com', phone: '+91 98000 99999' },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // 2. Create custom object "Vehicle" with pipeline
    const vehicleObj = createCustomObjectDefinition({
      workspaceId: ws1,
      singularName: 'Vehicle',
      pluralName: 'Vehicles',
      icon: 'Package',
      navOrder: 1,
      hasPipeline: true,
    });

    // 3. Add fields: Registration Number, Make, Model, Purchase Date, Price, Customer (relation)
    vehicleObj.fields.push(
      { id: 'f_reg', key: 'registration_number', label: 'Registration Number', type: 'text', required: true, showInTable: true, showInDetail: true, showInCreateForm: true, order: 2 },
      { id: 'f_make', key: 'make', label: 'Make', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 3 },
      { id: 'f_model', key: 'model', label: 'Model', type: 'text', showInTable: true, showInDetail: true, showInCreateForm: true, order: 4 },
      { id: 'f_pdate', key: 'purchase_date', label: 'Purchase Date', type: 'date', showInTable: true, showInDetail: true, showInCreateForm: true, order: 5 },
      { id: 'f_price', key: 'price', label: 'Service Quote', type: 'currency', showInTable: true, showInDetail: true, showInCreateForm: true, order: 6 },
      { id: 'f_cust', key: 'customer', label: 'Customer', type: 'relation', relationObjectId: contactsObj.id, showInTable: true, showInDetail: true, showInCreateForm: true, order: 7 }
    );
    vehicleObj.dateFieldKey = 'purchase_date';
    vehicleObj.stages = [
      { id: 'intake', label: 'Intake', color: '#6366f1', order: 0 },
      { id: 'servicing', label: 'In Service', color: '#f59e0b', order: 1 },
      { id: 'ready', label: 'Ready for Delivery', color: '#10b981', order: 2, isWon: true },
    ];
    await repo.upsertObject(ws1, vehicleObj);

    // 4. Create Vehicle records
    await repo.createRecord(ws1, {
      id: 'rec_veh_1',
      workspaceId: ws1,
      objectId: vehicleObj.id,
      data: {
        name: 'Tata Nexon EV',
        registration_number: 'KA-01-MJ-4421',
        make: 'Tata',
        model: 'Nexon EV Max',
        purchase_date: '2026-12-15',
        price: 18500,
        stage: 'servicing',
        customer: customerRec.id,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // 5. Verify compatibility with Kanban totals & Calendar events
    const ws1Records = await repo.listRecords(ws1, vehicleObj.id);
    const totals = computeStageCurrencyTotal(vehicleObj, ws1Records);
    expect(totals.total).toBe(18500);

    const calEvents = buildCalendarEvents({
      object: vehicleObj,
      records: ws1Records,
      tasks: [],
      dateFieldKey: 'purchase_date',
      includeTasks: false,
    });
    expect(calEvents).toHaveLength(1);
    expect(calEvents[0].title).toBe('Tata Nexon EV');

    // 6. Export config JSON & simulate reload
    const exportedJson = await repo.exportWorkspaceConfigJson(ws1);
    const validation = validateConfigImportJson(exportedJson);
    expect(validation.valid).toBe(true);
    if (!validation.valid) return;

    // 7. Import into a fresh blank workspace & verify restoration + isolation
    const blank2 = createBlankWorkspaceBundle({ workspaceName: 'AutoCare Restored' });
    await repo.saveWorkspaceBundle(blank2);
    const cloned = cloneBundleIntoWorkspace(
      validation.bundle,
      blank2.workspace.id,
      blank2.workspace.name
    );
    await repo.saveWorkspaceBundle(cloned);

    const reloadedRepo = new LocalStorageRepository(storage, 'p4_test');
    const restoredBundle = await reloadedRepo.getWorkspaceBundle(blank2.workspace.id);
    expect(restoredBundle).not.toBeNull();
    const restoredVehicleObj = restoredBundle!.objects.find((o) => o.slug === 'vehicles')!;
    expect(restoredVehicleObj).toBeDefined();
    expect(restoredVehicleObj.workspaceId).toBe(blank2.workspace.id);
    expect(restoredVehicleObj.fields.some((f) => f.key === 'registration_number')).toBe(true);
    expect(restoredVehicleObj.stages).toHaveLength(3);

    // Relation target ID was remapped cleanly to the new workspace's Contacts object
    const restoredContactsObj = restoredBundle!.objects.find((o) => o.slug === 'contacts')!;
    const custField = restoredVehicleObj.fields.find((f) => f.key === 'customer')!;
    expect(custField.relationObjectId).toBe(restoredContactsObj.id);

    // Original workspace remains isolated and untouched
    const originalBundle = await reloadedRepo.getWorkspaceBundle(ws1);
    expect(originalBundle?.objects.find((o) => o.slug === 'vehicles')?.id).toBe(vehicleObj.id);
  });
});
