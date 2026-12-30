import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import { createTemplateWorkspaceBundle } from '@/data/templates';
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

describe('Phase 3 Sub-stage 2: Activities, Tasks & Configurable Lead Conversion', () => {
  let repo: LocalStorageRepository;

  beforeEach(() => {
    repo = new LocalStorageRepository(new MockStorage(), 'p3_s2_test');
  });

  it('persists manual call/email/meeting/attachment logs and linked tasks', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'clinic',
      goals: ['operational', 'collaborative'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    const wsId = bundle.workspace.id;
    const contact = bundle.records.find((r) => r.objectId.includes('contacts'))!;

    await repo.addActivity(wsId, {
      id: generateId('act'),
      workspaceId: wsId,
      recordId: contact.id,
      objectId: contact.objectId,
      type: 'attachment',
      title: 'Lab_Report.pdf',
      attachmentMeta: { name: 'Lab_Report.pdf', sizeLabel: '245 KB', mime: 'application/pdf' },
      createdBy: bundle.teamMembers[0].id,
      createdAt: new Date().toISOString(),
    });

    await repo.upsertTask(wsId, {
      id: 'tsk_test_1',
      workspaceId: wsId,
      title: 'Call patient with lab report',
      dueDate: '2027-01-10',
      completed: false,
      priority: 'high',
      linkedRecordId: contact.id,
      linkedObjectId: contact.objectId,
      assigneeId: bundle.teamMembers[1]?.id,
      createdAt: new Date().toISOString(),
    });

    const acts = await repo.listActivities(wsId, contact.id);
    expect(acts.some((a) => a.type === 'attachment' && a.title === 'Lab_Report.pdf')).toBe(true);

    const tasks = await repo.listTasks(wsId);
    expect(tasks.some((t) => t.id === 'tsk_test_1' && t.assigneeId === bundle.teamMembers[1]?.id)).toBe(true);
  });

  it('performs configurable lead conversion even after objects are renamed', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational'],
      teamSize: 'just_me',
    });
    // Rename Lead & Contact & Deal objects to verify conversion relies on IDs + LeadConversionConfig, not hardcoded names
    const leadObj = bundle.objects.find((o) => o.slug === 'leads')!;
    const contactObj = bundle.objects.find((o) => o.slug === 'contacts')!;
    const dealObj = bundle.objects.find((o) => o.slug === 'deals')!;
    leadObj.singularName = 'Prospect';
    contactObj.singularName = 'Learner';
    dealObj.singularName = 'Enrollment';

    await repo.saveWorkspaceBundle(bundle);
    const wsId = bundle.workspace.id;
    const cfg = bundle.leadConversionConfig!;
    const leadRec = bundle.records.find((r) => r.objectId === cfg.sourceObjectId)!;

    // Simulate conversion using LeadConversionConfig
    const contactData: Record<string, unknown> = {};
    for (const m of cfg.contactFieldMappings) {
      if (leadRec.data[m.sourceFieldKey] !== undefined) {
        contactData[m.targetFieldKey] = leadRec.data[m.sourceFieldKey];
      }
    }
    const newContact = await repo.createRecord(wsId, {
      id: 'rec_conv_contact',
      workspaceId: wsId,
      objectId: cfg.targetContactObjectId,
      data: contactData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const dealData: Record<string, unknown> = {};
    for (const m of cfg.dealFieldMappings) {
      if (leadRec.data[m.sourceFieldKey] !== undefined) {
        dealData[m.targetFieldKey] = leadRec.data[m.sourceFieldKey];
      }
    }
    dealData.contact = newContact.id;
    await repo.createRecord(wsId, {
      id: 'rec_conv_deal',
      workspaceId: wsId,
      objectId: cfg.targetDealObjectId!,
      data: dealData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await repo.updateRecord(wsId, leadRec.id, {
      data: { ...leadRec.data, [cfg.statusFieldKey!]: cfg.convertedStatusValue },
    });

    const loadedContacts = await repo.listRecords(wsId, contactObj.id);
    const loadedDeals = await repo.listRecords(wsId, dealObj.id);
    const loadedLead = (await repo.listRecords(wsId, leadObj.id)).find((r) => r.id === leadRec.id)!;

    expect(loadedContacts.some((c) => c.id === 'rec_conv_contact' && c.data.name === leadRec.data.name)).toBe(true);
    expect(loadedDeals.some((d) => d.id === 'rec_conv_deal' && d.data.contact === 'rec_conv_contact')).toBe(true);
    expect(loadedLead.data[cfg.statusFieldKey!]).toBe(cfg.convertedStatusValue);
  });
});
