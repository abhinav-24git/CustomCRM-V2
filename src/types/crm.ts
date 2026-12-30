export const CURRENT_SCHEMA_VERSION = 1;

export type CrmModuleId = 'operational' | 'analytical' | 'collaborative' | 'strategic';
export type TeamSize = 'just_me' | '2_10' | '11_50' | '50_plus';
export type IndustryType =
  | 'real_estate'
  | 'education'
  | 'clinic'
  | 'retail'
  | 'manufacturing'
  | 'services'
  | 'other';

export type UserRole = 'admin' | 'manager' | 'member';

export interface UserSession {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  activeWorkspaceId: string | null;
}

export interface TeamMember {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  role: UserRole;
  title?: string;
  avatarColor: string;
  active: boolean;
  createdAt: string;
}

export interface Workspace {
  id: string;
  schemaVersion: number;
  name: string;
  logoText?: string;
  accentColor: string;
  themeMode: 'light' | 'dark';
  industry: IndustryType;
  customIndustryLabel?: string;
  teamSize: TeamSize;
  enabledModules: Record<CrmModuleId, boolean>;
  createdAt: string;
  updatedAt: string;
}

export type FieldType =
  | 'text'
  | 'number'
  | 'currency'
  | 'date'
  | 'select'
  | 'multi_select'
  | 'phone'
  | 'email'
  | 'checkbox'
  | 'relation';

export interface SelectOption {
  id: string;
  label: string;
  color: string;
}

export interface FieldDefinition {
  id: string;
  /** Stable machine key; never changes when label is renamed */
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hidden?: boolean;
  showInTable?: boolean;
  showInDetail?: boolean;
  showInCreateForm?: boolean;
  order: number;
  options?: SelectOption[];
  relationObjectId?: string;
  isSystem?: boolean;
}

export interface PipelineStage {
  id: string;
  label: string;
  color: string;
  order: number;
  isWon?: boolean;
  isLost?: boolean;
}

export interface ObjectDefinition {
  id: string;
  workspaceId: string;
  slug: string;
  singularName: string;
  pluralName: string;
  icon: string;
  isSystem: boolean;
  hidden: boolean;
  navOrder: number;
  primaryFieldKey: string;
  fields: FieldDefinition[];
  hasPipeline: boolean;
  pipelineFieldKey?: string;
  stages?: PipelineStage[];
  dateFieldKey?: string;
}

export type ViewType = 'table' | 'kanban' | 'calendar';

export type FilterOperator =
  | 'contains'
  | 'equals'
  | 'not_equals'
  | 'gt'
  | 'lt'
  | 'is_empty'
  | 'is_not_empty';

export interface ViewFilter {
  fieldKey: string;
  operator: FilterOperator;
  value: string | number | boolean | string[];
}

export interface SavedView {
  id: string;
  workspaceId: string;
  objectId: string;
  name: string;
  type: ViewType;
  filters: ViewFilter[];
  sortBy?: { fieldKey: string; direction: 'asc' | 'desc' };
  groupByFieldKey?: string;
  visibleFieldKeys?: string[];
  isDefault?: boolean;
}

export interface DashboardWidget {
  id: string;
  workspaceId: string;
  title: string;
  type: 'kpi' | 'bar' | 'funnel' | 'pie' | 'line' | 'goal' | 'segment_list';
  objectId: string;
  metric: 'count' | 'sum' | 'avg';
  metricFieldKey?: string;
  groupByFieldKey?: string;
  order: number;
  width: 'half' | 'full';
  moduleRequired?: CrmModuleId;
}

export interface QuoteLineItem {
  id: string;
  productRecordId?: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
  total: number;
}

export interface StageHistoryEntry {
  stageId: string;
  enteredAt: string; // ISO timestamp
}

export interface CrmRecord {
  id: string;
  workspaceId: string;
  objectId: string;
  data: Record<string, unknown>;
  lineItems?: QuoteLineItem[];
  stageHistory?: StageHistoryEntry[];
  assigneeId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  id: string;
  workspaceId: string;
  recordId: string;
  objectId: string;
  type: 'call' | 'email' | 'meeting' | 'note' | 'system' | 'attachment';
  title: string;
  body?: string;
  mentions?: string[]; // TeamMember IDs
  attachmentMeta?: { name: string; sizeLabel: string; mime: string };
  createdBy: string; // TeamMember ID or User ID
  createdAt: string;
}

export interface TaskItem {
  id: string;
  workspaceId: string;
  title: string;
  dueDate: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  linkedRecordId?: string;
  linkedObjectId?: string;
  assigneeId?: string;
  reminderAt?: string;
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  workspaceId: string;
  name: string;
  enabled: boolean;
  trigger: {
    type: 'record_created' | 'stage_changed';
    objectId: string;
    stageId?: string;
  };
  action: {
    type: 'create_task' | 'update_field';
    taskTitle?: string;
    fieldKey?: string;
    value?: string;
  };
}

export interface CrmGoal {
  id: string;
  workspaceId: string;
  title: string;
  objectId: string;
  metric: 'count' | 'sum';
  metricFieldKey?: string;
  targetValue: number;
  dueDate: string;
}

export interface SegmentDefinition {
  id: string;
  workspaceId: string;
  name: string;
  objectId: string;
  filters: ViewFilter[];
  color: string;
  description?: string;
}

export interface LtvRuleConfig {
  id: string;
  workspaceId: string;
  /** Target customer object (e.g. Contacts or Companies) */
  targetObjectId: string;
  /** Calculation mode: sum related records (e.g. Deals/Orders) or read a direct field */
  mode: 'sum_related_records' | 'direct_field';
  sourceObjectId?: string;
  relationFieldKey?: string;
  amountFieldKey: string;
  /** Optional stage filter (e.g. only count won deals) */
  onlyWonStage?: boolean;
}

export interface HealthScoreRuleConfig {
  id: string;
  workspaceId: string;
  targetObjectId: string;
  baseScore: number; // e.g. 50
  recentActivityBonus: number; // e.g. +20 if activity in last N days
  recentActivityDays: number; // e.g. 14
  openTicketPenalty: number; // e.g. -10 per open ticket
  ticketObjectId?: string;
  ticketRelationFieldKey?: string;
  ticketClosedStageIds?: string[];
  highValueThreshold: number; // e.g. ₹1,00,000
  highValueBonus: number; // e.g. +20 if LTV >= threshold
}

export interface LeadConversionMapping {
  sourceFieldKey: string;
  targetFieldKey: string;
}

export interface LeadConversionConfig {
  id: string;
  workspaceId: string;
  sourceObjectId: string;
  targetContactObjectId: string;
  targetDealObjectId?: string;
  contactFieldMappings: LeadConversionMapping[];
  dealFieldMappings: LeadConversionMapping[];
  statusFieldKey?: string;
  convertedStatusValue?: string;
}

export interface WorkspaceBundle {
  schemaVersion: number;
  workspace: Workspace;
  teamMembers: TeamMember[];
  objects: ObjectDefinition[];
  views: SavedView[];
  widgets: DashboardWidget[];
  records: CrmRecord[];
  activities: ActivityItem[];
  tasks: TaskItem[];
  automations: AutomationRule[];
  goals: CrmGoal[];
  segments: SegmentDefinition[];
  ltvRule?: LtvRuleConfig;
  healthScoreRule?: HealthScoreRuleConfig;
  leadConversionConfig?: LeadConversionConfig;
}

export interface DependencyReport {
  recordCount: number;
  viewCount: number;
  widgetCount: number;
  automationCount: number;
  relationCount: number;
  segmentCount: number;
  warnings: string[];
}
