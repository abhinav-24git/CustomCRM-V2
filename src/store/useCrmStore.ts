import { create } from 'zustand';
import { crmRepository } from '@/repositories/LocalStorageRepository';
import {
  createBlankWorkspaceBundle,
  createTemplateWorkspaceBundle,
} from '@/data/templates';
import type {
  ActivityItem,
  AutomationRule,
  CrmGoal,
  CrmModuleId,
  CrmRecord,
  DashboardWidget,
  DependencyReport,
  HealthScoreRuleConfig,
  IndustryType,
  LtvRuleConfig,
  ObjectDefinition,
  PipelineStage,
  QuoteLineItem,
  SavedView,
  SegmentDefinition,
  TaskItem,
  TeamMember,
  TeamSize,
  UserSession,
  Workspace,
  WorkspaceBundle,
} from '@/types/crm';
import { generateId } from '@/lib/formatters';
import { evaluateAutomations, summarizeQuoteLineItems } from '@/lib/automations';
import { appendStageHistory } from '@/lib/stageHistory';
import { cloneBundleIntoWorkspace } from '@/lib/customization';

interface CrmState {
  initialized: boolean;
  session: UserSession | null;
  workspaces: Workspace[];
  activeBundle: WorkspaceBundle | null;
  storageError: string | null;

  init: () => Promise<void>;
  dismissStorageError: () => void;
  refreshActiveWorkspace: () => Promise<void>;
  loginDemo: () => Promise<void>;
  loginUser: (params: { name: string; email: string; mode: 'login' | 'signup' }) => Promise<'workspace' | 'onboarding'>;
  createWorkspaceFromTemplate: (params: {
    industry: IndustryType;
    customIndustryLabel?: string;
    goals: CrmModuleId[];
    teamSize: TeamSize;
    ownerName?: string;
    ownerEmail?: string;
  }) => Promise<WorkspaceBundle>;
  createBlankWorkspace: (params: {
    workspaceName?: string;
    industry?: IndustryType;
    customIndustryLabel?: string;
    teamSize?: TeamSize;
    ownerName?: string;
    ownerEmail?: string;
  }) => Promise<WorkspaceBundle>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  toggleModule: (moduleId: CrmModuleId, enabled: boolean) => Promise<void>;
  toggleThemeMode: () => Promise<void>;
  logout: () => Promise<void>;

  // Records, Views, Stages, Activities, Tasks, Lead Conversion
  createRecord: (objectId: string, data: Record<string, unknown>) => Promise<CrmRecord | null>;
  updateRecord: (recordId: string, patch: Partial<CrmRecord>) => Promise<void>;
  deleteRecord: (recordId: string) => Promise<void>;
  upsertView: (view: SavedView) => Promise<void>;
  deleteView: (viewId: string) => Promise<void>;
  updateStages: (objectId: string, stages: PipelineStage[]) => Promise<void>;
  addActivity: (activity: Omit<ActivityItem, 'id' | 'workspaceId' | 'createdAt'>) => Promise<void>;
  upsertTask: (task: TaskItem) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  convertLead: (leadRecordId: string) => Promise<{ contactId: string; dealId?: string } | null>;

  // Phase 4: No-Code Customization Actions
  updateWorkspaceBranding: (patch: Partial<Pick<Workspace, 'name' | 'logoText' | 'accentColor'>>) => Promise<void>;
  upsertObject: (obj: ObjectDefinition) => Promise<void>;
  reorderObjects: (orderedIds: string[]) => Promise<void>;
  getObjectDependencies: (objectId: string) => Promise<DependencyReport>;
  deleteObject: (objectId: string) => Promise<void>;
  getFieldDependencies: (objectId: string, fieldKey: string) => Promise<DependencyReport>;
  deleteField: (objectId: string, fieldKey: string) => Promise<void>;
  getStageDependencies: (objectId: string, stageId: string) => Promise<DependencyReport>;
  deleteStage: (objectId: string, stageId: string, fallbackStageId?: string) => Promise<void>;
  exportConfigJson: () => Promise<string>;
  importConfigIntoCurrentWorkspace: (bundle: WorkspaceBundle) => Promise<void>;
  resetDemoData: () => Promise<void>;

  // Phase 5A: Quotes, Automations & Team Members
  updateQuoteLineItems: (recordId: string, lineItems: QuoteLineItem[]) => Promise<void>;
  upsertAutomation: (rule: AutomationRule) => Promise<void>;
  deleteAutomation: (ruleId: string) => Promise<void>;
  upsertTeamMember: (member: TeamMember) => Promise<void>;
  deleteTeamMember: (memberId: string) => Promise<void>;

  // Phase 5B: Analytical & Strategic CRM
  upsertWidget: (widget: DashboardWidget) => Promise<void>;
  deleteWidget: (widgetId: string) => Promise<void>;
  reorderWidgets: (orderedIds: string[]) => Promise<void>;
  upsertGoal: (goal: CrmGoal) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  upsertSegment: (segment: SegmentDefinition) => Promise<void>;
  deleteSegment: (segmentId: string) => Promise<void>;
  updateLtvRule: (rule: LtvRuleConfig) => Promise<void>;
  updateHealthScoreRule: (rule: HealthScoreRuleConfig) => Promise<void>;
}

export const useCrmStore = create<CrmState>((set, get) => ({
  initialized: false,
  session: null,
  workspaces: [],
  activeBundle: null,
  storageError: null,

  dismissStorageError: () => {
    crmRepository.clearLastError();
    set({ storageError: null });
  },

  init: async () => {
    const session = await crmRepository.getSession();
    const workspaces = await crmRepository.listWorkspaces();
    let activeBundle: WorkspaceBundle | null = null;

    if (session?.activeWorkspaceId) {
      activeBundle = await crmRepository.getWorkspaceBundle(session.activeWorkspaceId);
    }

    const lastErr = crmRepository.getLastError();
    set({
      initialized: true,
      session,
      workspaces,
      activeBundle,
      storageError: lastErr ? lastErr.message : null,
    });
  },

  refreshActiveWorkspace: async () => {
    const { session } = get();
    const workspaces = await crmRepository.listWorkspaces();
    const activeBundle = session?.activeWorkspaceId
      ? await crmRepository.getWorkspaceBundle(session.activeWorkspaceId)
      : null;
    set({ workspaces, activeBundle });
  },

  loginDemo: async () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational', 'analytical', 'collaborative', 'strategic'],
      teamSize: '2_10',
      ownerName: 'Raghavendra Menon',
      ownerEmail: 'raghav@example.com',
    });
    await crmRepository.saveWorkspaceBundle(bundle);
    const session: UserSession = {
      userId: bundle.teamMembers[0].id,
      name: bundle.teamMembers[0].name,
      email: bundle.teamMembers[0].email,
      role: 'admin',
      activeWorkspaceId: bundle.workspace.id,
    };
    await crmRepository.saveSession(session);
    const workspaces = await crmRepository.listWorkspaces();
    set({ session, workspaces, activeBundle: bundle, initialized: true });
  },

  loginUser: async ({ name, email, mode }) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || cleanEmail.split('@')[0] || 'User';

    if (mode === 'login') {
      const workspaces = await crmRepository.listWorkspaces();
      for (const ws of workspaces) {
        const bundle = await crmRepository.getWorkspaceBundle(ws.id);
        const match = bundle?.teamMembers.find(
          (m) => m.email.toLowerCase() === cleanEmail
        );
        if (bundle && match) {
          const session: UserSession = {
            userId: match.id,
            name: match.name,
            email: match.email,
            role: match.role,
            activeWorkspaceId: ws.id,
          };
          await crmRepository.saveSession(session);
          set({ session, workspaces, activeBundle: bundle, initialized: true });
          return 'workspace';
        }
      }
      // Fallback: if workspaces exist and user logs in with any email, open most recent workspace
      if (workspaces.length > 0) {
        const firstBundle = await crmRepository.getWorkspaceBundle(workspaces[0].id);
        if (firstBundle) {
          const session: UserSession = {
            userId: generateId('usr'),
            name: cleanName,
            email: cleanEmail,
            role: 'admin',
            activeWorkspaceId: firstBundle.workspace.id,
          };
          await crmRepository.saveSession(session);
          set({ session, workspaces, activeBundle: firstBundle, initialized: true });
          return 'workspace';
        }
      }
    }

    // New user or no existing workspace -> go to onboarding
    const session: UserSession = {
      userId: generateId('usr'),
      name: cleanName,
      email: cleanEmail,
      role: 'admin',
      activeWorkspaceId: null,
    };
    await crmRepository.saveSession(session);
    const workspaces = await crmRepository.listWorkspaces();
    set({ session, workspaces, activeBundle: null, initialized: true });
    return 'onboarding';
  },

  createWorkspaceFromTemplate: async (params) => {
    const bundle = createTemplateWorkspaceBundle(params);
    await crmRepository.saveWorkspaceBundle(bundle);
    const currentSession = get().session;
    const session: UserSession = currentSession
      ? { ...currentSession, activeWorkspaceId: bundle.workspace.id }
      : {
          userId: generateId('usr'),
          name: params.ownerName || 'Workspace Owner',
          email: params.ownerEmail || 'owner@example.com',
          role: 'admin',
          activeWorkspaceId: bundle.workspace.id,
        };
    await crmRepository.saveSession(session);
    const workspaces = await crmRepository.listWorkspaces();
    set({ session, workspaces, activeBundle: bundle });
    return bundle;
  },

  createBlankWorkspace: async (params) => {
    const bundle = createBlankWorkspaceBundle(params);
    await crmRepository.saveWorkspaceBundle(bundle);
    const currentSession = get().session;
    const session: UserSession = currentSession
      ? { ...currentSession, activeWorkspaceId: bundle.workspace.id }
      : {
          userId: generateId('usr'),
          name: params.ownerName || 'Workspace Owner',
          email: params.ownerEmail || 'owner@example.com',
          role: 'admin',
          activeWorkspaceId: bundle.workspace.id,
        };
    await crmRepository.saveSession(session);
    const workspaces = await crmRepository.listWorkspaces();
    set({ session, workspaces, activeBundle: bundle });
    return bundle;
  },

  switchWorkspace: async (workspaceId) => {
    const bundle = await crmRepository.getWorkspaceBundle(workspaceId);
    if (!bundle) return;
    const currentSession = get().session;
    if (currentSession) {
      const updated = { ...currentSession, activeWorkspaceId: workspaceId };
      await crmRepository.saveSession(updated);
      set({ session: updated, activeBundle: bundle });
    } else {
      set({ activeBundle: bundle });
    }
  },

  toggleModule: async (moduleId, enabled) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.toggleModule(activeBundle.workspace.id, moduleId, enabled);
    await get().refreshActiveWorkspace();
  },

  toggleThemeMode: async () => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    const next = activeBundle.workspace.themeMode === 'dark' ? 'light' : 'dark';
    await crmRepository.updateWorkspace(activeBundle.workspace.id, { themeMode: next });
    await get().refreshActiveWorkspace();
  },

  logout: async () => {
    await crmRepository.saveSession(null);
    set({ session: null, activeBundle: null });
  },

  createRecord: async (objectId, data) => {
    const { activeBundle, session } = get();
    if (!activeBundle) return null;
    const wsId = activeBundle.workspace.id;
    const now = new Date().toISOString();
    const obj = activeBundle.objects.find((o) => o.id === objectId);
    const initialStage =
      obj?.pipelineFieldKey && data[obj.pipelineFieldKey]
        ? String(data[obj.pipelineFieldKey])
        : undefined;
    const initialHistory = initialStage
      ? appendStageHistory([], initialStage, now)
      : undefined;

    const record: CrmRecord = {
      id: generateId('rec'),
      workspaceId: wsId,
      objectId,
      data,
      stageHistory: initialHistory,
      assigneeId: session?.userId,
      createdAt: now,
      updatedAt: now,
    };
    let created: CrmRecord;
    try {
      created = await crmRepository.createRecord(wsId, record);
    } catch (err) {
      set({ storageError: err instanceof Error ? err.message : 'Failed to save record.' });
      return null;
    }

    // Run Operational automations on record_created (non-recursive, deduplicated)
    if (activeBundle.workspace.enabledModules.operational) {
      const res = evaluateAutomations({
        eventType: 'record_created',
        record: created,
        object: obj,
        rules: activeBundle.automations,
        existingTasks: activeBundle.tasks,
        workspaceId: wsId,
        actorId: session?.userId,
        automationDepth: 0,
      });
      try {
        for (const task of res.createdTasks) {
          await crmRepository.upsertTask(wsId, task);
        }
        if (Object.keys(res.fieldPatches).length > 0) {
          const nextData = { ...created.data, ...res.fieldPatches };
          const autoStage =
            obj?.pipelineFieldKey && res.fieldPatches[obj.pipelineFieldKey]
              ? String(res.fieldPatches[obj.pipelineFieldKey])
              : undefined;
          const nextHistory = autoStage
            ? appendStageHistory(created.stageHistory, autoStage, new Date().toISOString())
            : created.stageHistory;
          await crmRepository.updateRecord(wsId, created.id, {
            data: nextData,
            stageHistory: nextHistory,
          });
        }
      } catch (err) {
        set({ storageError: err instanceof Error ? err.message : 'Failed to run automation write.' });
      }
    }

    await get().refreshActiveWorkspace();
    return created;
  },

  updateRecord: async (recordId, patch) => {
    const { activeBundle, session } = get();
    if (!activeBundle) return;
    const wsId = activeBundle.workspace.id;
    const previousRecord = activeBundle.records.find((r) => r.id === recordId);
    const obj = previousRecord
      ? activeBundle.objects.find((o) => o.id === previousRecord.objectId)
      : undefined;

    // Record stage transition history whenever pipeline field changes
    let nextPatch: Partial<CrmRecord> = patch;
    if (previousRecord && obj?.pipelineFieldKey && patch.data) {
      const nextStageVal = patch.data[obj.pipelineFieldKey];
      const nextStage = nextStageVal ? String(nextStageVal) : '';
      const prevStage = previousRecord.data[obj.pipelineFieldKey]
        ? String(previousRecord.data[obj.pipelineFieldKey])
        : '';
      if (nextStage && nextStage !== prevStage) {
        const baseHistory = patch.stageHistory ?? previousRecord.stageHistory;
        nextPatch = {
          ...patch,
          stageHistory: appendStageHistory(
            baseHistory,
            nextStage,
            new Date().toISOString()
          ),
        };
      }
    }

    let updated: CrmRecord;
    try {
      updated = await crmRepository.updateRecord(wsId, recordId, nextPatch);
    } catch (err) {
      set({ storageError: err instanceof Error ? err.message : 'Failed to save changes.' });
      return;
    }

    // Run Operational automations on stage_changed (non-recursive, deduplicated)
    if (activeBundle.workspace.enabledModules.operational && previousRecord) {
      const res = evaluateAutomations({
        eventType: 'stage_changed',
        record: updated,
        previousRecord,
        object: obj,
        rules: activeBundle.automations,
        existingTasks: activeBundle.tasks,
        workspaceId: wsId,
        actorId: session?.userId,
        automationDepth: 0,
      });
      for (const task of res.createdTasks) {
        await crmRepository.upsertTask(wsId, task);
      }
      if (Object.keys(res.fieldPatches).length > 0) {
        const nextData = { ...updated.data, ...res.fieldPatches };
        const autoStage =
          obj?.pipelineFieldKey && res.fieldPatches[obj.pipelineFieldKey]
            ? String(res.fieldPatches[obj.pipelineFieldKey])
            : undefined;
        const nextHistory = autoStage
          ? appendStageHistory(updated.stageHistory, autoStage, new Date().toISOString())
          : updated.stageHistory;
        await crmRepository.updateRecord(wsId, updated.id, {
          data: nextData,
          stageHistory: nextHistory,
        });
      }
    }

    await get().refreshActiveWorkspace();
  },

  deleteRecord: async (recordId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteRecord(activeBundle.workspace.id, recordId);
    await get().refreshActiveWorkspace();
  },

  upsertView: async (view) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    const wsId = activeBundle.workspace.id;
    // If marking as default, unset other default views for the same object
    if (view.isDefault) {
      for (const existing of activeBundle.views) {
        if (existing.objectId === view.objectId && existing.id !== view.id && existing.isDefault) {
          await crmRepository.upsertView(wsId, { ...existing, isDefault: false });
        }
      }
    }
    await crmRepository.upsertView(wsId, view);
    await get().refreshActiveWorkspace();
  },

  deleteView: async (viewId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteView(activeBundle.workspace.id, viewId);
    await get().refreshActiveWorkspace();
  },

  updateStages: async (objectId, stages) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.updateStages(activeBundle.workspace.id, objectId, stages);
    await get().refreshActiveWorkspace();
  },

  addActivity: async (activity) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.addActivity(activeBundle.workspace.id, {
      ...activity,
      id: generateId('act'),
      workspaceId: activeBundle.workspace.id,
      createdAt: new Date().toISOString(),
    });
    await get().refreshActiveWorkspace();
  },

  upsertTask: async (task) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.upsertTask(activeBundle.workspace.id, task);
    await get().refreshActiveWorkspace();
  },

  deleteTask: async (taskId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteTask(activeBundle.workspace.id, taskId);
    await get().refreshActiveWorkspace();
  },

  convertLead: async (leadRecordId) => {
    const { activeBundle, session } = get();
    if (!activeBundle) return null;
    const cfg = activeBundle.leadConversionConfig;
    if (!cfg) return null;

    const lead = activeBundle.records.find((r) => r.id === leadRecordId);
    if (!lead || lead.objectId !== cfg.sourceObjectId) return null;

    const wsId = activeBundle.workspace.id;
    const now = new Date().toISOString();

    // 1. Build Contact record from configurable field mappings
    const contactData: Record<string, unknown> = {};
    for (const m of cfg.contactFieldMappings) {
      if (lead.data[m.sourceFieldKey] !== undefined) {
        contactData[m.targetFieldKey] = lead.data[m.sourceFieldKey];
      }
    }
    const contactId = generateId('rec');
    await crmRepository.createRecord(wsId, {
      id: contactId,
      workspaceId: wsId,
      objectId: cfg.targetContactObjectId,
      data: contactData,
      assigneeId: lead.assigneeId ?? session?.userId,
      createdAt: now,
      updatedAt: now,
    });

    // 2. Optionally build Deal record from configurable field mappings
    let dealId: string | undefined;
    if (cfg.targetDealObjectId) {
      const dealObj = activeBundle.objects.find((o) => o.id === cfg.targetDealObjectId);
      const dealData: Record<string, unknown> = {};
      for (const m of cfg.dealFieldMappings) {
        if (lead.data[m.sourceFieldKey] !== undefined) {
          dealData[m.targetFieldKey] = lead.data[m.sourceFieldKey];
        }
      }
      // Link contact if deal object has a relation field pointing to targetContactObjectId
      const contactRelField = dealObj?.fields.find(
        (f) => f.type === 'relation' && f.relationObjectId === cfg.targetContactObjectId
      );
      if (contactRelField) {
        dealData[contactRelField.key] = contactId;
      }
      if (dealObj?.pipelineFieldKey && dealObj.stages?.length) {
        dealData[dealObj.pipelineFieldKey] = dealObj.stages[0].id;
      }
      dealId = generateId('rec');
      const dealInitialStage =
        dealObj?.pipelineFieldKey && dealData[dealObj.pipelineFieldKey]
          ? String(dealData[dealObj.pipelineFieldKey])
          : undefined;
      await crmRepository.createRecord(wsId, {
        id: dealId,
        workspaceId: wsId,
        objectId: cfg.targetDealObjectId,
        data: dealData,
        stageHistory: dealInitialStage
          ? appendStageHistory([], dealInitialStage, now)
          : undefined,
        assigneeId: lead.assigneeId ?? session?.userId,
        createdAt: now,
        updatedAt: now,
      });
    }

    // 3. Mark lead as converted if configured
    if (cfg.statusFieldKey && cfg.convertedStatusValue) {
      await crmRepository.updateRecord(wsId, lead.id, {
        data: { ...lead.data, [cfg.statusFieldKey]: cfg.convertedStatusValue },
        stageHistory: appendStageHistory(lead.stageHistory, cfg.convertedStatusValue, now),
      });
    }

    // 4. Log system activity on new contact
    await crmRepository.addActivity(wsId, {
      id: generateId('act'),
      workspaceId: wsId,
      recordId: contactId,
      objectId: cfg.targetContactObjectId,
      type: 'system',
      title: 'Converted from lead',
      body: dealId ? 'Created contact and linked deal.' : 'Created contact from lead.',
      createdBy: session?.userId ?? 'system',
      createdAt: now,
    });

    await get().refreshActiveWorkspace();
    return { contactId, dealId };
  },

  // --- Phase 4: No-Code Customization Actions ---
  updateWorkspaceBranding: async (patch) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.updateWorkspace(activeBundle.workspace.id, patch);
    await get().refreshActiveWorkspace();
  },

  upsertObject: async (obj) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.upsertObject(activeBundle.workspace.id, obj);
    // Ensure a default saved view exists for newly created custom objects
    const existingViews = activeBundle.views.filter((v) => v.objectId === obj.id);
    if (existingViews.length === 0) {
      await crmRepository.upsertView(activeBundle.workspace.id, {
        id: generateId('view'),
        workspaceId: activeBundle.workspace.id,
        objectId: obj.id,
        name: `All ${obj.pluralName}`,
        type: obj.hasPipeline ? 'kanban' : 'table',
        filters: [],
        isDefault: true,
      });
    }
    await get().refreshActiveWorkspace();
  },

  reorderObjects: async (orderedIds) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    const wsId = activeBundle.workspace.id;
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    for (const obj of activeBundle.objects) {
      const nextOrder = orderMap.get(obj.id);
      if (nextOrder !== undefined && nextOrder !== obj.navOrder) {
        await crmRepository.upsertObject(wsId, { ...obj, navOrder: nextOrder });
      }
    }
    await get().refreshActiveWorkspace();
  },

  getObjectDependencies: async (objectId) => {
    const { activeBundle } = get();
    if (!activeBundle) {
      return { recordCount: 0, viewCount: 0, widgetCount: 0, automationCount: 0, relationCount: 0, segmentCount: 0, warnings: [] };
    }
    return crmRepository.getObjectDependencies(activeBundle.workspace.id, objectId);
  },

  deleteObject: async (objectId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteObject(activeBundle.workspace.id, objectId);
    await get().refreshActiveWorkspace();
  },

  getFieldDependencies: async (objectId, fieldKey) => {
    const { activeBundle } = get();
    if (!activeBundle) {
      return { recordCount: 0, viewCount: 0, widgetCount: 0, automationCount: 0, relationCount: 0, segmentCount: 0, warnings: [] };
    }
    return crmRepository.getFieldDependencies(activeBundle.workspace.id, objectId, fieldKey);
  },

  deleteField: async (objectId, fieldKey) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteField(activeBundle.workspace.id, objectId, fieldKey);
    await get().refreshActiveWorkspace();
  },

  getStageDependencies: async (objectId, stageId) => {
    const { activeBundle } = get();
    if (!activeBundle) {
      return { recordCount: 0, viewCount: 0, widgetCount: 0, automationCount: 0, relationCount: 0, segmentCount: 0, warnings: [] };
    }
    return crmRepository.getStageDependencies(activeBundle.workspace.id, objectId, stageId);
  },

  deleteStage: async (objectId, stageId, fallbackStageId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteStage(activeBundle.workspace.id, objectId, stageId, fallbackStageId);
    await get().refreshActiveWorkspace();
  },

  exportConfigJson: async () => {
    const { activeBundle } = get();
    if (!activeBundle) return '';
    return crmRepository.exportWorkspaceConfigJson(activeBundle.workspace.id);
  },

  importConfigIntoCurrentWorkspace: async (bundle) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    const cloned = cloneBundleIntoWorkspace(
      bundle,
      activeBundle.workspace.id,
      activeBundle.workspace.name
    );
    await crmRepository.saveWorkspaceBundle(cloned);
    await get().refreshActiveWorkspace();
  },

  resetDemoData: async () => {
    const { activeBundle, session } = get();
    if (!activeBundle) return;
    const ws = activeBundle.workspace;
    const fresh = createTemplateWorkspaceBundle({
      industry: ws.industry,
      customIndustryLabel: ws.customIndustryLabel,
      goals: (Object.keys(ws.enabledModules) as CrmModuleId[]).filter(
        (k) => ws.enabledModules[k]
      ),
      teamSize: ws.teamSize,
      ownerName: session?.name,
      ownerEmail: session?.email,
    });
    const scoped = cloneBundleIntoWorkspace(fresh, ws.id, ws.name);
    await crmRepository.saveWorkspaceBundle(scoped);
    await get().refreshActiveWorkspace();
  },

  // --- Phase 5A: Quotes, Automations & Team Members ---
  updateQuoteLineItems: async (recordId, lineItems) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    const rec = activeBundle.records.find((r) => r.id === recordId);
    if (!rec) return;
    const { grandTotal } = summarizeQuoteLineItems(lineItems);
    await crmRepository.updateRecord(activeBundle.workspace.id, recordId, {
      lineItems,
      data: {
        ...rec.data,
        total_amount: grandTotal,
      },
    });
    await get().refreshActiveWorkspace();
  },

  upsertAutomation: async (rule) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.upsertAutomation(activeBundle.workspace.id, rule);
    await get().refreshActiveWorkspace();
  },

  deleteAutomation: async (ruleId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteAutomation(activeBundle.workspace.id, ruleId);
    await get().refreshActiveWorkspace();
  },

  upsertTeamMember: async (member) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.upsertTeamMember(activeBundle.workspace.id, member);
    await get().refreshActiveWorkspace();
  },

  deleteTeamMember: async (memberId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteTeamMember(activeBundle.workspace.id, memberId);
    await get().refreshActiveWorkspace();
  },

  // --- Phase 5B: Analytical & Strategic CRM ---
  upsertWidget: async (widget) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.upsertWidget(activeBundle.workspace.id, widget);
    await get().refreshActiveWorkspace();
  },

  deleteWidget: async (widgetId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteWidget(activeBundle.workspace.id, widgetId);
    await get().refreshActiveWorkspace();
  },

  reorderWidgets: async (orderedIds) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.reorderWidgets(activeBundle.workspace.id, orderedIds);
    await get().refreshActiveWorkspace();
  },

  upsertGoal: async (goal) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.upsertGoal(activeBundle.workspace.id, goal);
    await get().refreshActiveWorkspace();
  },

  deleteGoal: async (goalId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteGoal(activeBundle.workspace.id, goalId);
    await get().refreshActiveWorkspace();
  },

  upsertSegment: async (segment) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.upsertSegment(activeBundle.workspace.id, segment);
    await get().refreshActiveWorkspace();
  },

  deleteSegment: async (segmentId) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.deleteSegment(activeBundle.workspace.id, segmentId);
    await get().refreshActiveWorkspace();
  },

  updateLtvRule: async (rule) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.updateLtvRule(activeBundle.workspace.id, rule);
    await get().refreshActiveWorkspace();
  },

  updateHealthScoreRule: async (rule) => {
    const { activeBundle } = get();
    if (!activeBundle) return;
    await crmRepository.updateHealthScoreRule(activeBundle.workspace.id, rule);
    await get().refreshActiveWorkspace();
  },
}));
