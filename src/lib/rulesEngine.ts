import type {
  ActivityItem,
  CrmRecord,
  HealthScoreRuleConfig,
  LtvRuleConfig,
  ObjectDefinition,
  SegmentDefinition,
  ViewFilter,
} from '@/types/crm';

export function matchesFilter(record: CrmRecord, filter: ViewFilter): boolean {
  const rawValue = record.data[filter.fieldKey];

  switch (filter.operator) {
    case 'is_empty':
      return rawValue === undefined || rawValue === null || rawValue === '' ||
        (Array.isArray(rawValue) && rawValue.length === 0);
    case 'is_not_empty':
      return rawValue !== undefined && rawValue !== null && rawValue !== '' &&
        !(Array.isArray(rawValue) && rawValue.length === 0);
    case 'equals':
      if (Array.isArray(rawValue)) {
        return rawValue.includes(String(filter.value));
      }
      return String(rawValue ?? '').toLowerCase() === String(filter.value ?? '').toLowerCase();
    case 'not_equals':
      return String(rawValue ?? '').toLowerCase() !== String(filter.value ?? '').toLowerCase();
    case 'contains':
      return String(rawValue ?? '').toLowerCase().includes(String(filter.value ?? '').toLowerCase());
    case 'gt':
      return Number(rawValue ?? 0) > Number(filter.value ?? 0);
    case 'lt':
      return Number(rawValue ?? 0) < Number(filter.value ?? 0);
    default:
      return true;
  }
}

export function applyFilters(records: CrmRecord[], filters: ViewFilter[]): CrmRecord[] {
  if (!filters || filters.length === 0) return records;
  return records.filter((rec) => filters.every((f) => matchesFilter(rec, f)));
}

export function evaluateSegment(
  segment: SegmentDefinition,
  allRecords: CrmRecord[]
): CrmRecord[] {
  const objectRecords = allRecords.filter((r) => r.objectId === segment.objectId);
  return applyFilters(objectRecords, segment.filters);
}

/**
 * Computes Lifetime Value (LTV) for a customer record based on configurable LtvRuleConfig.
 */
export function computeRecordLtv(
  record: CrmRecord,
  rule: LtvRuleConfig | undefined,
  allRecords: CrmRecord[],
  objects: ObjectDefinition[]
): number {
  if (!rule || record.objectId !== rule.targetObjectId) {
    return 0;
  }

  if (rule.mode === 'direct_field') {
    const val = Number(record.data[rule.amountFieldKey] ?? 0);
    return Number.isFinite(val) ? val : 0;
  }

  if (!rule.sourceObjectId || !rule.relationFieldKey) return 0;

  const sourceObj = objects.find((o) => o.id === rule.sourceObjectId);
  const wonStageIds = new Set(
    (sourceObj?.stages ?? []).filter((s) => s.isWon).map((s) => s.id)
  );

  return allRecords
    .filter((r) => {
      if (r.objectId !== rule.sourceObjectId) return false;
      const rel = r.data[rule.relationFieldKey!];
      const matchesRelation = Array.isArray(rel)
        ? rel.includes(record.id)
        : rel === record.id;
      if (!matchesRelation) return false;

      if (rule.onlyWonStage && sourceObj?.pipelineFieldKey && wonStageIds.size > 0) {
        const stageVal = String(r.data[sourceObj.pipelineFieldKey] ?? '');
        return wonStageIds.has(stageVal);
      }
      return true;
    })
    .reduce((sum, r) => {
      const amount = Number(r.data[rule.amountFieldKey] ?? 0);
      return sum + (Number.isFinite(amount) ? amount : 0);
    }, 0);
}

/**
 * Computes Health Score (0-100) for a customer record using transparent, configurable rules.
 */
export function computeRecordHealthScore(
  record: CrmRecord,
  rule: HealthScoreRuleConfig | undefined,
  ltv: number,
  allRecords: CrmRecord[],
  activities: ActivityItem[],
  objects: ObjectDefinition[],
  nowMs = Date.now()
): { score: number; breakdown: string[] } {
  if (!rule || record.objectId !== rule.targetObjectId) {
    return { score: 0, breakdown: [] };
  }

  let score = rule.baseScore;
  const breakdown: string[] = [`Base: ${rule.baseScore}`];

  // Recent activity bonus
  const cutoffMs = nowMs - rule.recentActivityDays * 24 * 60 * 60 * 1000;
  const hasRecentActivity = activities.some(
    (a) => a.recordId === record.id && new Date(a.createdAt).getTime() >= cutoffMs
  );
  if (hasRecentActivity && rule.recentActivityBonus !== 0) {
    score += rule.recentActivityBonus;
    breakdown.push(`Recent activity (${rule.recentActivityDays}d): +${rule.recentActivityBonus}`);
  }

  // High LTV bonus
  if (ltv >= rule.highValueThreshold && rule.highValueBonus !== 0) {
    score += rule.highValueBonus;
    breakdown.push(`High LTV: +${rule.highValueBonus}`);
  }

  // Open ticket penalty
  if (rule.ticketObjectId && rule.ticketRelationFieldKey && rule.openTicketPenalty !== 0) {
    const ticketObj = objects.find((o) => o.id === rule.ticketObjectId);
    const closedIds = new Set(rule.ticketClosedStageIds ?? []);
    const openTickets = allRecords.filter((r) => {
      if (r.objectId !== rule.ticketObjectId) return false;
      const rel = r.data[rule.ticketRelationFieldKey!];
      const matches = Array.isArray(rel) ? rel.includes(record.id) : rel === record.id;
      if (!matches) return false;
      if (!ticketObj?.pipelineFieldKey) return true;
      const stageVal = String(r.data[ticketObj.pipelineFieldKey] ?? '');
      return !closedIds.has(stageVal);
    });

    if (openTickets.length > 0) {
      const penalty = openTickets.length * rule.openTicketPenalty;
      score -= penalty;
      breakdown.push(`Open tickets (${openTickets.length}): -${penalty}`);
    }
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return { score: clamped, breakdown };
}
