import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import { createBlankWorkspaceBundle, createTemplateWorkspaceBundle } from '@/data/templates';
import { appendStageHistory } from '@/lib/stageHistory';
import { computeFunnelConversion } from '@/lib/analytics';
import { cloneBundleIntoWorkspace, validateConfigImportJson } from '@/lib/customization';
import { evaluateAutomations } from '@/lib/automations';
import type { AutomationRule, CrmRecord, ObjectDefinition } from '@/types/crm';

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

describe('Historical Stage Tracking & Funnel Accuracy', () => {
  const wsId = 'ws_hist';
  const pipelineObj: ObjectDefinition = {
    id: 'obj_deals',
    workspaceId: wsId,
    slug: 'deals',
    singularName: 'Deal',
    pluralName: 'Deals',
    icon: 'Briefcase',
    isSystem: true,
    hidden: false,
    navOrder: 0,
    primaryFieldKey: 'name',
    hasPipeline: true,
    pipelineFieldKey: 'stage',
    stages: [
      { id: 'new', label: 'New', color: '#6366f1', order: 0 },
      { id: 'qual', label: 'Qualified', color: '#0ea5e9', order: 1 },
      { id: 'prop', label: 'Proposal', color: '#f59e0b', order: 2 },
      { id: 'won', label: 'Won', color: '#10b981', order: 3, isWon: true },
      { id: 'lost', label: 'Lost', color: '#64748b', order: 4, isLost: true },
    ],
    fields: [
      { id: 'f1', key: 'name', label: 'Name', type: 'text', order: 0 },
      { id: 'f2', key: 'stage', label: 'Stage', type: 'select', order: 1 },
      { id: 'f3', key: 'amount', label: 'Amount', type: 'currency', order: 2 },
    ],
  };

  let repo: LocalStorageRepository;
  beforeEach(() => {
    repo = new LocalStorageRepository(new MockStorage(), 'stage_hist_test');
  });

  it('1 Won + 9 Lost records with history: Lost records count in every stage they actually reached', () => {
    const records: CrmRecord[] = [];
    // 1 Won record: new -> qual -> prop -> won
    records.push({
      id: 'w1',
      workspaceId: wsId,
      objectId: 'obj_deals',
      data: { name: 'Won 1', stage: 'won', amount: 100000 },
      stageHistory: [
        { stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' },
        { stageId: 'qual', enteredAt: '2026-12-02T00:00:00Z' },
        { stageId: 'prop', enteredAt: '2026-12-03T00:00:00Z' },
        { stageId: 'won', enteredAt: '2026-12-04T00:00:00Z' },
      ],
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-04T00:00:00Z',
    });

    // 9 Lost records:
    // - 4 lost after 'new'
    // - 3 lost after 'qual'
    // - 2 lost after 'prop'
    for (let i = 0; i < 4; i++) {
      records.push({
        id: `l_new_${i}`,
        workspaceId: wsId,
        objectId: 'obj_deals',
        data: { name: `Lost New ${i}`, stage: 'lost', amount: 10000 },
        stageHistory: [
          { stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' },
          { stageId: 'lost', enteredAt: '2026-12-02T00:00:00Z' },
        ],
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-02T00:00:00Z',
      });
    }
    for (let i = 0; i < 3; i++) {
      records.push({
        id: `l_qual_${i}`,
        workspaceId: wsId,
        objectId: 'obj_deals',
        data: { name: `Lost Qual ${i}`, stage: 'lost', amount: 10000 },
        stageHistory: [
          { stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' },
          { stageId: 'qual', enteredAt: '2026-12-02T00:00:00Z' },
          { stageId: 'lost', enteredAt: '2026-12-03T00:00:00Z' },
        ],
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-03T00:00:00Z',
      });
    }
    for (let i = 0; i < 2; i++) {
      records.push({
        id: `l_prop_${i}`,
        workspaceId: wsId,
        objectId: 'obj_deals',
        data: { name: `Lost Prop ${i}`, stage: 'lost', amount: 10000 },
        stageHistory: [
          { stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' },
          { stageId: 'qual', enteredAt: '2026-12-02T00:00:00Z' },
          { stageId: 'prop', enteredAt: '2026-12-03T00:00:00Z' },
          { stageId: 'lost', enteredAt: '2026-12-04T00:00:00Z' },
        ],
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-04T00:00:00Z',
      });
    }

    const res = computeFunnelConversion(pipelineObj, records, 'amount');
    // Reached counts:
    // new: 10 (1 won + 9 lost)
    // qual: 6 (1 won + 3 lost_qual + 2 lost_prop)
    // prop: 3 (1 won + 2 lost_prop)
    // won: 1
    expect(res.steps.map((s) => s.reachedCount)).toEqual([10, 6, 3, 1]);
    // Step conversions: new=100%, qual=6/10=60%, prop=3/6=50%, won=1/3=33.3%
    expect(res.steps.map((s) => s.conversionFromPrev)).toEqual([100, 60, 50, 33.3]);
    expect(res.totalRecords).toBe(10);
    expect(res.wonCount).toBe(1);
    expect(res.lostCount).toBe(9);
    expect(res.hasIncompleteHistory).toBe(false);
    expect(res.overallWinRate).toBe(10);
  });

  it('counts records moving backwards and revisiting stages only once per stage', () => {
    let history = appendStageHistory([], 'new', '2026-12-01T00:00:00Z');
    history = appendStageHistory(history, 'qual', '2026-12-02T00:00:00Z');
    // Move backwards to 'new'
    history = appendStageHistory(history, 'new', '2026-12-03T00:00:00Z');
    // Consecutive duplicate ignored
    history = appendStageHistory(history, 'new', '2026-12-03T01:00:00Z');
    // Revisit 'qual' and move to 'prop'
    history = appendStageHistory(history, 'qual', '2026-12-04T00:00:00Z');
    history = appendStageHistory(history, 'prop', '2026-12-05T00:00:00Z');

    expect(history).toHaveLength(5);

    const rec: CrmRecord = {
      id: 'rec_rev',
      workspaceId: wsId,
      objectId: 'obj_deals',
      data: { name: 'Revisit Deal', stage: 'prop', amount: 50000 },
      stageHistory: history,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-05T00:00:00Z',
    };

    const res = computeFunnelConversion(pipelineObj, [rec], 'amount');
    // Distinct count per stage MUST be 1, never 2!
    expect(res.steps.map((s) => s.reachedCount)).toEqual([1, 1, 1, 0]);
  });

  it('tracks automation-driven stage changes into stageHistory', () => {
    const rec: CrmRecord = {
      id: 'rec_auto',
      workspaceId: wsId,
      objectId: 'obj_deals',
      data: { name: 'Auto Deal', stage: 'new' },
      stageHistory: [{ stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' }],
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    };

    const rule: AutomationRule = {
      id: 'auto_stage',
      workspaceId: wsId,
      name: 'Auto-qualify new deals',
      enabled: true,
      trigger: { type: 'record_created', objectId: 'obj_deals' },
      action: { type: 'update_field', fieldKey: 'stage', value: 'qual' },
    };

    const autoRes = evaluateAutomations({
      eventType: 'record_created',
      record: rec,
      object: pipelineObj,
      rules: [rule],
      existingTasks: [],
      workspaceId: wsId,
    });
    expect(autoRes.fieldPatches.stage).toBe('qual');

    const updatedHistory = appendStageHistory(
      rec.stageHistory,
      String(autoRes.fieldPatches.stage),
      '2026-12-01T00:00:05Z'
    );
    expect(updatedHistory.map((h) => h.stageId)).toEqual(['new', 'qual']);
  });

  it('counts legacy lost records without history in first stage only and flags incomplete history', () => {
    const legacyLost: CrmRecord = {
      id: 'leg_1',
      workspaceId: wsId,
      objectId: 'obj_deals',
      data: { name: 'Legacy Lost', stage: 'lost', amount: 25000 },
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-02T00:00:00Z',
    };

    const res = computeFunnelConversion(pipelineObj, [legacyLost], 'amount');
    expect(res.steps.map((s) => s.reachedCount)).toEqual([1, 0, 0, 0]);
    expect(res.lostCount).toBe(1);
    expect(res.legacyCount).toBe(1);
    expect(res.hasIncompleteHistory).toBe(true);
    expect(res.overallWinRate).toBe(0);
  });

  it('preserves stageHistory through full workspace backup and restore with remapped IDs', async () => {
    const src = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational', 'analytical'],
      teamSize: '2_10',
    });
    const dealsObj = src.objects.find((o) => o.slug === 'deals')!;
    const dealRec = src.records.find((r) => r.objectId === dealsObj.id)!;
    dealRec.stageHistory = [
      { stageId: dealsObj.stages![0].id, enteredAt: '2026-12-01T10:00:00Z' },
      { stageId: dealsObj.stages![1].id, enteredAt: '2026-12-05T12:00:00Z' },
    ];
    await repo.saveWorkspaceBundle(src);

    const exported = await repo.exportWorkspaceConfigJson(src.workspace.id);
    const validated = validateConfigImportJson(exported);
    expect(validated.valid).toBe(true);
    if (!validated.valid) return;

    const dest = createBlankWorkspaceBundle({ workspaceName: 'Restored Hist' });
    const cloned = cloneBundleIntoWorkspace(validated.bundle, dest.workspace.id, dest.workspace.name);
    await repo.saveWorkspaceBundle(cloned);

    const loaded = (await repo.getWorkspaceBundle(dest.workspace.id))!;
    const restoredDeal = loaded.records.find(
      (r) => r.data.name === dealRec.data.name
    )!;
    expect(restoredDeal.id).not.toBe(dealRec.id);
    expect(restoredDeal.workspaceId).toBe(dest.workspace.id);
    expect(restoredDeal.stageHistory).toEqual(dealRec.stageHistory);
  });
});
