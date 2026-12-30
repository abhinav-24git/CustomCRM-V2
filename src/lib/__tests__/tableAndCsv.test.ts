import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import { createTemplateWorkspaceBundle } from '@/data/templates';
import { applyFilters } from '@/lib/rulesEngine';
import { exportRecordsToCsv, parseCsvWithValidation } from '@/lib/csv';
import { generateId } from '@/lib/formatters';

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

describe('Phase 3 Sub-stage 1: Table Filtering, Saved Views, Record CRUD & CSV', () => {
  let repo: LocalStorageRepository;

  beforeEach(() => {
    repo = new LocalStorageRepository(new MockStorage(), 'p3_s1_test');
  });

  it('filters records accurately by multiple operators', () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational'],
      teamSize: '2_10',
    });
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
    const deals = bundle.records.filter((r) => r.objectId === dealsObj.id);

    const highValue = applyFilters(deals, [
      { fieldKey: 'amount', operator: 'gt', value: 100000 },
    ]);
    expect(highValue.every((d) => Number(d.data.amount) > 100000)).toBe(true);
    expect(highValue.length).toBeGreaterThan(0);

    const enrolled = applyFilters(deals, [
      { fieldKey: 'stage', operator: 'equals', value: 'enrolled' },
    ]);
    expect(enrolled.length).toBe(1);
  });

  it('persists saved views, grouping, sorting, and record CRUD across reloads', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'real_estate',
      goals: ['operational'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    const wsId = bundle.workspace.id;
    const contactsObj = bundle.objects.find((o) => o.slug === 'contacts')!;

    // Create record
    const created = await repo.createRecord(wsId, {
      id: generateId('rec'),
      workspaceId: wsId,
      objectId: contactsObj.id,
      data: { name: 'Kiran Desai', email: 'kiran@example.com', city: 'Surat' },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(created.data.name).toBe('Kiran Desai');

    // Inline edit record
    await repo.updateRecord(wsId, created.id, {
      data: { ...created.data, city: 'Vadodara' },
    });

    // Save custom view with grouping & sorting
    await repo.upsertView(wsId, {
      id: 'view_custom_1',
      workspaceId: wsId,
      objectId: contactsObj.id,
      name: 'By City',
      type: 'table',
      filters: [],
      groupByFieldKey: 'city',
      sortBy: { fieldKey: 'name', direction: 'asc' },
      isDefault: true,
    });

    const loadedRecords = await repo.listRecords(wsId, contactsObj.id);
    const updated = loadedRecords.find((r) => r.id === created.id)!;
    expect(updated.data.city).toBe('Vadodara');

    const views = await repo.listViews(wsId, contactsObj.id);
    const customView = views.find((v) => v.id === 'view_custom_1')!;
    expect(customView.groupByFieldKey).toBe('city');
    expect(customView.sortBy?.direction).toBe('asc');

    // Delete record
    await repo.deleteRecord(wsId, created.id);
    const afterDelete = await repo.listRecords(wsId, contactsObj.id);
    expect(afterDelete.some((r) => r.id === created.id)).toBe(false);
  });

  it('exports CSV and validates malformed/invalid CSV rows on import', () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'other',
      goals: ['operational'],
      teamSize: 'just_me',
    });
    const leadsObj = bundle.objects.find((o) => o.slug === 'leads')!;
    const leads = bundle.records.filter((r) => r.objectId === leadsObj.id);

    const csvOut = exportRecordsToCsv(leadsObj, leads, bundle.records);
    expect(csvOut).toContain('Name');
    expect(csvOut).toContain('Rohan Kulkarni');

    const badAndGoodCsv = [
      'Name,Email,Est. Value,Status',
      'Meenakshi Sundaram,meenakshi@example.com,350000,New',
      ',bad-email,not-a-number,UnknownStage',
    ].join('\n');

    const result = parseCsvWithValidation(badAndGoodCsv, leadsObj);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0].name).toBe('Meenakshi Sundaram');
    expect(result.validRows[0].budget).toBe(350000);
    expect(result.validRows[0].stage).toBe('new');

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rowNumber).toBe(3);
    expect(result.errors[0].message).toContain('Missing required field');
    expect(result.errors[0].message).toContain('not a valid email');
    expect(result.errors[0].message).toContain('must be a valid number');
    expect(result.errors[0].message).toContain('unknown option');
  });
});
