import type {
  CrmGoal,
  CrmRecord,
  DashboardWidget,
  ObjectDefinition,
} from '@/types/crm';

export type DateRangePreset = 'all' | '7d' | '30d' | '90d' | '365d';

export interface ChartDatum {
  key: string;
  label: string;
  value: number;
  count: number;
  color: string;
}

export interface FunnelStep {
  stageId: string;
  label: string;
  color: string;
  /** Number of records currently sitting in this exact stage (snapshot count). */
  count: number;
  /** Cumulative number of non-lost records at this stage OR any later non-lost stage. */
  reachedCount: number;
  /** Sum of currency field for records currently sitting in this exact stage. */
  value: number;
  /**
   * Cumulative step-to-step conversion percentage:
   * - Stage 0: 100% if reachedCount > 0 else 0%
   * - Stage i: (reachedCount[i] / reachedCount[i - 1]) * 100
   * Mathematically chains with overallWonOfFunnelRate when no records skip into Lost.
   */
  conversionFromPrev: number;
}

export interface FunnelConversionResult {
  steps: FunnelStep[];
  /** Total records in the dataset (including open, won, and lost). */
  totalRecords: number;
  /** Count of records currently in a stage marked `isWon`. */
  wonCount: number;
  /** Count of records currently in a stage marked `isLost`. */
  lostCount: number;
  /** Count of records with no stage or a stage ID no longer in `object.stages`. */
  unassignedCount: number;
  /** Overall win rate = wonCount / totalRecords * 100. */
  overallWinRate: number;
  /** Product of step conversions (0-100) across funnel stages (= wonCount / reachedCount[0]). */
  chainedConversionRate: number;
}

const DEFAULT_COLORS = [
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#64748B',
];

/**
 * Filters records by date range using `object.dateFieldKey` if present, else `createdAt`.
 */
export function filterRecordsByDateRange(
  records: CrmRecord[],
  preset: DateRangePreset,
  object?: ObjectDefinition,
  nowMs = Date.now()
): CrmRecord[] {
  if (preset === 'all') return records;
  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : preset === '90d' ? 90 : 365;
  const cutoffMs = nowMs - days * 24 * 60 * 60 * 1000;

  return records.filter((rec) => {
    const dateField = object?.dateFieldKey;
    const raw = (dateField && rec.data[dateField]) ? String(rec.data[dateField]) : rec.createdAt;
    const ts = new Date(raw).getTime();
    if (Number.isNaN(ts)) return false;
    return ts >= cutoffMs;
  });
}

/**
 * Computes a single numeric KPI value (`count`, `sum`, `avg`) safely.
 * Returns 0 if the metric field is missing/deleted or records are empty.
 */
export function computeWidgetKpiValue(
  widget: DashboardWidget,
  records: CrmRecord[],
  object?: ObjectDefinition
): { value: number; isCurrency: boolean; missingField: boolean } {
  if (!object) return { value: 0, isCurrency: false, missingField: true };

  if (widget.metric === 'count') {
    return { value: records.length, isCurrency: false, missingField: false };
  }

  const field = widget.metricFieldKey
    ? object.fields.find((f) => f.key === widget.metricFieldKey)
    : undefined;

  if (!field) {
    return { value: 0, isCurrency: false, missingField: true };
  }

  const isCurrency = field.type === 'currency';
  const numericValues = records
    .map((r) => Number(r.data[field.key]))
    .filter((n) => Number.isFinite(n));

  if (numericValues.length === 0) {
    return { value: 0, isCurrency, missingField: false };
  }

  const sum = numericValues.reduce((acc, n) => acc + n, 0);
  if (widget.metric === 'sum') {
    return { value: Math.round(sum * 100) / 100, isCurrency, missingField: false };
  }

  return {
    value: Math.round((sum / numericValues.length) * 100) / 100,
    isCurrency,
    missingField: false,
  };
}

/**
 * Computes grouped chart series for bar, pie, line, or funnel widgets.
 * Gracefully handles missing/deleted groupBy or metric fields.
 */
export function computeWidgetSeries(
  widget: DashboardWidget,
  records: CrmRecord[],
  allRecords: CrmRecord[],
  object?: ObjectDefinition
): { data: ChartDatum[]; isCurrency: boolean; missingField: boolean } {
  if (!object) return { data: [], isCurrency: false, missingField: true };

  const groupFieldKey = widget.groupByFieldKey ?? object.pipelineFieldKey;
  const groupField = groupFieldKey
    ? object.fields.find((f) => f.key === groupFieldKey)
    : undefined;

  const metricField =
    widget.metric !== 'count' && widget.metricFieldKey
      ? object.fields.find((f) => f.key === widget.metricFieldKey)
      : undefined;

  const isCurrency = metricField?.type === 'currency';
  if (!groupField || (widget.metric !== 'count' && !metricField)) {
    return { data: [], isCurrency, missingField: true };
  }

  const buckets = new Map<string, { label: string; color: string; values: number[]; count: number }>();

  // Pre-seed pipeline stage ordering if grouping by pipeline stage
  const isPipelineGroup = groupField.key === object.pipelineFieldKey && object.stages?.length;
  if (isPipelineGroup) {
    const sortedStages = [...object.stages!].sort((a, b) => a.order - b.order);
    for (const st of sortedStages) {
      buckets.set(st.id, {
        label: st.label,
        color: st.color,
        values: [],
        count: 0,
      });
    }
  }

  for (const rec of records) {
    const rawGroup = rec.data[groupField.key];
    const groupKey =
      rawGroup === undefined || rawGroup === null || rawGroup === ''
        ? '__empty__'
        : String(rawGroup);

    if (!buckets.has(groupKey)) {
      let label = groupKey === '__empty__' ? 'Unspecified' : groupKey;
      let color = DEFAULT_COLORS[buckets.size % DEFAULT_COLORS.length];

      if (groupField.type === 'select' && groupField.options?.length) {
        const opt = groupField.options.find((o) => o.id === groupKey);
        if (opt) {
          label = opt.label;
          color = opt.color;
        }
      } else if (groupField.type === 'relation' && groupKey !== '__empty__') {
        const target = allRecords.find((r) => r.id === groupKey);
        if (target) label = String(target.data.name ?? target.id);
      } else if (groupField.type === 'checkbox') {
        label = groupKey === 'true' ? 'Yes' : 'No';
      }

      buckets.set(groupKey, { label, color, values: [], count: 0 });
    }

    const bucket = buckets.get(groupKey)!;
    bucket.count += 1;
    if (metricField) {
      const num = Number(rec.data[metricField.key]);
      if (Number.isFinite(num)) bucket.values.push(num);
    }
  }

  const data: ChartDatum[] = [];
  for (const [key, b] of buckets.entries()) {
    let value = b.count;
    if (widget.metric === 'sum') {
      value = Math.round(b.values.reduce((acc, n) => acc + n, 0) * 100) / 100;
    } else if (widget.metric === 'avg') {
      value =
        b.values.length > 0
          ? Math.round((b.values.reduce((acc, n) => acc + n, 0) / b.values.length) * 100) / 100
          : 0;
    }
    data.push({
      key,
      label: b.label,
      value,
      count: b.count,
      color: b.color,
    });
  }

  return { data, isCurrency, missingField: false };
}

/**
 * Computes a cumulative sales funnel across non-lost pipeline stages.
 *
 * Formulas:
 * - `stage.count` (snapshot): records whose current stage === stage.id
 * - `stage.reachedCount` (cumulative): sum of `count` from this stage through all later non-lost stages
 * - `conversionFromPrev[0]`: 100% if `reachedCount[0] > 0`, else 0%
 * - `conversionFromPrev[i]`: `(reachedCount[i] / reachedCount[i - 1]) * 100`
 * - `overallWinRate`: `(wonCount / totalRecords) * 100`
 *
 * Assumptions & edge cases:
 * - Without stage-history timestamps, records at a later non-lost stage (e.g. Won) are assumed
 *   to have passed through earlier active stages (so skipped stages count toward earlier cumulative totals).
 * - Lost records (`isLost: true`) are excluded from the active stage bars so they don't inflate
 *   later stages, but ARE included in `totalRecords` (denominator of `overallWinRate`) and reported in `lostCount`.
 * - Empty stages preserve `reachedCount` from later stages, giving 100% step conversion or 0% if none reached.
 */
export function computeFunnelConversion(
  object: ObjectDefinition | undefined,
  records: CrmRecord[],
  valueFieldKey?: string
): FunnelConversionResult {
  if (!object || !object.pipelineFieldKey || !object.stages?.length) {
    return {
      steps: [],
      totalRecords: records.length,
      wonCount: 0,
      lostCount: 0,
      unassignedCount: records.length,
      overallWinRate: 0,
      chainedConversionRate: 0,
    };
  }

  const allStages = [...object.stages].sort((a, b) => a.order - b.order);
  const pipelineKey = object.pipelineFieldKey;
  const valField = valueFieldKey
    ? object.fields.find((f) => f.key === valueFieldKey)
    : object.fields.find((f) => f.type === 'currency' && !f.hidden);

  const funnelStages = allStages.filter((s) => !s.isLost);
  const lostIds = new Set(allStages.filter((s) => s.isLost).map((s) => s.id));
  const wonIds = new Set(allStages.filter((s) => s.isWon).map((s) => s.id));
  const knownIds = new Set(allStages.map((s) => s.id));

  const lostCount = records.filter((r) => lostIds.has(String(r.data[pipelineKey] ?? ''))).length;
  const wonCount = records.filter((r) => wonIds.has(String(r.data[pipelineKey] ?? ''))).length;
  const unassignedCount = records.filter((r) => !knownIds.has(String(r.data[pipelineKey] ?? ''))).length;

  // Snapshot counts & currency values for each non-lost funnel stage
  const rawSteps = funnelStages.map((stage) => {
    const matched = records.filter((r) => String(r.data[pipelineKey] ?? '') === stage.id);
    const value = valField
      ? matched.reduce((sum, r) => {
          const n = Number(r.data[valField.key]);
          return sum + (Number.isFinite(n) ? n : 0);
        }, 0)
      : 0;
    return {
      stage,
      count: matched.length,
      value: Math.round(value * 100) / 100,
    };
  });

  // Cumulative counts from the end of the funnel backward
  const reachedCounts: number[] = new Array(rawSteps.length).fill(0);
  let running = 0;
  for (let i = rawSteps.length - 1; i >= 0; i--) {
    running += rawSteps[i].count;
    reachedCounts[i] = running;
  }

  const steps: FunnelStep[] = rawSteps.map((raw, idx) => {
    const reachedCount = reachedCounts[idx];
    const prevReached = idx > 0 ? reachedCounts[idx - 1] : 0;
    const conversionFromPrev =
      idx === 0
        ? reachedCount > 0
          ? 100
          : 0
        : prevReached > 0
          ? Math.round((reachedCount / prevReached) * 1000) / 10
          : 0;

    return {
      stageId: raw.stage.id,
      label: raw.stage.label,
      color: raw.stage.color,
      count: raw.count,
      reachedCount,
      value: raw.value,
      conversionFromPrev,
    };
  });

  const totalRecords = records.length;
  const overallWinRate =
    totalRecords > 0 ? Math.round((wonCount / totalRecords) * 1000) / 10 : 0;

  const chainedConversionRate =
    steps.length > 0 && steps[0].reachedCount > 0
      ? Math.round((steps[steps.length - 1].reachedCount / steps[0].reachedCount) * 1000) / 10
      : 0;

  return {
    steps,
    totalRecords,
    wonCount,
    lostCount,
    unassignedCount,
    overallWinRate,
    chainedConversionRate,
  };
}

/**
 * Computes progress for a Strategic Goal against actual workspace records.
 */
export function computeGoalProgress(
  goal: CrmGoal,
  records: CrmRecord[],
  object?: ObjectDefinition
): { current: number; target: number; percent: number; remaining: number; isCurrency: boolean } {
  const target = Math.max(0, goal.targetValue);
  if (!object) {
    return { current: 0, target, percent: 0, remaining: target, isCurrency: false };
  }

  const objRecords = records.filter((r) => r.objectId === object.id);
  let current = objRecords.length;
  let isCurrency = false;

  if (goal.metric === 'sum' && goal.metricFieldKey) {
    const field = object.fields.find((f) => f.key === goal.metricFieldKey);
    isCurrency = field?.type === 'currency';
    current = field
      ? objRecords.reduce((sum, r) => {
          const n = Number(r.data[field.key]);
          return sum + (Number.isFinite(n) ? n : 0);
        }, 0)
      : 0;
  }

  const roundedCurrent = Math.round(current * 100) / 100;
  const percent = target > 0 ? Math.min(100, Math.round((roundedCurrent / target) * 1000) / 10) : 0;
  const remaining = Math.max(0, Math.round((target - roundedCurrent) * 100) / 100);

  return { current: roundedCurrent, target, percent, remaining, isCurrency };
}
