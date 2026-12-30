import { create } from 'zustand';
import { crmRepository } from '@/repositories/LocalStorageRepository';
import {
  createBlankWorkspaceBundle,
  createTemplateWorkspaceBundle,
} from '@/data/templates';
import type {
  CrmModuleId,
  IndustryType,
  TeamSize,
  UserSession,
  Workspace,
  WorkspaceBundle,
} from '@/types/crm';
import { generateId } from '@/lib/formatters';

interface CrmState {
  initialized: boolean;
  session: UserSession | null;
  workspaces: Workspace[];
  activeBundle: WorkspaceBundle | null;

  init: () => Promise<void>;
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
}

export const useCrmStore = create<CrmState>((set, get) => ({
  initialized: false,
  session: null,
  workspaces: [],
  activeBundle: null,

  init: async () => {
    const session = await crmRepository.getSession();
    const workspaces = await crmRepository.listWorkspaces();
    let activeBundle: WorkspaceBundle | null = null;

    if (session?.activeWorkspaceId) {
      activeBundle = await crmRepository.getWorkspaceBundle(session.activeWorkspaceId);
    }

    set({
      initialized: true,
      session,
      workspaces,
      activeBundle,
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
}));
