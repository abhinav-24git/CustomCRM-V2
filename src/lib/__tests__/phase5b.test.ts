import { describe, it, expect } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import { createTemplateWorkspaceBundle } from '@/data/templates';
import {
  computeFunnelConversion,
  computeGoalProgress,
  computeWidgetKpiValue,
  computeWidgetSeries,
  filterRecordsByDateRange,
} from '@/lib/analytics';
import {
  computeRecordHealthScore,
  computeRecordLtv,
  evaluateSegment,
} from '@/lib/rulesEngine';
import type {
  ActivityItem,
  CrmGoal,
  CrmRecord,
  DashboardWidget,
  HealthScoreRuleConfig,
  LtvRuleConfig,
  ObjectDefinition,
  SegmentDefinition,
} from '@/types/crm';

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

describe('Phase 5B.1: Hand-Checked Analytical & Strategic Metrics', () => {
  const wsId = 'ws_handcheck';

  const dealsObj: ObjectDefinition = {
    id: 'obj_deals',
    workspaceId: wsId,
    slug: 'deals',
    singularName: 'Admission', // Renamed object check
    pluralName: 'Admissions',
    icon: 'Briefcase',
    isSystem: true,
    hidden: false,
    navOrder: 0,
    primaryFieldKey: 'name',
    hasPipeline: true,
    pipelineFieldKey: 'stage',
    dateFieldKey: 'close_date',
    stages: [
      { id: 'new', label: 'New', color: '#6366f1', order: 0 },
      { id: 'demo', label: 'Demo', color: '#0ea5e9', order: 1 },
      { id: 'won', label: 'Enrolled', color: '#10b981', order: 2, isWon: true },
    ],
    fields: [
      { id: 'f1', key: 'name', label: 'Title', type: 'text', order: 0 },
      { id: 'f2', key: 'amount', label: 'Fee Value', type: 'currency', order: 1 },
      { id: 'f3', key: 'stage', label: 'Stage', type: 'select', order: 2, options: [
        { id: 'new', label: 'New', color: '#6366f1' },
        { id: 'demo', label: 'Demo', color: '#0ea5e9' },
        { id: 'won', label: 'Enrolled', color: '#10b981' },
      ] },
      { id: 'f4', key: 'source', label: 'Source', type: 'text', order: 3 },
      { id: 'f5', key: 'contact', label: 'Student', type: 'relation', relationObjectId: 'obj_contacts', order: 4 },
      { id: 'f6', key: 'close_date', label: 'Close Date', type: 'date', order: 5 },
    ],
  };

  const contactsObj: ObjectDefinition = {
    id: 'obj_contacts',
    workspaceId: wsId,
    slug: 'contacts',
    singularName: 'Student',
    pluralName: 'Students',
    icon: 'Users',
    isSystem: true,
    hidden: false,
    navOrder: 1,
    primaryFieldKey: 'name',
    hasPipeline: false,
    fields: [
      { id: 'c1', key: 'name', label: 'Name', type: 'text', order: 0 },
      { id: 'c2', key: 'city', label: 'City', type: 'text', order: 1 },
    ],
  };

  const ticketsObj: ObjectDefinition = {
    id: 'obj_tickets',
    workspaceId: wsId,
    slug: 'tickets',
    singularName: 'Ticket',
    pluralName: 'Tickets',
    icon: 'LifeBuoy',
    isSystem: true,
    hidden: false,
    navOrder: 2,
    primaryFieldKey: 'name',
    hasPipeline: true,
    pipelineFieldKey: 'stage',
    stages: [
      { id: 'open', label: 'Open', color: '#ef4444', order: 0 },
      { id: 'resolved', label: 'Resolved', color: '#10b981', order: 1, isWon: true },
    ],
    fields: [
      { id: 't1', key: 'name', label: 'Subject', type: 'text', order: 0 },
      { id: 't2', key: 'stage', label: 'Status', type: 'select', order: 1 },
      { id: 't3', key: 'contact', label: 'Student', type: 'relation', relationObjectId: 'obj_contacts', order: 2 },
    ],
  };

  const nowMs = new Date('2026-12-30T12:00:00Z').getTime();

  const records: CrmRecord[] = [
    { id: 'c_a', workspaceId: wsId, objectId: 'obj_contacts', data: { name: 'Asha', city: 'Pune' }, createdAt: '2026-12-25T00:00:00Z', updatedAt: '' },
    { id: 'c_b', workspaceId: wsId, objectId: 'obj_contacts', data: { name: 'Bala', city: 'Chennai' }, createdAt: '2026-12-01T00:00:00Z', updatedAt: '' },
    // 4 deals: 2 in 'new', 1 in 'demo', 1 in 'won'
    // Sum = 100000 + 50000 + 150000 + 200000 = 500000; Avg = 125000
    { id: 'd_1', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'D1', amount: 100000, stage: 'new', source: 'Web', contact: 'c_a', close_date: '2026-12-28' }, stageHistory: [{ stageId: 'new', enteredAt: '2026-12-28T00:00:00Z' }], createdAt: '2026-12-28T00:00:00Z', updatedAt: '' },
    { id: 'd_2', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'D2', amount: 50000, stage: 'new', source: 'Referral', contact: 'c_b', close_date: '2026-12-20' }, stageHistory: [{ stageId: 'new', enteredAt: '2026-12-20T00:00:00Z' }], createdAt: '2026-12-20T00:00:00Z', updatedAt: '' },
    { id: 'd_3', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'D3', amount: 150000, stage: 'demo', source: 'Web', contact: 'c_a', close_date: '2026-11-15' }, stageHistory: [{ stageId: 'new', enteredAt: '2026-11-10T00:00:00Z' }, { stageId: 'demo', enteredAt: '2026-11-15T00:00:00Z' }], createdAt: '2026-11-15T00:00:00Z', updatedAt: '' },
    { id: 'd_4', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'D4', amount: 200000, stage: 'won', source: 'Referral', contact: 'c_a', close_date: '2026-12-29' }, stageHistory: [{ stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' }, { stageId: 'demo', enteredAt: '2026-12-10T00:00:00Z' }, { stageId: 'won', enteredAt: '2026-12-29T00:00:00Z' }], createdAt: '2026-12-29T00:00:00Z', updatedAt: '' },
    // 1 open ticket for c_a
    { id: 'tk_1', workspaceId: wsId, objectId: 'obj_tickets', data: { name: 'T1', stage: 'open', contact: 'c_a' }, createdAt: '2026-12-29T00:00:00Z', updatedAt: '' },
  ];

  const dealRecords = records.filter((r) => r.objectId === 'obj_deals');

  it('computes exact hand-checked KPI sum, avg, count, and handles missing fields', () => {
    const sumWidget: DashboardWidget = {
      id: 'w1', workspaceId: wsId, title: 'Rev', type: 'kpi', objectId: 'obj_deals', metric: 'sum', metricFieldKey: 'amount', order: 0, width: 'half',
    };
    const avgWidget: DashboardWidget = { ...sumWidget, id: 'w2', metric: 'avg' };
    const cntWidget: DashboardWidget = { ...sumWidget, id: 'w3', metric: 'count', metricFieldKey: undefined };
    const missingWidget: DashboardWidget = { ...sumWidget, id: 'w4', metricFieldKey: 'deleted_field' };

    expect(computeWidgetKpiValue(sumWidget, dealRecords, dealsObj)).toEqual({
      value: 500000, isCurrency: true, missingField: false,
    });
    expect(computeWidgetKpiValue(avgWidget, dealRecords, dealsObj)).toEqual({
      value: 125000, isCurrency: true, missingField: false,
    });
    expect(computeWidgetKpiValue(cntWidget, dealRecords, dealsObj)).toEqual({
      value: 4, isCurrency: false, missingField: false,
    });
    expect(computeWidgetKpiValue(missingWidget, dealRecords, dealsObj)).toEqual({
      value: 0, isCurrency: false, missingField: true,
    });
  });

  it('computes exact grouped chart series (revenue by source) and funnel conversion', () => {
    const bySource: DashboardWidget = {
      id: 'w_src', workspaceId: wsId, title: 'Revenue by Source', type: 'pie', objectId: 'obj_deals', metric: 'sum', metricFieldKey: 'amount', groupByFieldKey: 'source', order: 0, width: 'half',
    };
    const series = computeWidgetSeries(bySource, dealRecords, records, dealsObj);
    expect(series.missingField).toBe(false);
    // Web: 100k + 150k = 250k (2 deals); Referral: 50k + 200k = 250k (2 deals)
    expect(series.data.find((d) => d.key === 'Web')?.value).toBe(250000);
    expect(series.data.find((d) => d.key === 'Referral')?.value).toBe(250000);

    const funnel = computeFunnelConversion(dealsObj, dealRecords, 'amount');
    // Snapshot counts: new=2 (150k), demo=1 (150k), won=1 (200k), lost=0, total=4
    // Cumulative reached: new=4, demo=2, won=1
    // Step conversions: new=100%, demo=2/4=50%, won=1/2=50%
    // Chained: 100% * 50% * 50% = 25% == won(1)/reached[0](4) == overallWinRate (25%)
    expect(funnel.steps[0].count).toBe(2);
    expect(funnel.steps[0].reachedCount).toBe(4);
    expect(funnel.steps[0].value).toBe(150000);
    expect(funnel.steps[0].conversionFromPrev).toBe(100);

    expect(funnel.steps[1].count).toBe(1);
    expect(funnel.steps[1].reachedCount).toBe(2);
    expect(funnel.steps[1].conversionFromPrev).toBe(50);

    expect(funnel.steps[2].count).toBe(1);
    expect(funnel.steps[2].reachedCount).toBe(1);
    expect(funnel.steps[2].conversionFromPrev).toBe(50);

    expect(funnel.totalRecords).toBe(4);
    expect(funnel.wonCount).toBe(1);
    expect(funnel.lostCount).toBe(0);
    expect(funnel.hasIncompleteHistory).toBe(false);
    expect(funnel.overallWinRate).toBe(25);
  });

  it('handles Lost, skipped stages, empty stages, and legacy records in historical funnel', () => {
    const objWithLost: ObjectDefinition = {
      ...dealsObj,
      stages: [
        { id: 'new', label: 'New', color: '#6366f1', order: 0 },
        { id: 'qual', label: 'Qualified', color: '#0ea5e9', order: 1 },
        { id: 'prop', label: 'Proposal', color: '#f59e0b', order: 2 },
        { id: 'won', label: 'Won', color: '#10b981', order: 3, isWon: true },
        { id: 'lost', label: 'Lost', color: '#64748b', order: 4, isLost: true },
      ],
    };

    // 5 records:
    // - r1 (with history): new
    // - r2 (with history): new -> prop (actually skipped 'qual')
    // - r3 (with history): new -> qual -> prop -> won
    // - r4 (legacy lost, NO history): counted in FIRST stage ('new') only
    // - r5 (unassigned, NO stage): excluded from active stages, counted in totalRecords
    const sample: CrmRecord[] = [
      { id: 'r1', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'R1', stage: 'new', amount: 10 }, stageHistory: [{ stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' }], createdAt: '', updatedAt: '' },
      { id: 'r2', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'R2', stage: 'prop', amount: 20 }, stageHistory: [{ stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' }, { stageId: 'prop', enteredAt: '2026-12-02T00:00:00Z' }], createdAt: '', updatedAt: '' },
      { id: 'r3', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'R3', stage: 'won', amount: 30 }, stageHistory: [{ stageId: 'new', enteredAt: '2026-12-01T00:00:00Z' }, { stageId: 'qual', enteredAt: '2026-12-02T00:00:00Z' }, { stageId: 'prop', enteredAt: '2026-12-03T00:00:00Z' }, { stageId: 'won', enteredAt: '2026-12-04T00:00:00Z' }], createdAt: '', updatedAt: '' },
      { id: 'r4', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'R4', stage: 'lost', amount: 40 }, createdAt: '', updatedAt: '' },
      { id: 'r5', workspaceId: wsId, objectId: 'obj_deals', data: { name: 'R5', amount: 50 }, createdAt: '', updatedAt: '' },
    ];

    const res = computeFunnelConversion(objWithLost, sample, 'amount');
    // Reached counts: new = 4 (r1,r2,r3,r4), qual = 1 (r3 only!), prop = 2 (r2,r3), won = 1 (r3)
    expect(res.steps.map((s) => s.stageId)).toEqual(['new', 'qual', 'prop', 'won']);
    expect(res.steps.map((s) => s.count)).toEqual([1, 0, 1, 1]);
    expect(res.steps.map((s) => s.reachedCount)).toEqual([4, 1, 2, 1]);
    expect(res.steps.map((s) => s.conversionFromPrev)).toEqual([100, 25, 200, 50]);
    expect(res.lostCount).toBe(1);
    expect(res.wonCount).toBe(1);
    expect(res.unassignedCount).toBe(1);
    expect(res.legacyCount).toBe(1);
    expect(res.hasIncompleteHistory).toBe(true);
    expect(res.totalRecords).toBe(5);
    // Overall win rate = won(1) / total(5) = 20%
    expect(res.overallWinRate).toBe(20);

    // Empty dataset check
    const empty = computeFunnelConversion(objWithLost, [], 'amount');
    expect(empty.steps.every((s) => s.reachedCount === 0 && s.conversionFromPrev === 0)).toBe(true);
    expect(empty.overallWinRate).toBe(0);
    expect(empty.hasIncompleteHistory).toBe(false);
  });

  it('filters records by date range preset', () => {
    const last7d = filterRecordsByDateRange(dealRecords, '7d', dealsObj, nowMs);
    // d_1 (2026-12-28) and d_4 (2026-12-29) are within 7 days of 2026-12-30
    expect(last7d.map((r) => r.id).sort()).toEqual(['d_1', 'd_4']);
  });

  it('computes exact hand-checked LTV, Health Score with breakdown, Segments, and Goals', () => {
    const ltvRule: LtvRuleConfig = {
      id: 'ltv1',
      workspaceId: wsId,
      targetObjectId: 'obj_contacts',
      mode: 'sum_related_records',
      sourceObjectId: 'obj_deals',
      relationFieldKey: 'contact',
      amountFieldKey: 'amount',
      onlyWonStage: true,
    };
    const asha = records[0];
    // c_a has won deal d_4 = 200000 (d_1=100k, d_3=150k excluded because onlyWonStage=true)
    const ltvWonOnly = computeRecordLtv(asha, ltvRule, records, [dealsObj, contactsObj, ticketsObj]);
    expect(ltvWonOnly).toBe(200000);

    // If onlyWonStage=false: 100000 + 150000 + 200000 = 450000
    const ltvAll = computeRecordLtv(asha, { ...ltvRule, onlyWonStage: false }, records, [dealsObj, contactsObj, ticketsObj]);
    expect(ltvAll).toBe(450000);

    const healthRule: HealthScoreRuleConfig = {
      id: 'h1',
      workspaceId: wsId,
      targetObjectId: 'obj_contacts',
      baseScore: 50,
      recentActivityBonus: 20,
      recentActivityDays: 14,
      openTicketPenalty: 15,
      ticketObjectId: 'obj_tickets',
      ticketRelationFieldKey: 'contact',
      ticketClosedStageIds: ['resolved'],
      highValueThreshold: 100000,
      highValueBonus: 25,
    };
    const acts: ActivityItem[] = [
      { id: 'a1', workspaceId: wsId, recordId: 'c_a', objectId: 'obj_contacts', type: 'call', title: 'Call', createdBy: 'm1', createdAt: '2026-12-28T00:00:00Z' },
    ];
    // Base 50 + Recent activity 20 + High LTV 25 - Open ticket (1*15) = 80
    const health = computeRecordHealthScore(
      asha,
      healthRule,
      ltvWonOnly,
      records,
      acts,
      [dealsObj, contactsObj, ticketsObj],
      nowMs
    );
    expect(health.score).toBe(80);
    expect(health.breakdown).toEqual([
      'Base: 50',
      'Recent activity (14d): +20',
      'High LTV: +25',
      'Open tickets (1): -15',
    ]);

    const seg: SegmentDefinition = {
      id: 's1', workspaceId: wsId, name: 'Pune Students', objectId: 'obj_contacts', filters: [{ fieldKey: 'city', operator: 'equals', value: 'Pune' }], color: '#10b981',
    };
    expect(evaluateSegment(seg, records).map((r) => r.id)).toEqual(['c_a']);

    const goal: CrmGoal = {
      id: 'g1', workspaceId: wsId, title: 'Q1 Revenue', objectId: 'obj_deals', metric: 'sum', metricFieldKey: 'amount', targetValue: 1000000, dueDate: '2027-03-31',
    };
    // 500000 / 1000000 = 50%
    expect(computeGoalProgress(goal, records, dealsObj)).toEqual({
      current: 500000,
      target: 1000000,
      percent: 50,
      remaining: 500000,
      isCurrency: true,
    });
  });

  it('persists dashboard widget reordering and preserves data when modules are toggled off', async () => {
    const repo = new LocalStorageRepository(new MockStorage(), 'p5b_test');
    const bundle = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['analytical', 'strategic'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    const id = bundle.workspace.id;

    const origWidgets = await repo.listWidgets(id);
    const reversedIds = [...origWidgets].reverse().map((w) => w.id);
    await repo.reorderWidgets(id, reversedIds);
    const reordered = await repo.listWidgets(id);
    expect(reordered.map((w) => w.id)).toEqual(reversedIds);

    // Disabling modules hides functionality without deleting widgets, goals, or segments
    await repo.toggleModule(id, 'analytical', false);
    await repo.toggleModule(id, 'strategic', false);
    const afterToggle = (await repo.getWorkspaceBundle(id))!;
    expect(afterToggle.workspace.enabledModules.analytical).toBe(false);
    expect(afterToggle.workspace.enabledModules.strategic).toBe(false);
    expect(afterToggle.widgets.length).toBe(origWidgets.length);
    expect(afterToggle.goals.length).toBe(bundle.goals.length);
    expect(afterToggle.segments.length).toBe(bundle.segments.length);
  });
});
