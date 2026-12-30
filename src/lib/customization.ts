import { slugifyKey, generateId } from '@/lib/formatters';
import type {
  CrmRecord,
  FieldDefinition,
  FieldType,
  ObjectDefinition,
  PipelineStage,
  WorkspaceBundle,
} from '@/types/crm';
import { migrateWorkspaceBundle } from '@/lib/migrations';

export const AVAILABLE_FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency (₹)' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Select (Single)' },
  { value: 'multi_select', label: 'Multi-select' },
  { value: 'phone', label: 'Phone' },
  { value: 'email', label: 'Email' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'relation', label: 'Relation (Link to object)' },
];

export const AVAILABLE_OBJECT_ICONS = [
  'Users',
  'UserPlus',
  'Building',
  'Building2',
  'Briefcase',
  'Package',
  'FileText',
  'LifeBuoy',
  'GraduationCap',
  'Layers',
] as const;

export const ACCENT_COLOR_PRESETS = [
  { label: 'Indigo', value: '#4F46E5' },
  { label: 'Teal', value: '#0F766E' },
  { label: 'Sky', value: '#0284C7' },
  { label: 'Violet', value: '#7C3AED' },
  { label: 'Amber', value: '#D97706' },
  { label: 'Rose', value: '#E11D48' },
  { label: 'Slate', value: '#334155' },
] as const;

/**
 * Generates a unique, stable snake_case field key inside an object.
 */
export function generateUniqueFieldKey(label: string, existingFields: FieldDefinition[]): string {
  const base = slugifyKey(label);
  const used = new Set(existingFields.map((f) => f.key));
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

export interface FieldTypeChangeReport {
  safe: boolean;
  convertibleCount: number;
  incompatibleCount: number;
  samples: string[];
  message: string;
}

/**
 * Checks whether changing a field's type would lose data on existing records.
 */
export function assessFieldTypeChange(
  field: FieldDefinition,
  targetType: FieldType,
  records: CrmRecord[]
): FieldTypeChangeReport {
  if (field.type === targetType) {
    return {
      safe: true,
      convertibleCount: 0,
      incompatibleCount: 0,
      samples: [],
      message: 'No type change.',
    };
  }

  let convertibleCount = 0;
  let incompatibleCount = 0;
  const samples: string[] = [];

  for (const rec of records) {
    const raw = rec.data[field.key];
    if (raw === undefined || raw === null || raw === '') continue;
    const str = String(raw);

    let ok = true;
    if (targetType === 'text') {
      ok = true;
    } else if (targetType === 'number' || targetType === 'currency') {
      const cleaned = str.replace(/[₹,\s]/g, '');
      ok = cleaned !== '' && !Number.isNaN(Number(cleaned));
    } else if (targetType === 'email') {
      ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str);
    } else if (targetType === 'date') {
      ok = !Number.isNaN(Date.parse(str));
    } else if (targetType === 'checkbox') {
      ok = ['true', 'false', '1', '0', 'yes', 'no', 'y', 'n'].includes(str.toLowerCase());
    } else if (targetType === 'select' || targetType === 'multi_select') {
      ok = field.type === 'select' || field.type === 'multi_select';
    } else if (targetType === 'relation') {
      ok = false; // Cannot safely infer record IDs from arbitrary text
    }

    if (ok) {
      convertibleCount++;
    } else {
      incompatibleCount++;
      if (samples.length < 3) samples.push(str);
    }
  }

  if (incompatibleCount > 0) {
    return {
      safe: false,
      convertibleCount,
      incompatibleCount,
      samples,
      message: `${incompatibleCount} record(s) contain values incompatible with "${targetType}" (e.g. ${samples.join(', ')}). Change blocked to prevent data loss.`,
    };
  }

  return {
    safe: true,
    convertibleCount,
    incompatibleCount: 0,
    samples: [],
    message:
      convertibleCount > 0
        ? `All ${convertibleCount} existing value(s) can be safely converted to "${targetType}".`
        : 'Safe to change field type.',
  };
}

/**
 * Converts existing record values for a safe field type transition.
 */
export function convertRecordFieldValues(
  records: CrmRecord[],
  fieldKey: string,
  targetType: FieldType
): CrmRecord[] {
  return records.map((rec) => {
    const raw = rec.data[fieldKey];
    if (raw === undefined || raw === null || raw === '') return rec;

    let next: unknown = raw;
    if (targetType === 'text' || targetType === 'phone' || targetType === 'email') {
      next = Array.isArray(raw) ? raw.join(', ') : String(raw);
    } else if (targetType === 'number' || targetType === 'currency') {
      next = Number(String(raw).replace(/[₹,\s]/g, ''));
    } else if (targetType === 'checkbox') {
      next = ['true', '1', 'yes', 'y'].includes(String(raw).toLowerCase());
    } else if (targetType === 'multi_select' && !Array.isArray(raw)) {
      next = [String(raw)];
    } else if (targetType === 'select' && Array.isArray(raw)) {
      next = raw[0] ?? '';
    }

    return {
      ...rec,
      data: { ...rec.data, [fieldKey]: next },
      updatedAt: new Date().toISOString(),
    };
  });
}

/**
 * Creates a new custom ObjectDefinition with a protected primary "Name" field.
 */
export function createCustomObjectDefinition(params: {
  workspaceId: string;
  singularName: string;
  pluralName: string;
  icon: string;
  navOrder: number;
  hasPipeline?: boolean;
}): ObjectDefinition {
  const slug = slugifyKey(params.pluralName || params.singularName);
  const objectId = `obj_${slug}_${generateId('c')}`;

  const baseFields: FieldDefinition[] = [
    {
      id: generateId('fld'),
      key: 'name',
      label: 'Name',
      type: 'text',
      required: true,
      showInTable: true,
      showInDetail: true,
      showInCreateForm: true,
      order: 0,
      isSystem: true,
    },
  ];

  let stages: PipelineStage[] | undefined;
  let pipelineFieldKey: string | undefined;

  if (params.hasPipeline) {
    pipelineFieldKey = 'stage';
    stages = [
      { id: 'new', label: 'New', color: '#6366f1', order: 0 },
      { id: 'in_progress', label: 'In Progress', color: '#0ea5e9', order: 1 },
      { id: 'done', label: 'Done', color: '#10b981', order: 2, isWon: true },
    ];
    baseFields.push({
      id: generateId('fld'),
      key: 'stage',
      label: 'Stage',
      type: 'select',
      showInTable: true,
      showInDetail: true,
      showInCreateForm: true,
      order: 1,
      options: stages.map((s) => ({ id: s.id, label: s.label, color: s.color })),
    });
  }

  return {
    id: objectId,
    workspaceId: params.workspaceId,
    slug,
    singularName: params.singularName.trim(),
    pluralName: params.pluralName.trim(),
    icon: params.icon || 'Layers',
    isSystem: false,
    hidden: false,
    navOrder: params.navOrder,
    primaryFieldKey: 'name',
    hasPipeline: Boolean(params.hasPipeline),
    pipelineFieldKey,
    stages,
    fields: baseFields,
  };
}

/**
 * Reorders items in an array by moving `activeId` to `overId` index.
 */
export function reorderById<T extends { id: string }>(
  items: T[],
  activeId: string,
  overId: string
): T[] {
  const from = items.findIndex((i) => i.id === activeId);
  const to = items.findIndex((i) => i.id === overId);
  if (from < 0 || to < 0 || from === to) return items;
  const copy = [...items];
  const [moved] = copy.splice(from, 1);
  copy.splice(to, 0, moved);
  return copy;
}

/**
 * Validates an imported JSON config string without mutating any existing state.
 */
export function validateConfigImportJson(
  jsonText: string
): { valid: true; bundle: WorkspaceBundle } | { valid: false; error: string } {
  if (!jsonText.trim()) {
    return { valid: false, error: 'Configuration JSON is empty.' };
  }
  try {
    const raw = JSON.parse(jsonText);
    if (!raw || typeof raw !== 'object' || !('workspace' in raw)) {
      return {
        valid: false,
        error: 'Invalid backup file: missing "workspace" configuration.',
      };
    }

    const r = raw as Record<string, unknown>;
    const arrayKeys = [
      'objects',
      'records',
      'tasks',
      'activities',
      'teamMembers',
      'views',
      'widgets',
      'automations',
      'goals',
      'segments',
    ];
    for (const key of arrayKeys) {
      if (r[key] !== undefined && !Array.isArray(r[key])) {
        return {
          valid: false,
          error: `Invalid backup file: "${key}" must be an array.`,
        };
      }
    }

    const migrated = migrateWorkspaceBundle(raw);
    if (!migrated.workspace.name || migrated.objects.length === 0) {
      return {
        valid: false,
        error: 'Invalid backup file: workspace name or objects are missing.',
      };
    }

    // Consistency checks: every entity with an expected ID must be well-formed
    for (const obj of migrated.objects) {
      if (!obj?.id || !obj?.slug || !Array.isArray(obj.fields)) {
        return {
          valid: false,
          error: 'Invalid backup file: malformed object definition.',
        };
      }
    }
    const validObjIds = new Set(migrated.objects.map((o) => o.id));
    for (const rec of migrated.records) {
      if (!rec?.id || !rec?.objectId || typeof rec.data !== 'object' || rec.data === null) {
        return {
          valid: false,
          error: 'Invalid backup file: malformed record entry.',
        };
      }
      if (!validObjIds.has(rec.objectId)) {
        return {
          valid: false,
          error: `Invalid backup file: record "${rec.id}" references missing object "${rec.objectId}".`,
        };
      }
    }
    for (const t of migrated.tasks) {
      if (!t?.id || !t?.title) {
        return {
          valid: false,
          error: 'Invalid backup file: malformed task entry.',
        };
      }
    }
    for (const a of migrated.activities) {
      if (!a?.id || !a?.recordId || !a?.objectId || !a?.type) {
        return {
          valid: false,
          error: 'Invalid backup file: malformed activity entry.',
        };
      }
    }
    for (const m of migrated.teamMembers) {
      if (!m?.id || !m?.name || !m?.email) {
        return {
          valid: false,
          error: 'Invalid backup file: malformed team member entry.',
        };
      }
    }

    return { valid: true, bundle: migrated };
  } catch (err) {
    return {
      valid: false,
      error:
        err instanceof Error
          ? `Could not parse configuration: ${err.message}`
          : 'Invalid JSON configuration file.',
    };
  }
}

/**
 * Fully clones a validated WorkspaceBundle into a target workspaceId,
 * remapping ALL IDs (objects, team members, records, relations, tasks,
 * activities, mentions, line items, views, widgets, automations, goals, segments, rules)
 * so ZERO references point back to the original workspace.
 */
export function cloneBundleIntoWorkspace(
  source: WorkspaceBundle,
  targetWorkspaceId: string,
  targetWorkspaceName?: string
): WorkspaceBundle {
  const now = new Date().toISOString();
  const objIdMap = new Map<string, string>();
  const memberIdMap = new Map<string, string>();
  const recIdMap = new Map<string, string>();

  for (const obj of source.objects) {
    objIdMap.set(obj.id, `obj_${obj.slug}_${generateId('imp')}`);
  }
  for (const member of source.teamMembers) {
    memberIdMap.set(member.id, generateId('mem'));
  }
  for (const rec of source.records) {
    recIdMap.set(rec.id, generateId('rec'));
  }

  const teamMembers = source.teamMembers.map((m) => ({
    ...m,
    id: memberIdMap.get(m.id)!,
    workspaceId: targetWorkspaceId,
  }));

  const objects: ObjectDefinition[] = source.objects.map((o) => ({
    ...o,
    id: objIdMap.get(o.id)!,
    workspaceId: targetWorkspaceId,
    fields: o.fields.map((f) => ({
      ...f,
      id: generateId('fld'),
      relationObjectId: f.relationObjectId
        ? objIdMap.get(f.relationObjectId)
        : undefined,
    })),
  }));

  const records: CrmRecord[] = source.records.map((r) => {
    const newData: Record<string, unknown> = { ...r.data };
    const srcObj = source.objects.find((o) => o.id === r.objectId);
    if (srcObj) {
      for (const f of srcObj.fields) {
        if (f.type === 'relation' && newData[f.key] !== undefined && newData[f.key] !== null && newData[f.key] !== '') {
          const val = newData[f.key];
          if (Array.isArray(val)) {
            newData[f.key] = val
              .map((id) => recIdMap.get(String(id)))
              .filter((id): id is string => Boolean(id));
          } else {
            newData[f.key] = recIdMap.get(String(val)) ?? '';
          }
        }
      }
    }

    const remappedLineItems = r.lineItems
      ? r.lineItems.map((item) => ({
          ...item,
          id: generateId('qli'),
          productRecordId: item.productRecordId
            ? recIdMap.get(item.productRecordId)
            : undefined,
        }))
      : undefined;

    return {
      ...r,
      id: recIdMap.get(r.id)!,
      workspaceId: targetWorkspaceId,
      objectId: objIdMap.get(r.objectId) ?? r.objectId,
      assigneeId: r.assigneeId ? memberIdMap.get(r.assigneeId) : undefined,
      data: newData,
      lineItems: remappedLineItems,
      stageHistory: r.stageHistory
        ? r.stageHistory.map((entry) => ({ ...entry }))
        : undefined,
    };
  });

  const tasks = source.tasks.map((t) => ({
    ...t,
    id: generateId('tsk'),
    workspaceId: targetWorkspaceId,
    linkedRecordId: t.linkedRecordId ? recIdMap.get(t.linkedRecordId) : undefined,
    linkedObjectId: t.linkedObjectId ? objIdMap.get(t.linkedObjectId) : undefined,
    assigneeId: t.assigneeId ? memberIdMap.get(t.assigneeId) : undefined,
  }));

  const activities = source.activities.map((a) => ({
    ...a,
    id: generateId('act'),
    workspaceId: targetWorkspaceId,
    recordId: recIdMap.get(a.recordId) ?? a.recordId,
    objectId: objIdMap.get(a.objectId) ?? a.objectId,
    createdBy: memberIdMap.get(a.createdBy) ?? a.createdBy,
    mentions: a.mentions
      ? a.mentions
          .map((mid) => memberIdMap.get(mid))
          .filter((mid): mid is string => Boolean(mid))
      : undefined,
    attachmentMeta: a.attachmentMeta ? { ...a.attachmentMeta } : undefined,
  }));

  const views = source.views.map((v) => ({
    ...v,
    id: generateId('view'),
    workspaceId: targetWorkspaceId,
    objectId: objIdMap.get(v.objectId) ?? v.objectId,
  }));

  const widgets = source.widgets.map((w) => ({
    ...w,
    id: generateId('wid'),
    workspaceId: targetWorkspaceId,
    objectId: objIdMap.get(w.objectId) ?? w.objectId,
  }));

  const automations = source.automations.map((a) => ({
    ...a,
    id: generateId('auto'),
    workspaceId: targetWorkspaceId,
    trigger: {
      ...a.trigger,
      objectId: objIdMap.get(a.trigger.objectId) ?? a.trigger.objectId,
    },
    action: { ...a.action },
  }));

  const goals = source.goals.map((g) => ({
    ...g,
    id: generateId('goal'),
    workspaceId: targetWorkspaceId,
    objectId: objIdMap.get(g.objectId) ?? g.objectId,
  }));

  const segments = source.segments.map((s) => ({
    ...s,
    id: generateId('seg'),
    workspaceId: targetWorkspaceId,
    objectId: objIdMap.get(s.objectId) ?? s.objectId,
    filters: s.filters.map((f) => ({ ...f })),
  }));

  return {
    schemaVersion: source.schemaVersion,
    workspace: {
      ...source.workspace,
      id: targetWorkspaceId,
      name: targetWorkspaceName ?? source.workspace.name,
      enabledModules: { ...source.workspace.enabledModules },
      createdAt: now,
      updatedAt: now,
    },
    teamMembers,
    objects,
    views,
    widgets,
    records,
    activities,
    tasks,
    automations,
    goals,
    segments,
    ltvRule: source.ltvRule
      ? {
          ...source.ltvRule,
          id: generateId('ltv'),
          workspaceId: targetWorkspaceId,
          targetObjectId:
            objIdMap.get(source.ltvRule.targetObjectId) ?? source.ltvRule.targetObjectId,
          sourceObjectId: source.ltvRule.sourceObjectId
            ? objIdMap.get(source.ltvRule.sourceObjectId) ?? source.ltvRule.sourceObjectId
            : undefined,
        }
      : undefined,
    healthScoreRule: source.healthScoreRule
      ? {
          ...source.healthScoreRule,
          id: generateId('hlt'),
          workspaceId: targetWorkspaceId,
          targetObjectId:
            objIdMap.get(source.healthScoreRule.targetObjectId) ??
            source.healthScoreRule.targetObjectId,
          ticketObjectId: source.healthScoreRule.ticketObjectId
            ? objIdMap.get(source.healthScoreRule.ticketObjectId) ??
              source.healthScoreRule.ticketObjectId
            : undefined,
        }
      : undefined,
    leadConversionConfig: source.leadConversionConfig
      ? {
          ...source.leadConversionConfig,
          id: generateId('lcv'),
          workspaceId: targetWorkspaceId,
          sourceObjectId:
            objIdMap.get(source.leadConversionConfig.sourceObjectId) ??
            source.leadConversionConfig.sourceObjectId,
          targetContactObjectId:
            objIdMap.get(source.leadConversionConfig.targetContactObjectId) ??
            source.leadConversionConfig.targetContactObjectId,
          targetDealObjectId: source.leadConversionConfig.targetDealObjectId
            ? objIdMap.get(source.leadConversionConfig.targetDealObjectId) ??
              source.leadConversionConfig.targetDealObjectId
            : undefined,
        }
      : undefined,
  };
}
