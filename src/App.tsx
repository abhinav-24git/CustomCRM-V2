import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useCrmStore } from '@/store/useCrmStore';
import { LoginPage } from '@/pages/LoginPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { AppLayout } from '@/components/AppLayout';
import { WorkspaceHomePage } from '@/pages/WorkspaceHomePage';
import { ObjectWorkspacePage } from '@/pages/ObjectWorkspacePage';
import { ModulesPage } from '@/pages/ModulesPage';

// Route-level code splitting for heavier feature pages
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const TasksPage = lazy(() =>
  import('@/pages/TasksPage').then((m) => ({ default: m.TasksPage }))
);
const AutomationsPage = lazy(() =>
  import('@/pages/AutomationsPage').then((m) => ({ default: m.AutomationsPage }))
);
const TeamActivityPage = lazy(() =>
  import('@/pages/TeamActivityPage').then((m) => ({ default: m.TeamActivityPage }))
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const StrategicPage = lazy(() =>
  import('@/pages/StrategicPage').then((m) => ({ default: m.StrategicPage }))
);

function RouteLoading() {
  return (
    <div className="flex items-center justify-center py-20 text-xs text-muted-foreground">
      Loading page...
    </div>
  );
}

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
        <Route
          path="tasks"
          element={
            <Suspense fallback={<RouteLoading />}>
              <TasksPage />
            </Suspense>
          }
        />
        <Route
          path="analytics"
          element={
            <Suspense fallback={<RouteLoading />}>
              <AnalyticsPage />
            </Suspense>
          }
        />
        <Route
          path="strategic"
          element={
            <Suspense fallback={<RouteLoading />}>
              <StrategicPage />
            </Suspense>
          }
        />
        <Route
          path="automations"
          element={
            <Suspense fallback={<RouteLoading />}>
              <AutomationsPage />
            </Suspense>
          }
        />
        <Route
          path="team"
          element={
            <Suspense fallback={<RouteLoading />}>
              <TeamActivityPage />
            </Suspense>
          }
        />
        <Route path="modules" element={<ModulesPage />} />
        <Route
          path="settings"
          element={
            <Suspense fallback={<RouteLoading />}>
              <SettingsPage />
            </Suspense>
          }
        />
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
