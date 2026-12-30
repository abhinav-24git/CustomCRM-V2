import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import {
  createBlankWorkspaceBundle,
  createTemplateWorkspaceBundle,
  INDUSTRY_OPTIONS,
} from '@/data/templates';
import { computeRecordHealthScore, computeRecordLtv, evaluateSegment } from '@/lib/rulesEngine';
import { formatDateIN, formatINR, calculateLineItemTotal } from '@/lib/formatters';
import { CURRENT_SCHEMA_VERSION } from '@/types/crm';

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

describe('Phase 1: Repository, Persistence, Isolation & Templates', () => {
  let storage: MockStorage;
  let repo: LocalStorageRepository;

  beforeEach(() => {
    storage = new MockStorage();
    repo = new LocalStorageRepository(storage, 'test_db');
  });

  it('persists and restores workspaces and session with schemaVersion', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'real_estate',
      goals: ['operational', 'analytical'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    await repo.saveSession({
      userId: bundle.teamMembers[0].id,
      name: bundle.teamMembers[0].name,
      email: bundle.teamMembers[0].email,
      role: 'admin',
      activeWorkspaceId: bundle.workspace.id,
    });

    // Re-instantiate repository from same storage to verify persistence
    const repo2 = new LocalStorageRepository(storage, 'test_db');
    const session = await repo2.getSession();
    const loaded = await repo2.getWorkspaceBundle(bundle.workspace.id);

    expect(session?.activeWorkspaceId).toBe(bundle.workspace.id);
    expect(loaded?.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(loaded?.workspace.name).toBe('Aashiyana Realty CRM');
    expect(loaded?.teamMembers.length).toBeGreaterThan(1);
  });

  it('enforces strict workspaceId isolation across workspaces', async () => {
    const ws1 = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational'],
      teamSize: 'just_me',
    });
    const ws2 = createTemplateWorkspaceBundle({
      industry: 'clinic',
      goals: ['strategic'],
      teamSize: '11_50',
    });

    await repo.saveWorkspaceBundle(ws1);
    await repo.saveWorkspaceBundle(ws2);

    const ws1Records = await repo.listRecords(ws1.workspace.id);
    const ws2Records = await repo.listRecords(ws2.workspace.id);

    expect(ws1Records.every((r) => r.workspaceId === ws1.workspace.id)).toBe(true);
    expect(ws2Records.every((r) => r.workspaceId === ws2.workspace.id)).toBe(true);
    expect(ws1Records.some((r) => ws2Records.some((r2) => r2.id === r.id))).toBe(false);

    // "Just me" hides collaborative by default
    expect(ws1.workspace.enabledModules.collaborative).toBe(false);
  });

  it('creates blank workspace with ONLY Contacts, zero dummy records, and zero enabled modules', async () => {
    const blank = createBlankWorkspaceBundle({ workspaceName: 'Minimal Co' });
    await repo.saveWorkspaceBundle(blank);

    const loaded = await repo.getWorkspaceBundle(blank.workspace.id);
    expect(loaded?.objects).toHaveLength(1);
    expect(loaded?.objects[0].slug).toBe('contacts');
    expect(loaded?.records).toHaveLength(0);
    expect(loaded?.widgets).toHaveLength(0);
    expect(Object.values(loaded!.workspace.enabledModules).every((v) => v === false)).toBe(true);
  });

  it('seeds all 7 industry templates with Indian data and configurable rules', async () => {
    for (const opt of INDUSTRY_OPTIONS) {
      const bundle = createTemplateWorkspaceBundle({
        industry: opt.id,
        customIndustryLabel: opt.id === 'other' ? 'Logistics' : undefined,
        goals: ['operational', 'analytical', 'collaborative', 'strategic'],
        teamSize: '2_10',
      });
      expect(bundle.objects.length).toBeGreaterThanOrEqual(7);
      expect(bundle.records.length).toBeGreaterThan(5);
      expect(bundle.leadConversionConfig).toBeDefined();
      expect(bundle.ltvRule).toBeDefined();
      expect(bundle.healthScoreRule).toBeDefined();
    }
  });

  it('handles dependent deletion safely for fields, stages, and objects', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational', 'analytical', 'strategic'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    const wsId = bundle.workspace.id;
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;

    // Stage dependency & safe reassignment
    const stageToDelete = dealsObj.stages![0].id;
    const fallbackStage = dealsObj.stages![1].id;
    const stageDeps = await repo.getStageDependencies(wsId, dealsObj.id, stageToDelete);
    expect(stageDeps).toBeDefined();
    await repo.deleteStage(wsId, dealsObj.id, stageToDelete, fallbackStage);

    const updatedDeals = (await repo.listObjects(wsId)).find((o) => o.id === dealsObj.id)!;
    expect(updatedDeals.stages?.some((s) => s.id === stageToDelete)).toBe(false);

    // Field dependency & safe cleanup
    const fieldDeps = await repo.getFieldDependencies(wsId, dealsObj.id, 'amount');
    expect(fieldDeps.recordCount).toBeGreaterThan(0);
    expect(fieldDeps.widgetCount).toBeGreaterThan(0);
    await repo.deleteField(wsId, dealsObj.id, 'amount');

    const widgetsAfter = await repo.listWidgets(wsId);
    expect(widgetsAfter.some((w) => w.metricFieldKey === 'amount')).toBe(false);

    // Object dependency & cascade cleanup
    const objDeps = await repo.getObjectDependencies(wsId, dealsObj.id);
    expect(objDeps.recordCount).toBeGreaterThan(0);
    await repo.deleteObject(wsId, dealsObj.id);

    const objectsAfter = await repo.listObjects(wsId);
    expect(objectsAfter.some((o) => o.id === dealsObj.id)).toBe(false);
    const recordsAfter = await repo.listRecords(wsId, dealsObj.id);
    expect(recordsAfter).toHaveLength(0);
  });

  it('computes configurable LTV, Health Score, Segments, QuoteLineItem, and Indian formats', () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'services',
      goals: ['strategic'],
      teamSize: '2_10',
    });
    const contactsObj = bundle.objects.find((o) => o.slug === 'contacts')!;
    const firstContact = bundle.records.find((r) => r.objectId === contactsObj.id)!;

    const ltv = computeRecordLtv(firstContact, bundle.ltvRule, bundle.records, bundle.objects);
    expect(ltv).toBeGreaterThan(0);

    const health = computeRecordHealthScore(
      firstContact,
      bundle.healthScoreRule,
      ltv,
      bundle.records,
      bundle.activities,
      bundle.objects
    );
    expect(health.score).toBeGreaterThanOrEqual(50);
    expect(health.breakdown.length).toBeGreaterThan(0);

    const segMatches = evaluateSegment(bundle.segments[0], bundle.records);
    expect(segMatches.length).toBeGreaterThanOrEqual(0);

    expect(formatINR(1250000)).toContain('₹12,50,000');
    expect(formatINR(12500000, true)).toBe('₹1.25 Cr');
    expect(formatDateIN('2026-12-30')).toBe('30/12/2026');
    expect(
      calculateLineItemTotal({
        quantity: 2,
        unitPrice: 1000,
        discountPercent: 10,
        taxPercent: 18,
      })
    ).toBe(2124);
  });

  it('exports and imports workspace configuration JSON with schemaVersion', async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'retail',
      goals: ['operational'],
      teamSize: '2_10',
    });
    await repo.saveWorkspaceBundle(bundle);
    const json = await repo.exportWorkspaceConfigJson(bundle.workspace.id);
    const parsed = JSON.parse(json);
    expect(parsed.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);

    await repo.deleteWorkspace(bundle.workspace.id);
    expect(await repo.getWorkspaceBundle(bundle.workspace.id)).toBeNull();

    const imported = await repo.importWorkspaceConfigJson(json);
    expect(imported.workspace.id).toBe(bundle.workspace.id);
    expect(await repo.getWorkspaceBundle(bundle.workspace.id)).not.toBeNull();
  });
});
