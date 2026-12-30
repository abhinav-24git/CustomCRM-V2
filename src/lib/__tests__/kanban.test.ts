import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import { createTemplateWorkspaceBundle } from '@/data/templates';
import {
  computeStageCurrencyTotal,
  moveRecordToStage,
  reorderPipelineStages,
} from '@/lib/kanban';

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

describe('Phase 3 Sub-stage 3: Kanban Stage Moves, Column Reordering & Totals', () => {
  let repo: LocalStorageRepository;

  beforeEach(() => {
    repo = new LocalStorageRepository(new MockStorage(), 'p3_s3_test');
  });

  it('reorders pipeline stages and persists order', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    const wsId = bundle.workspace.id;
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
    const original = [...dealsObj.stages!].sort((a, b) => a.order - b.order);

    const reordered = reorderPipelineStages(original, original[0].id, original[2].id);
    expect(reordered[2].id).toBe(original[0].id);
    expect(reordered.map((s) => s.order)).toEqual([0, 1, 2, 3, 4]);

    await repo.updateStages(wsId, dealsObj.id, reordered);
    const loadedObj = (await repo.listObjects(wsId)).find((o) => o.id === dealsObj.id)!;
    expect(loadedObj.stages![2].id).toBe(original[0].id);
  });

  it('moves cards between stages, persists updates, and computes stage totals', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'real_estate',
      goals: ['operational'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    const wsId = bundle.workspace.id;
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
    const deals = bundle.records.filter((r) => r.objectId === dealsObj.id);
    const firstDeal = deals[0];
    const targetStageId = dealsObj.stages![3].id;

    const nextData = moveRecordToStage(firstDeal, dealsObj.pipelineFieldKey!, targetStageId);
    await repo.updateRecord(wsId, firstDeal.id, { data: nextData });

    const updatedDeals = await repo.listRecords(wsId, dealsObj.id);
    const updatedFirst = updatedDeals.find((d) => d.id === firstDeal.id)!;
    expect(updatedFirst.data[dealsObj.pipelineFieldKey!]).toBe(targetStageId);

    const { fieldKey, total } = computeStageCurrencyTotal(dealsObj, updatedDeals);
    expect(fieldKey).toBe('amount');
    expect(total).toBeGreaterThan(0);
  });
});
