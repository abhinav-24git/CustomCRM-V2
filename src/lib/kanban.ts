import type { CrmRecord, ObjectDefinition, PipelineStage } from '@/types/crm';

/**
 * Reorders pipeline stages when dragging a column from `activeStageId` to `overStageId`.
 */
export function reorderPipelineStages(
  stages: PipelineStage[],
  activeStageId: string,
  overStageId: string
): PipelineStage[] {
  const sorted = [...stages].sort((a, b) => a.order - b.order);
  const oldIndex = sorted.findIndex((s) => s.id === activeStageId);
  const newIndex = sorted.findIndex((s) => s.id === overStageId);
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return sorted;

  const updated = [...sorted];
  const [moved] = updated.splice(oldIndex, 1);
  updated.splice(newIndex, 0, moved);
  return updated.map((stage, idx) => ({ ...stage, order: idx }));
}

/**
 * Returns a patched record data object when moving a card to a target stage.
 */
export function moveRecordToStage(
  record: CrmRecord,
  pipelineFieldKey: string,
  targetStageId: string
): Record<string, unknown> {
  return {
    ...record.data,
    [pipelineFieldKey]: targetStageId,
  };
}

/**
 * Computes the total currency value for a set of records using the object's primary currency field.
 */
export function computeStageCurrencyTotal(
  object: ObjectDefinition,
  records: CrmRecord[]
): { fieldKey: string | null; total: number } {
  const currencyField = object.fields.find((f) => f.type === 'currency' && !f.hidden);
  if (!currencyField) return { fieldKey: null, total: 0 };

  const total = records.reduce((sum, rec) => {
    const val = Number(rec.data[currencyField.key] ?? 0);
    return sum + (Number.isFinite(val) ? val : 0);
  }, 0);

  return { fieldKey: currencyField.key, total };
}
