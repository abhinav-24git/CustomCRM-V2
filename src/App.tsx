import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useCrmStore } from '@/store/useCrmStore';
import { LoginPage } from '@/pages/LoginPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { AppLayout } from '@/components/AppLayout';
import { WorkspaceHomePage } from '@/pages/WorkspaceHomePage';
import { ObjectWorkspacePage } from '@/pages/ObjectWorkspacePage';
import { ModulesPage } from '@/pages/ModulesPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { TasksPage } from '@/pages/TasksPage';
import { AutomationsPage } from '@/pages/AutomationsPage';
import { TeamActivityPage } from '@/pages/TeamActivityPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { StrategicPage } from '@/pages/StrategicPage';

function AppRoutes() {
  const { initialized, session, activeBundle, init } = useCrmStore();

  useEffect(() => {
    void init();
  }, [init]);

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Loading workspace...
      </div>
    );
  }

  const rootRedirect = !session
    ? '/login'
    : activeBundle
      ? '/app'
      : '/onboarding';

  return (
    <Routes>
      <Route
        path="/login"
        element={
          session && activeBundle ? <Navigate to="/app" replace /> : <LoginPage />
        }
      />
      <Route
        path="/onboarding"
        element={
          !session ? <Navigate to="/login" replace /> : <OnboardingPage />
        }
      />
      <Route
        path="/app"
        element={
          !session ? (
            <Navigate to="/login" replace />
          ) : !activeBundle ? (
            <Navigate to="/onboarding" replace />
          ) : (
            <AppLayout />
          )
        }
      >
        <Route index element={<WorkspaceHomePage />} />
        <Route path="objects/:objectId" element={<ObjectWorkspacePage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="strategic" element={<StrategicPage />} />
        <Route path="automations" element={<AutomationsPage />} />
        <Route path="team" element={<TeamActivityPage />} />
        <Route path="modules" element={<ModulesPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to={rootRedirect} replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </TooltipProvider>
  );
}

export default App;
