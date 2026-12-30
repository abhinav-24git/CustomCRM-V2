import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Home,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { DynamicIcon } from '@/components/DynamicIcon';
import { CommandSearchModal } from '@/components/CommandSearchModal';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';

export function AppLayout() {
  const navigate = useNavigate();
  const {
    session,
    workspaces,
    activeBundle,
    switchWorkspace,
    toggleThemeMode,
    logout,
  } = useCrmStore();

  const [collapsed, setCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const themeMode = activeBundle?.workspace.themeMode ?? 'light';
  const accentColor = activeBundle?.workspace.accentColor ?? '#4F46E5';

  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.setProperty('--crm-accent', accentColor);
  }, [themeMode, accentColor]);

  if (!activeBundle) return null;

  const visibleObjects = activeBundle.objects
    .filter((o) => !o.hidden)
    .sort((a, b) => a.navOrder - b.navOrder);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Narrow Left Sidebar */}
      <aside
        className={`border-r bg-card/40 flex flex-col transition-all duration-150 shrink-0 ${
          collapsed ? 'w-14' : 'w-56'
        }`}
      >
        {/* Workspace Switcher Header */}
        <div className="h-12 px-2.5 flex items-center justify-between border-b">
          {!collapsed && (
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 min-w-0 rounded-md px-1.5 py-1 text-left hover:bg-accent transition-colors flex-1">
                <span
                  className="h-5 w-5 rounded text-[11px] font-semibold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: accentColor }}
                >
                  {activeBundle.workspace.logoText ?? activeBundle.workspace.name[0]}
                </span>
                <span className="text-sm font-medium truncate">
                  {activeBundle.workspace.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground ml-auto shrink-0" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  Workspaces
                </DropdownMenuLabel>
                {workspaces.map((ws) => (
                  <DropdownMenuItem
                    key={ws.id}
                    onClick={() => void switchWorkspace(ws.id)}
                    className="flex items-center justify-between"
                  >
                    <span className="truncate">{ws.name}</span>
                    {ws.id === activeBundle.workspace.id && (
                      <span className="text-[10px] text-muted-foreground">Active</span>
                    )}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/onboarding')}>
                  <Plus className="mr-2 h-3.5 w-3.5" />
                  New workspace
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          <NavLink
            to="/app"
            end
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
                isActive
                  ? 'bg-accent text-accent-foreground font-medium'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
              }`
            }
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Home</span>}
          </NavLink>

          <Separator className="my-2" />

          {!collapsed && (
            <div className="px-2 py-1 text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Records
            </div>
          )}

          {visibleObjects.map((obj) => (
            <NavLink
              key={obj.id}
              to={`/app/objects/${obj.id}`}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
                  isActive
                    ? 'bg-accent text-accent-foreground font-medium'
                    : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                }`
              }
            >
              <DynamicIcon name={obj.icon} className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{obj.pluralName}</span>}
            </NavLink>
          ))}

          <Separator className="my-2" />

          <NavLink
            to="/app/modules"
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
                isActive
                  ? 'bg-accent text-accent-foreground font-medium'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
              }`
            }
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Modules</span>}
          </NavLink>
        </nav>

        {/* Bottom User Footer */}
        <div className="p-2 border-t">
          <DropdownMenu>
            <DropdownMenuTrigger className="w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent transition-colors">
              <span className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-xs font-medium shrink-0">
                {(session?.name ?? 'U')[0].toUpperCase()}
              </span>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{session?.name ?? 'User'}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {session?.email}
                  </p>
                </div>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                Signed in as {session?.email}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="mr-2 h-3.5 w-3.5" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-12 border-b px-4 flex items-center justify-between gap-4 bg-background">
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-64 justify-between text-xs text-muted-foreground font-normal"
            onClick={() => setSearchOpen(true)}
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              Search workspace...
            </span>
            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              Ctrl K
            </kbd>
          </Button>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => void toggleThemeMode()}
              title="Toggle light/dark mode"
            >
              {themeMode === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs text-muted-foreground"
              onClick={handleLogout}
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      <CommandSearchModal open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
