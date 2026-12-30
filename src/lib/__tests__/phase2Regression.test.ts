import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository } from '@/repositories/LocalStorageRepository';
import {
  createBlankWorkspaceBundle,
  createTemplateWorkspaceBundle,
  getTemplatePreview,
} from '@/data/templates';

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

describe('Phase 2 Regression: Auth, Workspace Switching, Onboarding & Blank Modules', () => {
  let storage: MockStorage;
  let repo: LocalStorageRepository;

  beforeEach(() => {
    storage = new MockStorage();
    repo = new LocalStorageRepository(storage, 'p2_reg_test');
  });

  it('persists session, handles logout, and supports switching between workspaces', async () => {
    const ws1 = createTemplateWorkspaceBundle({
      industry: 'education',
      goals: ['operational', 'analytical'],
      teamSize: '2_10',
    });
    const ws2 = createBlankWorkspaceBundle({ workspaceName: 'Solo Blank' });

    await repo.saveWorkspaceBundle(ws1);
    await repo.saveWorkspaceBundle(ws2);

    await repo.saveSession({
      userId: ws1.teamMembers[0].id,
      name: ws1.teamMembers[0].name,
      email: ws1.teamMembers[0].email,
      role: 'admin',
      activeWorkspaceId: ws1.workspace.id,
    });

    // Simulate reload
    const reloaded = new LocalStorageRepository(storage, 'p2_reg_test');
    expect((await reloaded.getSession())?.activeWorkspaceId).toBe(ws1.workspace.id);

    // Switch workspace
    const current = (await reloaded.getSession())!;
    await reloaded.saveSession({ ...current, activeWorkspaceId: ws2.workspace.id });
    expect((await reloaded.getSession())?.activeWorkspaceId).toBe(ws2.workspace.id);

    // Logout
    await reloaded.saveSession(null);
    expect(await reloaded.getSession()).toBeNull();
  });

  it('allows independent module activation in a blank workspace and respects onboarding preview', async () => {
    const preview = getTemplatePreview('other', 'Logistics', ['operational', 'strategic'], 'just_me');
    expect(preview.workspaceName).toBe('Logistics CRM');
    expect(preview.modules).toContain('operational');
    expect(preview.modules).toContain('strategic');
    expect(preview.modules).not.toContain('collaborative');

    const blank = createBlankWorkspaceBundle({ workspaceName: 'Blank Reg' });
    await repo.saveWorkspaceBundle(blank);
    expect(blank.objects).toHaveLength(1);
    expect(blank.records).toHaveLength(0);
    expect(Object.values(blank.workspace.enabledModules).every((v) => !v)).toBe(true);

    // Independently enable modules
    await repo.toggleModule(blank.workspace.id, 'analytical', true);
    await repo.toggleModule(blank.workspace.id, 'collaborative', true);
    const updated = await repo.getWorkspaceBundle(blank.workspace.id);
    expect(updated?.workspace.enabledModules.analytical).toBe(true);
    expect(updated?.workspace.enabledModules.collaborative).toBe(true);
    expect(updated?.workspace.enabledModules.operational).toBe(false);
  });
});
