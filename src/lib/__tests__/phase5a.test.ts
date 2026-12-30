import { describe, it, expect } from 'vitest';
import { createTemplateWorkspaceBundle } from '@/data/templates';
import { evaluateAutomations, summarizeQuoteLineItems } from '@/lib/automations';
import { calculateLineItemTotal } from '@/lib/formatters';
import type { AutomationRule, CrmRecord, QuoteLineItem, TaskItem } from '@/types/crm';

describe('Phase 5A.1: Quote Totals (Hand-Checked) & Loop-Safe Automations', () => {
  it('calculates QuoteLineItem totals and summary with exact hand-checked values', () => {
    // Line 1: 3 * ₹1,000 = ₹3,000; 10% discount = ₹300 -> ₹2,700; 18% GST = ₹486 -> ₹3,186
    const line1: QuoteLineItem = {
      id: 'l1',
      productName: 'Widget A',
      quantity: 3,
      unitPrice: 1000,
      discountPercent: 10,
      taxPercent: 18,
      total: calculateLineItemTotal({
        quantity: 3,
        unitPrice: 1000,
        discountPercent: 10,
        taxPercent: 18,
      }),
    };
    expect(line1.total).toBe(3186);

    // Line 2: 2 * ₹2,500 = ₹5,000; 0% discount -> ₹5,000; 12% GST = ₹600 -> ₹5,600
    const line2: QuoteLineItem = {
      id: 'l2',
      productName: 'Service B',
      quantity: 2,
      unitPrice: 2500,
      discountPercent: 0,
      taxPercent: 12,
      total: calculateLineItemTotal({
        quantity: 2,
        unitPrice: 2500,
        discountPercent: 0,
        taxPercent: 12,
      }),
    };
    expect(line2.total).toBe(5600);

    const summary = summarizeQuoteLineItems([line1, line2]);
    // Subtotal: 3000 + 5000 = 8000
    // Discount: 300 + 0 = 300
    // Tax: 486 + 600 = 1086
    // Grand Total: 3186 + 5600 = 8786
    expect(summary.subtotal).toBe(8000);
    expect(summary.discountTotal).toBe(300);
    expect(summary.taxTotal).toBe(1086);
    expect(summary.grandTotal).toBe(8786);
  });

  it('prevents infinite recursion and duplicate tasks in automations', () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational'],
      teamSize: '2_10',
    });
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
    dealsObj.singularName = 'Admission'; // Verify renamed object works
    const wonStageId = dealsObj.stages!.find((s) => s.isWon)!.id;

    const prevRec: CrmRecord = {
      id: 'rec_d1',
      workspaceId: bundle.workspace.id,
      objectId: dealsObj.id,
      data: { name: 'Riya Admission', stage: dealsObj.stages![0].id, amount: 50000 },
      createdAt: '',
      updatedAt: '',
    };
    const nextRec: CrmRecord = {
      ...prevRec,
      data: { ...prevRec.data, stage: wonStageId },
    };

    const rule: AutomationRule = {
      id: 'r_won',
      workspaceId: bundle.workspace.id,
      name: 'On Won create task',
      enabled: true,
      trigger: { type: 'stage_changed', objectId: dealsObj.id, stageId: wonStageId },
      action: { type: 'create_task', taskTitle: 'Send welcome kit' },
    };

    // First run creates 1 task
    const res1 = evaluateAutomations({
      eventType: 'stage_changed',
      record: nextRec,
      previousRecord: prevRec,
      object: dealsObj,
      rules: [rule],
      existingTasks: [],
      workspaceId: bundle.workspace.id,
    });
    expect(res1.createdTasks).toHaveLength(1);
    expect(res1.createdTasks[0].title).toBe('Send welcome kit — Riya Admission');

    // Second run with that task already existing creates 0 duplicate tasks
    const res2 = evaluateAutomations({
      eventType: 'stage_changed',
      record: nextRec,
      previousRecord: prevRec,
      object: dealsObj,
      rules: [rule],
      existingTasks: res1.createdTasks as TaskItem[],
      workspaceId: bundle.workspace.id,
    });
    expect(res2.createdTasks).toHaveLength(0);

    // Recursion guard: automationDepth > 0 produces no actions
    const resDepth = evaluateAutomations({
      eventType: 'stage_changed',
      record: nextRec,
      previousRecord: prevRec,
      object: dealsObj,
      rules: [rule],
      existingTasks: [],
      workspaceId: bundle.workspace.id,
      automationDepth: 1,
    });
    expect(resDepth.createdTasks).toHaveLength(0);
    expect(Object.keys(resDepth.fieldPatches)).toHaveLength(0);
  });

  it('safely skips automation rules targeting deleted fields or stages', () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'services',
      goals: ['operational'],
      teamSize: 'just_me',
    });
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
    const rec: CrmRecord = {
      id: 'rec_x',
      workspaceId: bundle.workspace.id,
      objectId: dealsObj.id,
      data: { name: 'Website Project', stage: dealsObj.stages![0].id },
      createdAt: '',
      updatedAt: '',
    };

    const staleFieldRule: AutomationRule = {
      id: 'r_stale_fld',
      workspaceId: bundle.workspace.id,
      name: 'Set deleted field',
      enabled: true,
      trigger: { type: 'record_created', objectId: dealsObj.id },
      action: { type: 'update_field', fieldKey: 'deleted_field_xyz', value: 'foo' },
    };

    const res = evaluateAutomations({
      eventType: 'record_created',
      record: rec,
      object: dealsObj,
      rules: [staleFieldRule],
      existingTasks: [],
      workspaceId: bundle.workspace.id,
    });
    expect(Object.keys(res.fieldPatches)).toHaveLength(0);
  });
});
