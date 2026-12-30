import {
  CURRENT_SCHEMA_VERSION,
  type ActivityItem,
  type AutomationRule,
  type CrmGoal,
  type CrmModuleId,
  type CrmRecord,
  type DashboardWidget,
  type DependencyReport,
  type HealthScoreRuleConfig,
  type LeadConversionConfig,
  type LtvRuleConfig,
  type ObjectDefinition,
  type PipelineStage,
  type SavedView,
  type SegmentDefinition,
  type TaskItem,
  type TeamMember,
  type UserSession,
  type Workspace,
  type WorkspaceBundle,
} from '@/types/crm';
import {
  migrateDatabase,
  migrateWorkspaceBundle,
  type PersistedDatabase,
} from '@/lib/migrations';
import type { ICrmRepository } from './ICrmRepository';

const STORAGE_KEY = 'customed_crm_db_v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

export type StorageErrorCode = 'QUOTA_EXCEEDED' | 'CORRUPTED_DATA' | 'WRITE_FAILED';

export class StorageError extends Error {
  code: StorageErrorCode;
  rawData?: string;

  constructor(code: StorageErrorCode, message: string, rawData?: string) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    this.rawData = rawData;
  }
}

export class LocalStorageRepository implements ICrmRepository {
  private storage: StorageLike;
  private storageKey: string;
  private lastCorruptedRaw: string | null = null;
  private lastStorageError: StorageError | null = null;

  constructor(storage?: StorageLike, storageKey = STORAGE_KEY) {
    if (storage) {
      this.storage = storage;
    } else if (typeof window !== 'undefined' && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = new MemoryStorage();
    }
    this.storageKey = storageKey;
  }

  getLastError(): StorageError | null {
    return this.lastStorageError;
  }

  clearLastError(): void {
    this.lastStorageError = null;
  }

  getCorruptedRawBackup(): string | null {
    return this.lastCorruptedRaw;
  }

  getUsageBytes(): number {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) return 0;
    return raw.length * 2; // Approximate UTF-16 byte size used by browser localStorage
  }

  private readDb(): PersistedDatabase {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) {
      return {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        session: null,
        workspaces: {},
      };
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Stored data is not an object.');
      }
      this.lastCorruptedRaw = null;
      return migrateDatabase(parsed);
    } catch {
      this.lastCorruptedRaw = raw;
      const err = new StorageError(
        'CORRUPTED_DATA',
        'Saved workspace data appears corrupted and could not be read. Export the raw backup before resetting to avoid data loss.',
        raw
      );
      this.lastStorageError = err;
      return {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        session: null,
        workspaces: {},
      };
    }
  }

  private writeDb(db: PersistedDatabase): void {
    if (this.lastCorruptedRaw) {
      const err = new StorageError(
        'CORRUPTED_DATA',
        'Write blocked to avoid overwriting corrupted saved data. Please export or reset your storage first.',
        this.lastCorruptedRaw
      );
      this.lastStorageError = err;
      throw err;
    }

    db.schemaVersion = CURRENT_SCHEMA_VERSION;
    const serialized = JSON.stringify(db);
    try {
      this.storage.setItem(this.storageKey, serialized);
      this.lastStorageError = null;
    } catch (err) {
      const isQuota =
        err instanceof Error &&
        (err.name === 'QuotaExceededError' ||
          err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          /quota|full|exceeded/i.test(err.message));

      const storageErr = new StorageError(
        isQuota ? 'QUOTA_EXCEEDED' : 'WRITE_FAILED',
        isQuota
          ? 'Browser storage is full. Export a workspace backup and remove old workspaces or records before making more changes.'
          : `Could not save changes to browser storage: ${err instanceof Error ? err.message : 'unknown error'}`
      );
      this.lastStorageError = storageErr;
      throw storageErr;
    }
  }

  private requireBundle(db: PersistedDatabase, workspaceId: string): WorkspaceBundle {
    const bundle = db.workspaces[workspaceId];
    if (!bundle) {
      throw new Error(`Workspace not found: ${workspaceId}`);
    }
    return bundle;
  }

  async getSession(): Promise<UserSession | null> {
    return this.readDb().session;
  }

  async saveSession(session: UserSession | null): Promise<void> {
    const db = this.readDb();
    db.session = session;
    this.writeDb(db);
  }

  async listWorkspaces(): Promise<Workspace[]> {
    const db = this.readDb();
    return Object.values(db.workspaces).map((b) => b.workspace);
  }

  async getWorkspaceBundle(workspaceId: string): Promise<WorkspaceBundle | null> {
    const db = this.readDb();
    return db.workspaces[workspaceId] ?? null;
  }

  async saveWorkspaceBundle(bundle: WorkspaceBundle): Promise<void> {
    const db = this.readDb();
    const migrated = migrateWorkspaceBundle(bundle);
    db.workspaces[migrated.workspace.id] = migrated;
    this.writeDb(db);
  }

  async updateWorkspace(workspaceId: string, patch: Partial<Workspace>): Promise<Workspace> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.workspace = {
      ...bundle.workspace,
      ...patch,
      id: workspaceId,
      updatedAt: new Date().toISOString(),
    };
    this.writeDb(db);
    return bundle.workspace;
  }

  async toggleModule(
    workspaceId: string,
    moduleId: CrmModuleId,
    enabled: boolean
  ): Promise<Workspace> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.workspace = {
      ...bundle.workspace,
      enabledModules: {
        ...bundle.workspace.enabledModules,
        [moduleId]: enabled,
      },
      updatedAt: new Date().toISOString(),
    };
    this.writeDb(db);
    return bundle.workspace;
  }

  async deleteWorkspace(workspaceId: string): Promise<void> {
    const db = this.readDb();
    delete db.workspaces[workspaceId];
    if (db.session?.activeWorkspaceId === workspaceId) {
      const remainingIds = Object.keys(db.workspaces);
      db.session.activeWorkspaceId = remainingIds[0] ?? null;
    }
    this.writeDb(db);
  }

  // --- Team Members ---
  async listTeamMembers(workspaceId: string): Promise<TeamMember[]> {
    const db = this.readDb();
    return this.requireBundle(db, workspaceId).teamMembers;
  }

  async upsertTeamMember(workspaceId: string, member: TeamMember): Promise<TeamMember> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: TeamMember = { ...member, workspaceId };
    const idx = bundle.teamMembers.findIndex((m) => m.id === scoped.id);
    if (idx >= 0) {
      bundle.teamMembers[idx] = scoped;
    } else {
      bundle.teamMembers.push(scoped);
    }
    this.writeDb(db);
    return scoped;
  }

  async deleteTeamMember(workspaceId: string, memberId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.teamMembers = bundle.teamMembers.filter((m) => m.id !== memberId);
    bundle.records = bundle.records.map((r) =>
      r.assigneeId === memberId ? { ...r, assigneeId: undefined } : r
    );
    bundle.tasks = bundle.tasks.map((t) =>
      t.assigneeId === memberId ? { ...t, assigneeId: undefined } : t
    );
    this.writeDb(db);
  }

  // --- Objects, Fields, Stages ---
  async listObjects(workspaceId: string): Promise<ObjectDefinition[]> {
    const db = this.readDb();
    return [...this.requireBundle(db, workspaceId).objects].sort(
      (a, b) => a.navOrder - b.navOrder
    );
  }

  async upsertObject(workspaceId: string, obj: ObjectDefinition): Promise<ObjectDefinition> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: ObjectDefinition = { ...obj, workspaceId };
    const idx = bundle.objects.findIndex((o) => o.id === scoped.id);
    if (idx >= 0) {
      bundle.objects[idx] = scoped;
    } else {
      bundle.objects.push(scoped);
    }
    this.writeDb(db);
    return scoped;
  }

  async getObjectDependencies(
    workspaceId: string,
    objectId: string
  ): Promise<DependencyReport> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const recordCount = bundle.records.filter((r) => r.objectId === objectId).length;
    const viewCount = bundle.views.filter((v) => v.objectId === objectId).length;
    const widgetCount = bundle.widgets.filter((w) => w.objectId === objectId).length;
    const automationCount = bundle.automations.filter(
      (a) => a.trigger.objectId === objectId
    ).length;
    const relationCount = bundle.objects.reduce(
      (acc, o) =>
        acc +
        (o.id === objectId
          ? 0
          : o.fields.filter((f) => f.type === 'relation' && f.relationObjectId === objectId)
              .length),
      0
    );
    const segmentCount = bundle.segments.filter((s) => s.objectId === objectId).length;

    const warnings: string[] = [];
    if (recordCount > 0) warnings.push(`${recordCount} record(s) will be permanently deleted.`);
    if (relationCount > 0) warnings.push(`${relationCount} relation field(s) on other objects will be removed.`);
    if (widgetCount > 0) warnings.push(`${widgetCount} dashboard widget(s) will be removed.`);
    if (automationCount > 0) warnings.push(`${automationCount} automation rule(s) will be removed.`);
    if (segmentCount > 0) warnings.push(`${segmentCount} segment(s) will be removed.`);

    return {
      recordCount,
      viewCount,
      widgetCount,
      automationCount,
      relationCount,
      segmentCount,
      warnings,
    };
  }

  async deleteObject(workspaceId: string, objectId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.objects = bundle.objects
      .filter((o) => o.id !== objectId)
      .map((o) => ({
        ...o,
        fields: o.fields.filter(
          (f) => !(f.type === 'relation' && f.relationObjectId === objectId)
        ),
      }));
    bundle.records = bundle.records.filter((r) => r.objectId !== objectId);
    bundle.views = bundle.views.filter((v) => v.objectId !== objectId);
    bundle.widgets = bundle.widgets.filter((w) => w.objectId !== objectId);
    bundle.automations = bundle.automations.filter((a) => a.trigger.objectId !== objectId);
    bundle.goals = bundle.goals.filter((g) => g.objectId !== objectId);
    bundle.segments = bundle.segments.filter((s) => s.objectId !== objectId);
    bundle.activities = bundle.activities.filter((a) => a.objectId !== objectId);
    bundle.tasks = bundle.tasks.map((t) =>
      t.linkedObjectId === objectId
        ? { ...t, linkedObjectId: undefined, linkedRecordId: undefined }
        : t
    );
    this.writeDb(db);
  }

  async getFieldDependencies(
    workspaceId: string,
    objectId: string,
    fieldKey: string
  ): Promise<DependencyReport> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const recordCount = bundle.records.filter(
      (r) =>
        r.objectId === objectId &&
        r.data[fieldKey] !== undefined &&
        r.data[fieldKey] !== null &&
        r.data[fieldKey] !== ''
    ).length;

    const viewCount = bundle.views.filter(
      (v) =>
        v.objectId === objectId &&
        (v.filters.some((f) => f.fieldKey === fieldKey) ||
          v.sortBy?.fieldKey === fieldKey ||
          v.groupByFieldKey === fieldKey)
    ).length;

    const widgetCount = bundle.widgets.filter(
      (w) =>
        w.objectId === objectId &&
        (w.metricFieldKey === fieldKey || w.groupByFieldKey === fieldKey)
    ).length;

    const automationCount = bundle.automations.filter(
      (a) => a.trigger.objectId === objectId && a.action.fieldKey === fieldKey
    ).length;

    const segmentCount = bundle.segments.filter(
      (s) => s.objectId === objectId && s.filters.some((f) => f.fieldKey === fieldKey)
    ).length;

    const warnings: string[] = [];
    if (recordCount > 0) warnings.push(`${recordCount} record(s) have values in this field.`);
    if (viewCount > 0) warnings.push(`${viewCount} saved view(s) filter, sort, or group by this field.`);
    if (widgetCount > 0) warnings.push(`${widgetCount} dashboard widget(s) use this field.`);
    if (segmentCount > 0) warnings.push(`${segmentCount} segment(s) filter by this field.`);

    return {
      recordCount,
      viewCount,
      widgetCount,
      automationCount,
      relationCount: 0,
      segmentCount,
      warnings,
    };
  }

  async deleteField(workspaceId: string, objectId: string, fieldKey: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);

    bundle.objects = bundle.objects.map((o) => {
      if (o.id !== objectId) return o;
      return {
        ...o,
        fields: o.fields.filter((f) => f.key !== fieldKey),
        pipelineFieldKey: o.pipelineFieldKey === fieldKey ? undefined : o.pipelineFieldKey,
        hasPipeline: o.pipelineFieldKey === fieldKey ? false : o.hasPipeline,
        dateFieldKey: o.dateFieldKey === fieldKey ? undefined : o.dateFieldKey,
      };
    });

    bundle.views = bundle.views.map((v) => {
      if (v.objectId !== objectId) return v;
      return {
        ...v,
        filters: v.filters.filter((f) => f.fieldKey !== fieldKey),
        sortBy: v.sortBy?.fieldKey === fieldKey ? undefined : v.sortBy,
        groupByFieldKey: v.groupByFieldKey === fieldKey ? undefined : v.groupByFieldKey,
        visibleFieldKeys: v.visibleFieldKeys?.filter((k) => k !== fieldKey),
      };
    });

    bundle.widgets = bundle.widgets.filter(
      (w) =>
        !(
          w.objectId === objectId &&
          (w.metricFieldKey === fieldKey || w.groupByFieldKey === fieldKey)
        )
    );

    bundle.segments = bundle.segments.map((s) =>
      s.objectId === objectId
        ? { ...s, filters: s.filters.filter((f) => f.fieldKey !== fieldKey) }
        : s
    );

    bundle.automations = bundle.automations.filter(
      (a) => !(a.trigger.objectId === objectId && a.action.fieldKey === fieldKey)
    );

    if (bundle.leadConversionConfig) {
      bundle.leadConversionConfig = {
        ...bundle.leadConversionConfig,
        contactFieldMappings: bundle.leadConversionConfig.contactFieldMappings.filter(
          (m) => m.sourceFieldKey !== fieldKey && m.targetFieldKey !== fieldKey
        ),
        dealFieldMappings: bundle.leadConversionConfig.dealFieldMappings.filter(
          (m) => m.sourceFieldKey !== fieldKey && m.targetFieldKey !== fieldKey
        ),
      };
    }

    this.writeDb(db);
  }

  async getStageDependencies(
    workspaceId: string,
    objectId: string,
    stageId: string
  ): Promise<DependencyReport> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const obj = bundle.objects.find((o) => o.id === objectId);
    const pipelineKey = obj?.pipelineFieldKey;

    const recordCount = pipelineKey
      ? bundle.records.filter(
          (r) => r.objectId === objectId && r.data[pipelineKey] === stageId
        ).length
      : 0;

    const automationCount = bundle.automations.filter(
      (a) => a.trigger.objectId === objectId && a.trigger.stageId === stageId
    ).length;

    const warnings: string[] = [];
    if (recordCount > 0) {
      warnings.push(`${recordCount} record(s) are in this stage and will be moved to the fallback stage.`);
    }
    if (automationCount > 0) {
      warnings.push(`${automationCount} automation rule(s) trigger on this stage.`);
    }

    return {
      recordCount,
      viewCount: 0,
      widgetCount: 0,
      automationCount,
      relationCount: 0,
      segmentCount: 0,
      warnings,
    };
  }

  async deleteStage(
    workspaceId: string,
    objectId: string,
    stageId: string,
    fallbackStageId?: string
  ): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const obj = bundle.objects.find((o) => o.id === objectId);
    if (!obj) return;

    const remainingStages = (obj.stages ?? []).filter((s) => s.id !== stageId);
    const targetStageId = fallbackStageId ?? remainingStages[0]?.id ?? '';
    const pipelineKey = obj.pipelineFieldKey;

    obj.stages = remainingStages.map((s, idx) => ({ ...s, order: idx }));

    if (pipelineKey) {
      bundle.records = bundle.records.map((r) => {
        if (r.objectId === objectId && r.data[pipelineKey] === stageId) {
          return {
            ...r,
            data: { ...r.data, [pipelineKey]: targetStageId },
            updatedAt: new Date().toISOString(),
          };
        }
        return r;
      });
    }

    bundle.automations = bundle.automations.filter(
      (a) => !(a.trigger.objectId === objectId && a.trigger.stageId === stageId)
    );

    this.writeDb(db);
  }

  async updateStages(
    workspaceId: string,
    objectId: string,
    stages: PipelineStage[]
  ): Promise<ObjectDefinition> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const obj = bundle.objects.find((o) => o.id === objectId);
    if (!obj) throw new Error(`Object not found: ${objectId}`);
    obj.stages = stages.map((s, idx) => ({ ...s, order: idx }));
    this.writeDb(db);
    return obj;
  }

  // --- Records ---
  async listRecords(workspaceId: string, objectId?: string): Promise<CrmRecord[]> {
    const db = this.readDb();
    const records = this.requireBundle(db, workspaceId).records;
    return objectId ? records.filter((r) => r.objectId === objectId) : records;
  }

  async createRecord(workspaceId: string, record: CrmRecord): Promise<CrmRecord> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: CrmRecord = { ...record, workspaceId };
    bundle.records.push(scoped);
    this.writeDb(db);
    return scoped;
  }

  async updateRecord(
    workspaceId: string,
    recordId: string,
    patch: Partial<CrmRecord>
  ): Promise<CrmRecord> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const idx = bundle.records.findIndex((r) => r.id === recordId);
    if (idx < 0) throw new Error(`Record not found: ${recordId}`);
    bundle.records[idx] = {
      ...bundle.records[idx],
      ...patch,
      id: recordId,
      workspaceId,
      updatedAt: new Date().toISOString(),
    };
    this.writeDb(db);
    return bundle.records[idx];
  }

  async deleteRecord(workspaceId: string, recordId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.records = bundle.records.filter((r) => r.id !== recordId);
    bundle.activities = bundle.activities.filter((a) => a.recordId !== recordId);
    bundle.tasks = bundle.tasks.map((t) =>
      t.linkedRecordId === recordId
        ? { ...t, linkedRecordId: undefined, linkedObjectId: undefined }
        : t
    );
    this.writeDb(db);
  }

  // --- Views & Widgets ---
  async listViews(workspaceId: string, objectId?: string): Promise<SavedView[]> {
    const db = this.readDb();
    const views = this.requireBundle(db, workspaceId).views;
    return objectId ? views.filter((v) => v.objectId === objectId) : views;
  }

  async upsertView(workspaceId: string, view: SavedView): Promise<SavedView> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: SavedView = { ...view, workspaceId };
    const idx = bundle.views.findIndex((v) => v.id === scoped.id);
    if (idx >= 0) bundle.views[idx] = scoped;
    else bundle.views.push(scoped);
    this.writeDb(db);
    return scoped;
  }

  async deleteView(workspaceId: string, viewId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.views = bundle.views.filter((v) => v.id !== viewId);
    this.writeDb(db);
  }

  async listWidgets(workspaceId: string): Promise<DashboardWidget[]> {
    const db = this.readDb();
    return [...this.requireBundle(db, workspaceId).widgets].sort(
      (a, b) => a.order - b.order
    );
  }

  async upsertWidget(workspaceId: string, widget: DashboardWidget): Promise<DashboardWidget> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: DashboardWidget = { ...widget, workspaceId };
    const idx = bundle.widgets.findIndex((w) => w.id === scoped.id);
    if (idx >= 0) bundle.widgets[idx] = scoped;
    else bundle.widgets.push(scoped);
    this.writeDb(db);
    return scoped;
  }

  async deleteWidget(workspaceId: string, widgetId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.widgets = bundle.widgets.filter((w) => w.id !== widgetId);
    this.writeDb(db);
  }

  async reorderWidgets(
    workspaceId: string,
    orderedIds: string[]
  ): Promise<DashboardWidget[]> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    bundle.widgets = bundle.widgets
      .map((w) => ({
        ...w,
        order: orderMap.get(w.id) ?? w.order + orderedIds.length,
      }))
      .sort((a, b) => a.order - b.order);
    this.writeDb(db);
    return bundle.widgets;
  }

  // --- Activities, Tasks, Automations, Goals, Segments, Rules ---
  async listActivities(workspaceId: string, recordId?: string): Promise<ActivityItem[]> {
    const db = this.readDb();
    const acts = this.requireBundle(db, workspaceId).activities;
    const filtered = recordId ? acts.filter((a) => a.recordId === recordId) : acts;
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async addActivity(workspaceId: string, activity: ActivityItem): Promise<ActivityItem> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: ActivityItem = { ...activity, workspaceId };
    bundle.activities.unshift(scoped);
    this.writeDb(db);
    return scoped;
  }

  async listTasks(workspaceId: string): Promise<TaskItem[]> {
    const db = this.readDb();
    return this.requireBundle(db, workspaceId).tasks;
  }

  async upsertTask(workspaceId: string, task: TaskItem): Promise<TaskItem> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: TaskItem = { ...task, workspaceId };
    const idx = bundle.tasks.findIndex((t) => t.id === scoped.id);
    if (idx >= 0) bundle.tasks[idx] = scoped;
    else bundle.tasks.push(scoped);
    this.writeDb(db);
    return scoped;
  }

  async deleteTask(workspaceId: string, taskId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.tasks = bundle.tasks.filter((t) => t.id !== taskId);
    this.writeDb(db);
  }

  async listAutomations(workspaceId: string): Promise<AutomationRule[]> {
    const db = this.readDb();
    return this.requireBundle(db, workspaceId).automations;
  }

  async upsertAutomation(
    workspaceId: string,
    rule: AutomationRule
  ): Promise<AutomationRule> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: AutomationRule = { ...rule, workspaceId };
    const idx = bundle.automations.findIndex((a) => a.id === scoped.id);
    if (idx >= 0) bundle.automations[idx] = scoped;
    else bundle.automations.push(scoped);
    this.writeDb(db);
    return scoped;
  }

  async deleteAutomation(workspaceId: string, ruleId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.automations = bundle.automations.filter((a) => a.id !== ruleId);
    this.writeDb(db);
  }

  async listGoals(workspaceId: string): Promise<CrmGoal[]> {
    const db = this.readDb();
    return this.requireBundle(db, workspaceId).goals;
  }

  async upsertGoal(workspaceId: string, goal: CrmGoal): Promise<CrmGoal> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: CrmGoal = { ...goal, workspaceId };
    const idx = bundle.goals.findIndex((g) => g.id === scoped.id);
    if (idx >= 0) bundle.goals[idx] = scoped;
    else bundle.goals.push(scoped);
    this.writeDb(db);
    return scoped;
  }

  async deleteGoal(workspaceId: string, goalId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.goals = bundle.goals.filter((g) => g.id !== goalId);
    this.writeDb(db);
  }

  async listSegments(workspaceId: string): Promise<SegmentDefinition[]> {
    const db = this.readDb();
    return this.requireBundle(db, workspaceId).segments;
  }

  async upsertSegment(
    workspaceId: string,
    segment: SegmentDefinition
  ): Promise<SegmentDefinition> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    const scoped: SegmentDefinition = { ...segment, workspaceId };
    const idx = bundle.segments.findIndex((s) => s.id === scoped.id);
    if (idx >= 0) bundle.segments[idx] = scoped;
    else bundle.segments.push(scoped);
    this.writeDb(db);
    return scoped;
  }

  async deleteSegment(workspaceId: string, segmentId: string): Promise<void> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.segments = bundle.segments.filter((s) => s.id !== segmentId);
    this.writeDb(db);
  }

  async updateLtvRule(workspaceId: string, rule: LtvRuleConfig): Promise<LtvRuleConfig> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.ltvRule = { ...rule, workspaceId };
    this.writeDb(db);
    return bundle.ltvRule;
  }

  async updateHealthScoreRule(
    workspaceId: string,
    rule: HealthScoreRuleConfig
  ): Promise<HealthScoreRuleConfig> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.healthScoreRule = { ...rule, workspaceId };
    this.writeDb(db);
    return bundle.healthScoreRule;
  }

  async updateLeadConversionConfig(
    workspaceId: string,
    config: LeadConversionConfig
  ): Promise<LeadConversionConfig> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    bundle.leadConversionConfig = { ...config, workspaceId };
    this.writeDb(db);
    return bundle.leadConversionConfig;
  }

  // --- Export / Import ---
  async exportWorkspaceConfigJson(workspaceId: string): Promise<string> {
    const db = this.readDb();
    const bundle = this.requireBundle(db, workspaceId);
    return JSON.stringify(
      {
        ...bundle,
        schemaVersion: CURRENT_SCHEMA_VERSION,
      },
      null,
      2
    );
  }

  async importWorkspaceConfigJson(jsonText: string): Promise<WorkspaceBundle> {
    const parsed = JSON.parse(jsonText);
    const migrated = migrateWorkspaceBundle(parsed);
    await this.saveWorkspaceBundle(migrated);
    return migrated;
  }
}

export const crmRepository = new LocalStorageRepository();
