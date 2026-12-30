import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, CheckSquare, Home, Moon, Settings, SlidersHorizontal, Sun, Target, Users, Zap } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { DynamicIcon } from '@/components/DynamicIcon';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';

export function CommandSearchModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const { activeBundle, toggleThemeMode } = useCrmStore();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  if (!activeBundle) return null;

  const visibleObjects = activeBundle.objects
    .filter((o) => !o.hidden)
    .sort((a, b) => a.navOrder - b.navOrder);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search objects, records, or actions..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigation">
          <CommandItem
            onSelect={() => {
              navigate('/app');
              onOpenChange(false);
            }}
          >
            <Home className="mr-2 h-4 w-4" />
            <span>Workspace Home</span>
          </CommandItem>
          {visibleObjects.map((obj) => (
            <CommandItem
              key={obj.id}
              onSelect={() => {
                navigate(`/app/objects/${obj.id}`);
                onOpenChange(false);
              }}
            >
              <DynamicIcon name={obj.icon} className="mr-2 h-4 w-4" />
              <span>{obj.pluralName}</span>
            </CommandItem>
          ))}
          <CommandItem
            onSelect={() => {
              navigate('/app/tasks');
              onOpenChange(false);
            }}
          >
            <CheckSquare className="mr-2 h-4 w-4" />
            <span>Tasks &amp; Reminders</span>
          </CommandItem>
          {activeBundle.workspace.enabledModules.analytical && (
            <CommandItem
              onSelect={() => {
                navigate('/app/analytics');
                onOpenChange(false);
              }}
            >
              <BarChart3 className="mr-2 h-4 w-4" />
              <span>Analytics Dashboard</span>
            </CommandItem>
          )}
          {activeBundle.workspace.enabledModules.strategic && (
            <CommandItem
              onSelect={() => {
                navigate('/app/strategic');
                onOpenChange(false);
              }}
            >
              <Target className="mr-2 h-4 w-4" />
              <span>Strategic CRM (LTV, Health, Goals)</span>
            </CommandItem>
          )}
          {activeBundle.workspace.enabledModules.operational && (
            <CommandItem
              onSelect={() => {
                navigate('/app/automations');
                onOpenChange(false);
              }}
            >
              <Zap className="mr-2 h-4 w-4" />
              <span>Automations</span>
            </CommandItem>
          )}
          {activeBundle.workspace.enabledModules.collaborative && (
            <CommandItem
              onSelect={() => {
                navigate('/app/team');
                onOpenChange(false);
              }}
            >
              <Users className="mr-2 h-4 w-4" />
              <span>Team &amp; Timeline</span>
            </CommandItem>
          )}
          <CommandItem
            onSelect={() => {
              navigate('/app/modules');
              onOpenChange(false);
            }}
          >
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            <span>CRM Modules</span>
          </CommandItem>
          <CommandItem
            onSelect={() => {
              navigate('/app/settings');
              onOpenChange(false);
            }}
          >
            <Settings className="mr-2 h-4 w-4" />
            <span>Customize Workspace</span>
          </CommandItem>
        </CommandGroup>

        {activeBundle.records.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Records">
              {activeBundle.records.slice(0, 25).map((rec) => {
                const obj = activeBundle.objects.find((o) => o.id === rec.objectId);
                const title = String(rec.data[obj?.primaryFieldKey ?? 'name'] ?? rec.id);
                return (
                  <CommandItem
                    key={rec.id}
                    value={`${title} ${obj?.singularName ?? ''}`}
                    onSelect={() => {
                      navigate(`/app/objects/${rec.objectId}`);
                      onOpenChange(false);
                    }}
                  >
                    <DynamicIcon name={obj?.icon ?? 'Layers'} className="mr-2 h-4 w-4" />
                    <span>{title}</span>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {obj?.singularName}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Appearance">
          <CommandItem
            onSelect={() => {
              void toggleThemeMode();
              onOpenChange(false);
            }}
          >
            {activeBundle.workspace.themeMode === 'dark' ? (
              <Sun className="mr-2 h-4 w-4" />
            ) : (
              <Moon className="mr-2 h-4 w-4" />
            )}
            <span>
              Switch to {activeBundle.workspace.themeMode === 'dark' ? 'Light' : 'Dark'} mode
            </span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
