import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import {
  createBlankWorkspaceBundle,
  createTemplateWorkspaceBundle,
} from '@/data/templates';
import {
  cloneBundleIntoWorkspace,
  validateConfigImportJson,
} from '@/lib/customization';
import type { ActivityItem, TaskItem } from '@/types/crm';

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

describe('Full Workspace Backup & Restore (Cross-Workspace ID Remapping)', () => {
  let storage: MockStorage;
  let repo: LocalStorageRepository;

  beforeEach(() => {
    storage = new MockStorage();
    repo = new LocalStorageRepository(storage, 'backup_restore_test');
  });

  it('restores ALL entities (records, relations, team, tasks, activities, mentions, attachments) with zero dangling source IDs', async () => {
    // 1. Create a rich source workspace
    const source = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational', 'analytical', 'collaborative', 'strategic'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(source);
    const srcWsId = source.workspace.id;

    const contactsObj = source.objects.find((o) => o.slug === 'contacts')!;
    const dealsObj = source.objects.find((o) => o.slug === 'deals')!;
    const contactRec = source.records.find((r) => r.objectId === contactsObj.id)!;
    const dealRec = source.records.find((r) => r.objectId === dealsObj.id)!;
    const member0 = source.teamMembers[0];
    const member1 = source.teamMembers[1];
    const member2 = source.teamMembers[2];

    // Add assigned/unassigned and completed/pending tasks with reminders
    const extraTasks: TaskItem[] = [
      {
        id: 'tsk_assigned_pending',
        workspaceId: srcWsId,
        title: 'Assigned pending task',
        dueDate: '2027-01-12',
        reminderAt: '2027-01-11T09:00:00Z',
        completed: false,
        priority: 'high',
        linkedRecordId: contactRec.id,
        linkedObjectId: contactsObj.id,
        assigneeId: member1.id,
        createdAt: '2026-12-30T05:00:00Z',
      },
      {
        id: 'tsk_unassigned_done',
        workspaceId: srcWsId,
        title: 'Unassigned completed task',
        dueDate: '2026-12-25',
        completed: true,
        priority: 'low',
        linkedRecordId: dealRec.id,
        linkedObjectId: dealsObj.id,
        assigneeId: undefined,
        createdAt: '2026-12-20T05:00:00Z',
      },
    ];
    for (const t of extraTasks) await repo.upsertTask(srcWsId, t);

    // Add all 5 activity types (note, call, email, meeting, attachment) with mentions
    const extraActivities: ActivityItem[] = [
      {
        id: 'act_note',
        workspaceId: srcWsId,
        recordId: contactRec.id,
        objectId: contactsObj.id,
        type: 'note',
        title: 'Important note',
        body: 'Needs scholarship call',
        mentions: [member1.id, member2.id],
        createdBy: member0.id,
        createdAt: '2026-12-30T06:00:00Z',
      },
      {
        id: 'act_call',
        workspaceId: srcWsId,
        recordId: contactRec.id,
        objectId: contactsObj.id,
        type: 'call',
        title: 'Discovery call',
        createdBy: member1.id,
        createdAt: '2026-12-30T06:10:00Z',
      },
      {
        id: 'act_email',
        workspaceId: srcWsId,
        recordId: dealRec.id,
        objectId: dealsObj.id,
        type: 'email',
        title: 'Brochure email sent',
        createdBy: member0.id,
        createdAt: '2026-12-30T06:20:00Z',
      },
      {
        id: 'act_meeting',
        workspaceId: srcWsId,
        recordId: dealRec.id,
        objectId: dealsObj.id,
        type: 'meeting',
        title: 'Campus tour',
        mentions: [member2.id],
        createdBy: member2.id,
        createdAt: '2026-12-30T06:30:00Z',
      },
      {
        id: 'act_attachment',
        workspaceId: srcWsId,
        recordId: contactRec.id,
        objectId: contactsObj.id,
        type: 'attachment',
        title: 'Fee_Schedule_2027.pdf',
        attachmentMeta: {
          name: 'Fee_Schedule_2027.pdf',
          sizeLabel: '412 KB',
          mime: 'application/pdf',
        },
        createdBy: member0.id,
        createdAt: '2026-12-30T06:40:00Z',
      },
    ];
    for (const a of extraActivities) await repo.addActivity(srcWsId, a);

    // 2. Export full backup from source workspace
    const srcBundle = (await repo.getWorkspaceBundle(srcWsId))!;
    const json = await repo.exportWorkspaceConfigJson(srcWsId);
    const validated = validateConfigImportJson(json);
    expect(validated.valid).toBe(true);
    if (!validated.valid) return;

    // 3. Create fresh destination workspace & import
    const destBlank = createBlankWorkspaceBundle({ workspaceName: 'Restored Workspace' });
    await repo.saveWorkspaceBundle(destBlank);
    const destWsId = destBlank.workspace.id;

    const cloned = cloneBundleIntoWorkspace(validated.bundle, destWsId, destBlank.workspace.name);
    await repo.saveWorkspaceBundle(cloned);

    // 4. Reload from fresh repository instance (simulating page refresh)
    const reloadedRepo = new LocalStorageRepository(storage, 'backup_restore_test');
    const restored = (await reloadedRepo.getWorkspaceBundle(destWsId))!;

    // Entity counts must match source exactly
    expect(restored.objects.length).toBe(srcBundle.objects.length);
    expect(restored.records.length).toBe(srcBundle.records.length);
    expect(restored.teamMembers.length).toBe(srcBundle.teamMembers.length);
    expect(restored.tasks.length).toBe(srcBundle.tasks.length);
    expect(restored.activities.length).toBe(srcBundle.activities.length);
    expect(restored.views.length).toBe(srcBundle.views.length);
    expect(restored.widgets.length).toBe(srcBundle.widgets.length);
    expect(restored.automations.length).toBe(srcBundle.automations.length);
    expect(restored.goals.length).toBe(srcBundle.goals.length);
    expect(restored.segments.length).toBe(srcBundle.segments.length);

    // Collect all source IDs to guarantee zero leakage into destination
    const srcObjIds = new Set(srcBundle.objects.map((o) => o.id));
    const srcRecIds = new Set(srcBundle.records.map((r) => r.id));
    const srcMemIds = new Set(srcBundle.teamMembers.map((m) => m.id));
    const srcTaskIds = new Set(srcBundle.tasks.map((t) => t.id));
    const srcActIds = new Set(srcBundle.activities.map((a) => a.id));

    const destObjIds = new Set(restored.objects.map((o) => o.id));
    const destRecIds = new Set(restored.records.map((r) => r.id));
    const destMemIds = new Set(restored.teamMembers.map((m) => m.id));

    for (const o of restored.objects) {
      expect(o.workspaceId).toBe(destWsId);
      expect(srcObjIds.has(o.id)).toBe(false);
    }
    for (const m of restored.teamMembers) {
      expect(m.workspaceId).toBe(destWsId);
      expect(srcMemIds.has(m.id)).toBe(false);
    }
    for (const r of restored.records) {
      expect(r.workspaceId).toBe(destWsId);
      expect(srcRecIds.has(r.id)).toBe(false);
      expect(destObjIds.has(r.objectId)).toBe(true);
      if (r.assigneeId) {
        expect(srcMemIds.has(r.assigneeId)).toBe(false);
        expect(destMemIds.has(r.assigneeId)).toBe(true);
      }
      if (r.lineItems) {
        for (const li of r.lineItems) {
          if (li.productRecordId) {
            expect(srcRecIds.has(li.productRecordId)).toBe(false);
            expect(destRecIds.has(li.productRecordId)).toBe(true);
          }
        }
      }
    }

    // Verify task integrity & remapped links/assignees
    const restoredPending = restored.tasks.find((t) => t.title === 'Assigned pending task')!;
    const restoredDone = restored.tasks.find((t) => t.title === 'Unassigned completed task')!;
    expect(restoredPending).toBeDefined();
    expect(srcTaskIds.has(restoredPending.id)).toBe(false);
    expect(restoredPending.completed).toBe(false);
    expect(restoredPending.priority).toBe('high');
    expect(restoredPending.reminderAt).toBe('2027-01-11T09:00:00Z');
    expect(destRecIds.has(restoredPending.linkedRecordId!)).toBe(true);
    expect(destObjIds.has(restoredPending.linkedObjectId!)).toBe(true);
    expect(destMemIds.has(restoredPending.assigneeId!)).toBe(true);
    expect(srcMemIds.has(restoredPending.assigneeId!)).toBe(false);

    expect(restoredDone.completed).toBe(true);
    expect(restoredDone.assigneeId).toBeUndefined();

    // Verify all 5 activity types, mentions & attachment metadata
    const noteAct = restored.activities.find((a) => a.title === 'Important note')!;
    const attachAct = restored.activities.find((a) => a.type === 'attachment')!;
    expect(noteAct).toBeDefined();
    expect(srcActIds.has(noteAct.id)).toBe(false);
    expect(destRecIds.has(noteAct.recordId)).toBe(true);
    expect(destObjIds.has(noteAct.objectId)).toBe(true);
    expect(destMemIds.has(noteAct.createdBy)).toBe(true);
    expect(srcMemIds.has(noteAct.createdBy)).toBe(false);
    expect(noteAct.mentions).toHaveLength(2);
    expect(noteAct.mentions!.every((mid) => destMemIds.has(mid) && !srcMemIds.has(mid))).toBe(true);

    expect(attachAct.attachmentMeta?.name).toBe('Fee_Schedule_2027.pdf');
    expect(attachAct.attachmentMeta?.sizeLabel).toBe('412 KB');
    expect(restored.activities.some((a) => a.type === 'call')).toBe(true);
    expect(restored.activities.some((a) => a.type === 'email')).toBe(true);
    expect(restored.activities.some((a) => a.type === 'meeting')).toBe(true);
  });

  it('rejects malformed or inconsistent backups without modifying the destination workspace', async () => {
    const dest = createBlankWorkspaceBundle({ workspaceName: 'Protected Dest' });
    await repo.saveWorkspaceBundle(dest);

    const badPayloads = [
      '',
      '{broken',
      JSON.stringify({ workspace: { id: 'x', name: 'Bad' }, objects: 'not-an-array' }),
      JSON.stringify({
        workspace: { id: 'x', name: 'Bad', industry: 'other', teamSize: 'just_me', enabledModules: { operational: false, analytical: false, collaborative: false, strategic: false }, createdAt: '2026-12-30' },
        objects: [{ id: 'obj_1', slug: 'contacts', fields: [] }],
        records: [{ id: 'r1', objectId: 'missing_obj', data: {} }],
      }),
    ];

    for (const payload of badPayloads) {
      const res = validateConfigImportJson(payload);
      expect(res.valid).toBe(false);
    }

    // Destination workspace remains completely untouched
    const stillDest = await repo.getWorkspaceBundle(dest.workspace.id);
    expect(stillDest?.workspace.name).toBe('Protected Dest');
    expect(stillDest?.objects).toHaveLength(1);
    expect(stillDest?.records).toHaveLength(0);
  });
});
