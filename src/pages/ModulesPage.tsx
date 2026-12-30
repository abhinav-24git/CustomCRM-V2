import { useCrmStore } from '@/store/useCrmStore';
import { ONBOARDING_GOALS } from '@/data/templates';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';

const MODULE_LABELS: Record<string, { title: string; badge: string }> = {
  operational: { title: 'Operational CRM', badge: 'Pipelines, Tickets & Automations' },
  analytical: { title: 'Analytical CRM', badge: 'Dashboards, Funnels & Charts' },
  collaborative: { title: 'Collaborative CRM', badge: 'Team Timeline, @Mentions & Roles' },
  strategic: { title: 'Strategic CRM', badge: 'Segments, LTV, Health & Goals' },
};

export function ModulesPage() {
  const { activeBundle, toggleModule } = useCrmStore();
  if (!activeBundle) return null;

  const { enabledModules } = activeBundle.workspace;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">CRM Modules</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Switch any capability on or off at any time. All modules share your workspace objects and records.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {ONBOARDING_GOALS.map((mod) => {
          const enabled = enabledModules[mod.id];
          const meta = MODULE_LABELS[mod.id];
          return (
            <Card key={mod.id} className="border shadow-none">
              <CardHeader className="py-4 flex flex-row items-center justify-between gap-4 space-y-0">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm font-medium">{meta.title}</CardTitle>
                    <Badge variant={enabled ? 'default' : 'outline'} className="text-[11px] font-normal">
                      {enabled ? 'Enabled' : 'Off'}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs">
                    {mod.description}
                  </CardDescription>
                </div>
                <Switch
                  checked={enabled}
                  onCheckedChange={(checked) => void toggleModule(mod.id, checked)}
                  aria-label={`Toggle ${meta.title}`}
                />
              </CardHeader>
              <CardContent className="pt-0 pb-3">
                <span className="text-[11px] text-muted-foreground">{meta.badge}</span>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
