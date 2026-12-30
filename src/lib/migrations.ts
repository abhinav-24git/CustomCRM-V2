import { z } from 'zod';
import {
  CURRENT_SCHEMA_VERSION,
  type WorkspaceBundle,
} from '@/types/crm';

export const WorkspaceBundleSchema = z.object({
  schemaVersion: z.number().int().nonnegative().default(1),
  workspace: z.object({
    id: z.string(),
    schemaVersion: z.number().int().nonnegative().optional(),
    name: z.string().min(1),
    logoText: z.string().optional(),
    accentColor: z.string().default('#4F46E5'),
    themeMode: z.enum(['light', 'dark']).default('light'),
    industry: z.enum([
      'real_estate',
      'education',
      'clinic',
      'retail',
      'manufacturing',
      'services',
      'other',
    ]),
    customIndustryLabel: z.string().optional(),
    teamSize: z.enum(['just_me', '2_10', '11_50', '50_plus']),
    enabledModules: z.object({
      operational: z.boolean(),
      analytical: z.boolean(),
      collaborative: z.boolean(),
      strategic: z.boolean(),
    }),
    createdAt: z.string(),
    updatedAt: z.string().optional(),
  }),
  teamMembers: z.array(z.any()).default([]),
  objects: z.array(z.any()).default([]),
  views: z.array(z.any()).default([]),
  widgets: z.array(z.any()).default([]),
  records: z.array(z.any()).default([]),
  activities: z.array(z.any()).default([]),
  tasks: z.array(z.any()).default([]),
  automations: z.array(z.any()).default([]),
  goals: z.array(z.any()).default([]),
  segments: z.array(z.any()).default([]),
  ltvRule: z.any().optional(),
  healthScoreRule: z.any().optional(),
  leadConversionConfig: z.any().optional(),
});

export interface PersistedDatabase {
  schemaVersion: number;
  session: {
    userId: string;
    name: string;
    email: string;
    role: 'admin' | 'manager' | 'member';
    activeWorkspaceId: string | null;
  } | null;
  workspaces: Record<string, WorkspaceBundle>;
}

/**
 * Migrates a WorkspaceBundle from older schemaVersion formats to CURRENT_SCHEMA_VERSION.
 */
export function migrateWorkspaceBundle(raw: unknown): WorkspaceBundle {
  const parsed = WorkspaceBundleSchema.parse(raw) as WorkspaceBundle;
  let version = parsed.schemaVersion ?? 0;

  // Migration v0 -> v1: ensure workspace.schemaVersion, updatedAt, teamMembers, segments
  if (version < 1) {
    parsed.workspace.schemaVersion = 1;
    parsed.workspace.updatedAt = parsed.workspace.updatedAt || parsed.workspace.createdAt;
    parsed.teamMembers = parsed.teamMembers || [];
    parsed.segments = parsed.segments || [];
    version = 1;
  }

  parsed.schemaVersion = CURRENT_SCHEMA_VERSION;
  parsed.workspace.schemaVersion = CURRENT_SCHEMA_VERSION;
  return parsed;
}

/**
 * Migrates the entire persisted localStorage database to CURRENT_SCHEMA_VERSION.
 */
export function migrateDatabase(raw: unknown): PersistedDatabase {
  if (!raw || typeof raw !== 'object') {
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      session: null,
      workspaces: {},
    };
  }

  const obj = raw as Record<string, unknown>;
  const rawWorkspaces = (obj.workspaces && typeof obj.workspaces === 'object'
    ? obj.workspaces
    : {}) as Record<string, unknown>;

  const migratedWorkspaces: Record<string, WorkspaceBundle> = {};
  for (const [wsId, bundle] of Object.entries(rawWorkspaces)) {
    try {
      migratedWorkspaces[wsId] = migrateWorkspaceBundle(bundle);
    } catch {
      // Skip corrupted workspace bundle rather than crashing app startup
    }
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    session: (obj.session as PersistedDatabase['session']) ?? null,
    workspaces: migratedWorkspaces,
  };
}
