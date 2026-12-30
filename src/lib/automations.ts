import { generateId, calculateLineItemTotal } from '@/lib/formatters';
import type {
  AutomationRule,
  CrmRecord,
  ObjectDefinition,
  QuoteLineItem,
  TaskItem,
} from '@/types/crm';

export interface AutomationExecutionResult {
  createdTasks: TaskItem[];
  fieldPatches: Record<string, unknown>;
}

/**
 * Computes quote subtotal, discount amount, tax amount, and grand total with exact rounding.
 */
export function summarizeQuoteLineItems(items: QuoteLineItem[]): {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
} {
  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  let grandTotal = 0;

  for (const item of items) {
    const lineSub = item.quantity * item.unitPrice;
    const lineDisc = lineSub * ((item.discountPercent || 0) / 100);
    const afterDisc = lineSub - lineDisc;
    const lineTax = afterDisc * ((item.taxPercent || 0) / 100);
    const lineTotal = calculateLineItemTotal(item);

    subtotal += lineSub;
    discountTotal += lineDisc;
    taxTotal += lineTax;
    grandTotal += lineTotal;
  }

  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    subtotal: r(subtotal),
    discountTotal: r(discountTotal),
    taxTotal: r(taxTotal),
    grandTotal: r(grandTotal),
  };
}

/**
 * Evaluates matching Operational automation rules WITHOUT recursion or duplicate tasks.
 *
 * Safeguards:
 * 1. `isAutomationDepth > 0` immediately exits to prevent infinite trigger loops.
 * 2. Tasks are deduplicated by matching (linkedRecordId, title) against existing tasks.
 * 3. `update_field` only applies if the record doesn't already hold that exact value.
 * 4. Safely skips rules whose target field/stage has been deleted.
 */
export function evaluateAutomations(params: {
  eventType: 'record_created' | 'stage_changed';
  record: CrmRecord;
  previousRecord?: CrmRecord;
  object: ObjectDefinition | undefined;
  rules: AutomationRule[];
  existingTasks: TaskItem[];
  workspaceId: string;
  actorId?: string;
  automationDepth?: number;
}): AutomationExecutionResult {
  const {
    eventType,
    record,
    previousRecord,
    object,
    rules,
    existingTasks,
    workspaceId,
    actorId,
    automationDepth = 0,
  } = params;

  if (automationDepth > 0 || !object) {
    return { createdTasks: [], fieldPatches: {} };
  }

  const createdTasks: TaskItem[] = [];
  const fieldPatches: Record<string, unknown> = {};
  const pipelineKey = object.pipelineFieldKey;

  const newStage = pipelineKey ? String(record.data[pipelineKey] ?? '') : '';
  const prevStage =
    pipelineKey && previousRecord ? String(previousRecord.data[pipelineKey] ?? '') : '';

  // For stage_changed, skip if stage did not actually change
  if (eventType === 'stage_changed' && newStage === prevStage) {
    return { createdTasks: [], fieldPatches: {} };
  }

  for (const rule of rules) {
    if (!rule.enabled) continue;
    if (rule.trigger.objectId !== object.id) continue;
    if (rule.trigger.type !== eventType) continue;

    if (eventType === 'stage_changed') {
      if (!rule.trigger.stageId) continue;
      // Safely ignore if stage was deleted from object
      const stageExists = (object.stages ?? []).some((s) => s.id === rule.trigger.stageId);
      if (!stageExists) continue;
      if (newStage !== rule.trigger.stageId) continue;
    }

    if (rule.action.type === 'create_task' && rule.action.taskTitle?.trim()) {
      const recordTitle = String(record.data[object.primaryFieldKey] ?? '').trim();
      const finalTitle = recordTitle
        ? `${rule.action.taskTitle.trim()} — ${recordTitle}`
        : rule.action.taskTitle.trim();

      // Prevent duplicate task creation for the same record + title
      const alreadyExists =
        existingTasks.some(
          (t) => t.linkedRecordId === record.id && t.title === finalTitle
        ) ||
        createdTasks.some(
          (t) => t.linkedRecordId === record.id && t.title === finalTitle
        );

      if (!alreadyExists) {
        const due = new Date();
        due.setDate(due.getDate() + 2);
        createdTasks.push({
          id: generateId('tsk'),
          workspaceId,
          title: finalTitle,
          dueDate: due.toISOString().slice(0, 10),
          completed: false,
          priority: 'medium',
          linkedRecordId: record.id,
          linkedObjectId: object.id,
          assigneeId: record.assigneeId ?? actorId,
          createdAt: new Date().toISOString(),
        });
      }
    } else if (rule.action.type === 'update_field' && rule.action.fieldKey) {
      // Safely ignore if field was deleted from object
      const fieldExists = object.fields.some((f) => f.key === rule.action.fieldKey);
      if (!fieldExists) continue;
      const currentVal = String(record.data[rule.action.fieldKey] ?? '');
      const nextVal = rule.action.value ?? '';
      if (currentVal !== nextVal) {
        fieldPatches[rule.action.fieldKey] = nextVal;
      }
    }
  }

  return { createdTasks, fieldPatches };
}
