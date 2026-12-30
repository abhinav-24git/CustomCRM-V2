import type {
  ActivityItem,
  AutomationRule,
  CrmGoal,
  CrmModuleId,
  CrmRecord,
  DashboardWidget,
  DependencyReport,
  HealthScoreRuleConfig,
  LeadConversionConfig,
  LtvRuleConfig,
  ObjectDefinition,
  PipelineStage,
  SavedView,
  SegmentDefinition,
  TaskItem,
  TeamMember,
  UserSession,
  Workspace,
  WorkspaceBundle,
} from '@/types/crm';

export interface ICrmRepository {
  // Session & Workspace
  getSession(): Promise<UserSession | null>;
  saveSession(session: UserSession | null): Promise<void>;
  listWorkspaces(): Promise<Workspace[]>;
  getWorkspaceBundle(workspaceId: string): Promise<WorkspaceBundle | null>;
  saveWorkspaceBundle(bundle: WorkspaceBundle): Promise<void>;
  updateWorkspace(workspaceId: string, patch: Partial<Workspace>): Promise<Workspace>;
  toggleModule(workspaceId: string, moduleId: CrmModuleId, enabled: boolean): Promise<Workspace>;
  deleteWorkspace(workspaceId: string): Promise<void>;

  // Team Members
  listTeamMembers(workspaceId: string): Promise<TeamMember[]>;
  upsertTeamMember(workspaceId: string, member: TeamMember): Promise<TeamMember>;
  deleteTeamMember(workspaceId: string, memberId: string): Promise<void>;

  // Objects, Fields, Stages (with dependency inspection & safe cleanup)
  listObjects(workspaceId: string): Promise<ObjectDefinition[]>;
  upsertObject(workspaceId: string, obj: ObjectDefinition): Promise<ObjectDefinition>;
  getObjectDependencies(workspaceId: string, objectId: string): Promise<DependencyReport>;
  deleteObject(workspaceId: string, objectId: string): Promise<void>;

  getFieldDependencies(workspaceId: string, objectId: string, fieldKey: string): Promise<DependencyReport>;
  deleteField(workspaceId: string, objectId: string, fieldKey: string): Promise<void>;

  getStageDependencies(workspaceId: string, objectId: string, stageId: string): Promise<DependencyReport>;
  deleteStage(workspaceId: string, objectId: string, stageId: string, fallbackStageId?: string): Promise<void>;
  updateStages(workspaceId: string, objectId: string, stages: PipelineStage[]): Promise<ObjectDefinition>;

  // Records
  listRecords(workspaceId: string, objectId?: string): Promise<CrmRecord[]>;
  createRecord(workspaceId: string, record: CrmRecord): Promise<CrmRecord>;
  updateRecord(workspaceId: string, recordId: string, patch: Partial<CrmRecord>): Promise<CrmRecord>;
  deleteRecord(workspaceId: string, recordId: string): Promise<void>;

  // Views & Dashboard Widgets
  listViews(workspaceId: string, objectId?: string): Promise<SavedView[]>;
  upsertView(workspaceId: string, view: SavedView): Promise<SavedView>;
  deleteView(workspaceId: string, viewId: string): Promise<void>;

  listWidgets(workspaceId: string): Promise<DashboardWidget[]>;
  upsertWidget(workspaceId: string, widget: DashboardWidget): Promise<DashboardWidget>;
  deleteWidget(workspaceId: string, widgetId: string): Promise<void>;
  reorderWidgets(workspaceId: string, orderedIds: string[]): Promise<DashboardWidget[]>;

  // Activities, Tasks, Automations, Goals, Segments, Rules
  listActivities(workspaceId: string, recordId?: string): Promise<ActivityItem[]>;
  addActivity(workspaceId: string, activity: ActivityItem): Promise<ActivityItem>;

  listTasks(workspaceId: string): Promise<TaskItem[]>;
  upsertTask(workspaceId: string, task: TaskItem): Promise<TaskItem>;
  deleteTask(workspaceId: string, taskId: string): Promise<void>;

  listAutomations(workspaceId: string): Promise<AutomationRule[]>;
  upsertAutomation(workspaceId: string, rule: AutomationRule): Promise<AutomationRule>;
  deleteAutomation(workspaceId: string, ruleId: string): Promise<void>;

  listGoals(workspaceId: string): Promise<CrmGoal[]>;
  upsertGoal(workspaceId: string, goal: CrmGoal): Promise<CrmGoal>;
  deleteGoal(workspaceId: string, goalId: string): Promise<void>;

  listSegments(workspaceId: string): Promise<SegmentDefinition[]>;
  upsertSegment(workspaceId: string, segment: SegmentDefinition): Promise<SegmentDefinition>;
  deleteSegment(workspaceId: string, segmentId: string): Promise<void>;

  updateLtvRule(workspaceId: string, rule: LtvRuleConfig): Promise<LtvRuleConfig>;
  updateHealthScoreRule(workspaceId: string, rule: HealthScoreRuleConfig): Promise<HealthScoreRuleConfig>;
  updateLeadConversionConfig(workspaceId: string, config: LeadConversionConfig): Promise<LeadConversionConfig>;

  // Export / Import
  exportWorkspaceConfigJson(workspaceId: string): Promise<string>;
  importWorkspaceConfigJson(jsonText: string): Promise<WorkspaceBundle>;
}
