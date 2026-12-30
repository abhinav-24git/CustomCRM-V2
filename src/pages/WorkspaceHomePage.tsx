import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, SlidersHorizontal } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { DynamicIcon } from '@/components/DynamicIcon';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { CrmModuleId } from '@/types/crm';

export function WorkspaceHomePage() {
  const navigate = useNavigate();
  const { activeBundle } = useCrmStore();
  if (!activeBundle) return null;

  const { workspace, objects, records } = activeBundle;
  const visibleObjects = objects
    .filter((o) => !o.hidden)
    .sort((a, b) => a.navOrder - b.navOrder);

  const activeModules = (Object.keys(workspace.enabledModules) as CrmModuleId[]).filter(
    (m) => workspace.enabledModules[m]
  );

  const isBlank =
    objects.length === 1 &&
    objects[0].slug === 'contacts' &&
    records.length === 0 &&
    activeModules.length === 0;

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{workspace.name}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isBlank
              ? 'Your blank workspace is ready. Start adding Contacts or enable modules whenever you need them.'
              : `${visibleObjects.length} active objects • ${records.length} total records`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {workspace.enabledModules.analytical && (
            <Button variant="default" size="sm" onClick={() => navigate('/app/analytics')}>
              <BarChart3 className="mr-2 h-3.5 w-3.5" />
              Analytics
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => navigate('/app/modules')}>
            <SlidersHorizontal className="mr-2 h-3.5 w-3.5" />
            Manage modules ({activeModules.length}/4)
          </Button>
        </div>
      </div>

      {isBlank ? (
        <Card className="border shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Minimalist Blank Workspace</CardTitle>
            <CardDescription>
              Only Contacts is enabled right now with zero sample data and all extra modules turned off.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => navigate(`/app/objects/${visibleObjects[0].id}`)}>
              Open Contacts
              <ArrowRight className="ml-2 h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => navigate('/app/modules')}>
              Enable CRM modules
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleObjects.map((obj) => {
            const count = records.filter((r) => r.objectId === obj.id).length;
            return (
              <Link key={obj.id} to={`/app/objects/${obj.id}`} className="group">
                <Card className="border shadow-none transition-colors group-hover:bg-accent/30">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                    <div className="flex items-center gap-2">
                      <DynamicIcon name={obj.icon} className="h-4 w-4 text-muted-foreground" />
                      <CardTitle className="text-sm font-medium">{obj.pluralName}</CardTitle>
                    </div>
                    {obj.hasPipeline && (
                      <Badge variant="outline" className="text-[10px] font-normal">
                        Pipeline
                      </Badge>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-semibold tracking-tight">{count}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {obj.fields.filter((f) => !f.hidden).length} fields configured
                    </p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {activeModules.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <span className="text-xs text-muted-foreground">Active modules:</span>
          {activeModules.map((m) => (
            <Badge key={m} variant="secondary" className="capitalize text-xs font-normal">
              {m}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
