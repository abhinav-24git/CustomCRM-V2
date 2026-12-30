import type { CrmRecord, ObjectDefinition, StageHistoryEntry } from '@/types/crm';

/**
 * Appends a stage transition entry if `stageId` is non-empty and differs from
 * the last recorded stage (avoids duplicate consecutive entries while still
 * recording revisits when a record moves away and comes back).
 */
export function appendStageHistory(
  existing: StageHistoryEntry[] | undefined,
  stageId: string | undefined | null,
  timestamp = new Date().toISOString()
): StageHistoryEntry[] {
  const history = existing ? existing.map((e) => ({ ...e })) : [];
  const cleanId = stageId ? String(stageId).trim() : '';
  if (!cleanId) return history;

  const last = history[history.length - 1];
  if (last && last.stageId === cleanId) {
    return history;
  }

  history.push({ stageId: cleanId, enteredAt: timestamp });
  return history;
}

/**
 * Returns the set of distinct stage IDs a record has actually reached.
 *
 * Rules:
 * - When `record.stageHistory` is present and non-empty, use the distinct
 *   stage IDs from history (each record counted once per stage even if it
 *   moved backwards or revisited a stage).
 * - For legacy records without `stageHistory`:
 *   - Marked `isLegacy = true` so the UI displays an incomplete-history warning.
 *   - Legacy **lost** records are counted in the **first** funnel stage only.
 *   - Legacy non-lost records are counted in their current stage only.
 */
export function getReachedStageIds(
  record: CrmRecord,
  object: ObjectDefinition
): { stageIds: Set<string>; isLegacy: boolean } {
  const stageIds = new Set<string>();
  const pipelineKey = object.pipelineFieldKey;

  if (record.stageHistory && record.stageHistory.length > 0) {
    for (const entry of record.stageHistory) {
      if (entry.stageId) stageIds.add(entry.stageId);
    }
    return { stageIds, isLegacy: false };
  }

  if (!pipelineKey || !object.stages?.length) {
    return { stageIds, isLegacy: false };
  }

  const sortedStages = [...object.stages].sort((a, b) => a.order - b.order);
  const firstFunnelStage = sortedStages.find((s) => !s.isLost) ?? sortedStages[0];
  const lostIds = new Set(sortedStages.filter((s) => s.isLost).map((s) => s.id));
  const currentStage = String(record.data[pipelineKey] ?? '').trim();

  if (currentStage && lostIds.has(currentStage)) {
    if (firstFunnelStage) {
      stageIds.add(firstFunnelStage.id);
    }
    return { stageIds, isLegacy: true };
  }

  if (currentStage) {
    stageIds.add(currentStage);
    return { stageIds, isLegacy: true };
  }

  return { stageIds, isLegacy: false };
}
