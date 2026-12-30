import { describe, it, expect } from 'vitest';
import {
  LocalStorageRepository,
  StorageError,
} from '@/repositories/LocalStorageRepository';
import {
  INDUSTRY_OPTIONS,
  createBlankWorkspaceBundle,
  createTemplateWorkspaceBundle,
} from '@/data/templates';
import { applyFilters } from '@/lib/rulesEngine';
import { computeFunnelConversion, computeWidgetKpiValue } from '@/lib/analytics';
import type { ActivityItem, CrmRecord } from '@/types/crm';

class MockStorage {
  private map = new Map<string, string>();
  quotaBytes: number | null = null;

  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.quotaBytes !== null && v.length * 2 > this.quotaBytes) {
      const err = new Error('The quota has been exceeded.');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

describe('Phase 6: 7 Templates, localStorage Reliability & 5,000-Record Benchmark', () => {
  it('verifies CRUD, relationships, and persistence across all 7 industry templates and blank workspace', async () => {
    const storage = new MockStorage();
    const repo = new LocalStorageRepository(storage, 'p6_templates');

    for (const ind of INDUSTRY_OPTIONS) {
      const bundle = createTemplateWorkspaceBundle({
        industry: ind.id,
        customIndustryLabel: ind.id === 'other' ? 'Hospitality' : undefined,
        goals: ['operational', 'analytical', 'collaborative', 'strategic'],
        teamSize: '2_10',
      });
      await repo.saveWorkspaceBundle(bundle);
      const wsId = bundle.workspace.id;

      const contactsObj = bundle.objects.find((o) => o.slug === 'contacts')!;
      const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
      expect(contactsObj).toBeDefined();
      expect(dealsObj.hasPipeline).toBe(true);

      // Create contact + related deal
      const c = await repo.createRecord(wsId, {
        id: `c_${ind.id}`,
        workspaceId: wsId,
        objectId: contactsObj.id,
        data: { name: `Test ${ind.label} Contact`, email: 'test@example.com' },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      const d = await repo.createRecord(wsId, {
        id: `d_${ind.id}`,
        workspaceId: wsId,
        objectId: dealsObj.id,
        data: { name: `Test ${ind.label} Deal`, amount: 50000, contact: c.id, stage: dealsObj.stages![0].id },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Edit deal
      await repo.updateRecord(wsId, d.id, {
        data: { ...d.data, amount: 75000 },
      });

      const reloaded = new LocalStorageRepository(storage, 'p6_templates');
      const loadedDeals = await reloaded.listRecords(wsId, dealsObj.id);
      const found = loadedDeals.find((r) => r.id === d.id)!;
      expect(found.data.amount).toBe(75000);
      expect(found.data.contact).toBe(c.id);

      // Delete created records
      await reloaded.deleteRecord(wsId, d.id);
      await reloaded.deleteRecord(wsId, c.id);
      expect((await reloaded.listRecords(wsId, dealsObj.id)).some((r) => r.id === d.id)).toBe(false);
    }

    // Blank workspace independent check
    const blank = createBlankWorkspaceBundle({ workspaceName: 'Phase 6 Blank' });
    await repo.saveWorkspaceBundle(blank);
    const loadedBlank = (await repo.getWorkspaceBundle(blank.workspace.id))!;
    expect(loadedBlank.objects).toHaveLength(1);
    expect(loadedBlank.objects[0].slug).toBe('contacts');
    expect(loadedBlank.records).toHaveLength(0);
    expect(Object.values(loadedBlank.workspace.enabledModules).every((v) => !v)).toBe(true);
  });

  it('handles QuotaExceededError gracefully without losing existing data', async () => {
    const storage = new MockStorage();
    const repo = new LocalStorageRepository(storage, 'p6_quota');
    const ws = createBlankWorkspaceBundle({ workspaceName: 'Quota Test' });
    await repo.saveWorkspaceBundle(ws);

    const contactsObj = ws.objects[0];
    await repo.createRecord(ws.workspace.id, {
      id: 'rec_safe',
      workspaceId: ws.workspace.id,
      objectId: contactsObj.id,
      data: { name: 'Preserved Contact' },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Enforce tiny quota to trigger QuotaExceededError
    const beforeRaw = storage.getItem('p6_quota')!;
    storage.quotaBytes = beforeRaw.length * 2 + 100;

    let caught: unknown = null;
    try {
      await repo.createRecord(ws.workspace.id, {
        id: 'rec_too_big',
        workspaceId: ws.workspace.id,
        objectId: contactsObj.id,
        data: { name: 'X'.repeat(5000) },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(StorageError);
    expect((caught as StorageError).code).toBe('QUOTA_EXCEEDED');
    expect(repo.getLastError()?.code).toBe('QUOTA_EXCEEDED');

    // Original data must remain completely intact
    expect(storage.getItem('p6_quota')).toBe(beforeRaw);
    const records = await repo.listRecords(ws.workspace.id);
    expect(records).toHaveLength(1);
    expect(records[0].data.name).toBe('Preserved Contact');
  });

  it('detects corrupted persisted data, preserves raw backup, and blocks silent overwrite', async () => {
    const storage = new MockStorage();
    const corrupted = '{"schemaVersion":1,"workspaces":{"broken": [INVALID';
    storage.setItem('p6_corrupt', corrupted);

    const repo = new LocalStorageRepository(storage, 'p6_corrupt');
    const session = await repo.getSession();
    expect(session).toBeNull();
    expect(repo.getLastError()?.code).toBe('CORRUPTED_DATA');
    expect(repo.getCorruptedRawBackup()).toBe(corrupted);

    // Subsequent write must throw and MUST NOT overwrite corrupted storage
    await expect(
      repo.saveWorkspaceBundle(createBlankWorkspaceBundle({ workspaceName: 'Should Fail' }))
    ).rejects.toThrow(StorageError);
    expect(storage.getItem('p6_corrupt')).toBe(corrupted);
  });

  it('benchmarks 5,000 realistic records with relations, activities, and stageHistory', async () => {
    const storage = new MockStorage();
    const repo = new LocalStorageRepository(storage, 'p6_perf');
    const bundle = createTemplateWorkspaceBundle({
      industry: 'services',
      goals: ['operational', 'analytical', 'collaborative', 'strategic'],
      teamSize: '2_10',
    });

    const contactsObj = bundle.objects.find((o) => o.slug === 'contacts')!;
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
    const wsId = bundle.workspace.id;
    const contactRef = bundle.records.find((r) => r.objectId === contactsObj.id)!.id;
    const stages = dealsObj.stages!;

    // Add 5,000 records with relations, stageHistory, and activities
    const extraRecords: CrmRecord[] = [];
    const extraActivities: ActivityItem[] = [];
    for (let i = 0; i < 5000; i++) {
      const stageIdx = i % stages.length;
      const st = stages[stageIdx];
      const recId = `perf_rec_${i}`;
      extraRecords.push({
        id: recId,
        workspaceId: wsId,
        objectId: dealsObj.id,
        data: {
          name: `Project Deal #${i}`,
          amount: 25000 + (i % 50) * 1000,
          stage: st.id,
          contact: contactRef,
          close_date: '2027-02-15',
        },
        stageHistory: [
          { stageId: stages[0].id, enteredAt: '2026-12-01T10:00:00Z' },
          ...(stageIdx > 0
            ? [{ stageId: st.id, enteredAt: '2026-12-10T12:00:00Z' }]
            : []),
        ],
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-10T12:00:00Z',
      });
      if (i < 500) {
        extraActivities.push({
          id: `perf_act_${i}`,
          workspaceId: wsId,
          recordId: recId,
          objectId: dealsObj.id,
          type: 'note',
          title: `Note #${i}`,
          createdBy: bundle.teamMembers[0].id,
          createdAt: '2026-12-12T10:00:00Z',
        });
      }
    }
    bundle.records.push(...extraRecords);
    bundle.activities.push(...extraActivities);

    const tSaveStart = performance.now();
    await repo.saveWorkspaceBundle(bundle);
    const saveMs = performance.now() - tSaveStart;

    const usageBytes = repo.getUsageBytes();

    const tLoadStart = performance.now();
    const reloaded = new LocalStorageRepository(storage, 'p6_perf');
    const loaded = (await reloaded.getWorkspaceBundle(wsId))!;
    const loadMs = performance.now() - tLoadStart;

    const dealRecords = loaded.records.filter((r) => r.objectId === dealsObj.id);

    const tFilterStart = performance.now();
    const filtered = applyFilters(dealRecords, [
      { fieldKey: 'amount', operator: 'gt', value: 50000 },
    ]);
    const filterMs = performance.now() - tFilterStart;

    const tFunnelStart = performance.now();
    const funnel = computeFunnelConversion(dealsObj, dealRecords, 'amount');
    const funnelMs = performance.now() - tFunnelStart;

    const tKpiStart = performance.now();
    const kpi = computeWidgetKpiValue(
      { id: 'k', workspaceId: wsId, title: 'Rev', type: 'kpi', objectId: dealsObj.id, metric: 'sum', metricFieldKey: 'amount', order: 0, width: 'half' },
      dealRecords,
      dealsObj
    );
    const kpiMs = performance.now() - tKpiStart;

    const exportJson = await reloaded.exportWorkspaceConfigJson(wsId);
    const exportBytesMB = (exportJson.length / (1024 * 1024)).toFixed(2);
    const utf16BytesMB = (usageBytes / (1024 * 1024)).toFixed(2);

    console.info(
      `[5K BENCHMARK] records=${dealRecords.length}, activities=${loaded.activities.length}, ` +
        `save=${saveMs.toFixed(1)}ms, load=${loadMs.toFixed(1)}ms, ` +
        `filter=${filterMs.toFixed(1)}ms, funnel=${funnelMs.toFixed(1)}ms, kpi=${kpiMs.toFixed(1)}ms, ` +
        `exportJSON=${exportBytesMB}MB, localStorageUTF16=${utf16BytesMB}MB`
    );

    expect(dealRecords.length).toBeGreaterThanOrEqual(5000);
    expect(filtered.length).toBeGreaterThan(0);
    expect(funnel.totalRecords).toBe(dealRecords.length);
    expect(kpi.value).toBeGreaterThan(0);
  });
});
