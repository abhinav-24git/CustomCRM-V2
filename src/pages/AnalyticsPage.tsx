import { useMemo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import {
  computeFunnelConversion,
  computeWidgetKpiValue,
  computeWidgetSeries,
  filterRecordsByDateRange,
  type DateRangePreset,
} from '@/lib/analytics';
import { reorderById } from '@/lib/customization';
import { formatINR, generateId } from '@/lib/formatters';
import type { CrmRecord, DashboardWidget, ObjectDefinition } from '@/types/crm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

function SortableWidgetCard({
  widget,
  object,
  filteredRecords,
  allRecords,
  onDelete,
}: {
  widget: DashboardWidget;
  object?: ObjectDefinition;
  filteredRecords: CrmRecord[];
  allRecords: CrmRecord[];
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: widget.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const colSpan = widget.width === 'full' ? 'lg:col-span-2' : 'lg:col-span-1';

  const renderBody = () => {
    if (!object) {
      return (
        <div className="py-8 text-center text-xs text-muted-foreground flex flex-col items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <span>Source object was deleted or is unavailable.</span>
        </div>
      );
    }

    if (widget.type === 'kpi') {
      const kpi = computeWidgetKpiValue(widget, filteredRecords, object);
      if (kpi.missingField) {
        return (
          <div className="py-6 text-xs text-amber-600 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" />
            Configured metric field was deleted.
          </div>
        );
      }
      return (
        <div className="space-y-1">
          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            {kpi.isCurrency ? formatINR(kpi.value, true) : kpi.value.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-muted-foreground">
            {widget.metric.toUpperCase()} across {filteredRecords.length}{' '}
            {object.pluralName.toLowerCase()}
          </p>
        </div>
      );
    }

    if (widget.type === 'funnel') {
      const funnel = computeFunnelConversion(
        object,
        filteredRecords,
        widget.metricFieldKey
      );
      if (funnel.steps.length === 0) {
        return (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No pipeline stages configured for {object.pluralName}.
          </p>
        );
      }
      const maxReached = Math.max(1, ...funnel.steps.map((s) => s.reachedCount));
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {funnel.totalRecords} total
              {funnel.wonCount > 0 ? ` • ${funnel.wonCount} won` : ''}
              {funnel.lostCount > 0 ? ` • ${funnel.lostCount} lost` : ''}
              {funnel.unassignedCount > 0 ? ` • ${funnel.unassignedCount} unassigned` : ''}
            </span>
            <Badge
              variant="secondary"
              className="text-[11px] font-normal"
              title="Won records divided by all records (open + won + lost)"
            >
              Win rate (won / all records): {funnel.overallWinRate}%
            </Badge>
          </div>
          {funnel.hasIncompleteHistory && (
            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                Historical stage data is incomplete for {funnel.legacyCount} legacy record(s).
                Legacy lost records are counted in the first stage only.
              </span>
            </div>
          )}
          <div className="space-y-2.5">
            {funnel.steps.map((step, idx) => (
              <div key={step.stageId} className="space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{step.label}</span>
                  <span className="text-muted-foreground tabular-nums shrink-0">
                    {step.reachedCount} reached ({step.count} here
                    {step.value > 0 ? `, ${formatINR(step.value, true)}` : ''})
                    {idx > 0 ? ` • ${step.conversionFromPrev}% step` : ''}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(step.reachedCount > 0 ? 6 : 0, (step.reachedCount / maxReached) * 100)}%`,
                      backgroundColor: step.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    const series = computeWidgetSeries(widget, filteredRecords, allRecords, object);
    if (series.missingField) {
      return (
        <div className="py-8 text-center text-xs text-amber-600 flex items-center justify-center gap-1.5">
          <AlertTriangle className="h-4 w-4" />
          <span>Configured chart field was deleted.</span>
        </div>
      );
    }
    if (series.data.length === 0) {
      return (
        <p className="py-10 text-center text-xs text-muted-foreground">
          No data in selected date range.
        </p>
      );
    }

    const valueFormatter = (v: unknown) =>
      series.isCurrency ? formatINR(Number(v), true) : Number(v).toLocaleString('en-IN');

    if (widget.type === 'pie') {
      return (
        <div className="h-56 w-full flex items-center gap-3">
          <div className="flex-1 h-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={series.data}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={42}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {series.data.map((d) => (
                    <Cell key={d.key} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip formatter={valueFormatter} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="w-36 space-y-1.5 text-xs overflow-y-auto max-h-48">
            {series.data.map((d) => (
              <div key={d.key} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="truncate">{d.label}</span>
                </span>
                <span className="tabular-nums text-muted-foreground shrink-0">
                  {valueFormatter(d.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (widget.type === 'line') {
      return (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series.data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => valueFormatter(v)} width={60} />
              <Tooltip formatter={valueFormatter} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#4F46E5"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      );
    }

    // Default: Bar Chart
    return (
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={series.data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => valueFormatter(v)} width={60} />
            <Tooltip formatter={valueFormatter} />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {series.data.map((d) => (
                <Cell key={d.key} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <Card ref={setNodeRef} style={style} className={`border shadow-none ${colSpan}`}>
      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing shrink-0"
            title="Drag to reorder widget"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <CardTitle className="text-sm font-medium truncate">{widget.title}</CardTitle>
            <CardDescription className="text-[11px] truncate">
              {object?.pluralName ?? 'Missing object'} • {widget.type}
            </CardDescription>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
          onClick={onDelete}
          title="Remove widget"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>
      <CardContent>{renderBody()}</CardContent>
    </Card>
  );
}

export function AnalyticsPage() {
  const { activeBundle, upsertWidget, deleteWidget, reorderWidgets } = useCrmStore();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const [dateRange, setDateRange] = useState<DateRangePreset>('all');
  const [builderOpen, setBuilderOpen] = useState(false);

  const objects = activeBundle?.objects ?? [];
  const [wTitle, setWTitle] = useState('');
  const [wType, setWType] = useState<DashboardWidget['type']>('bar');
  const [wObjectId, setWObjectId] = useState(objects[0]?.id ?? '');
  const [wMetric, setWMetric] = useState<DashboardWidget['metric']>('count');
  const [wMetricField, setWMetricField] = useState('');
  const [wGroupField, setWGroupField] = useState('');
  const [wWidth, setWWidth] = useState<'half' | 'full'>('half');

  const widgets = useMemo(
    () =>
      [...(activeBundle?.widgets ?? [])].sort((a, b) => a.order - b.order),
    [activeBundle?.widgets]
  );

  if (!activeBundle) return null;

  const analyticalEnabled = activeBundle.workspace.enabledModules.analytical;
  const builderObj = objects.find((o) => o.id === wObjectId) ?? objects[0];
  const numericFields = (builderObj?.fields ?? []).filter(
    (f) => (f.type === 'currency' || f.type === 'number') && !f.hidden
  );
  const groupableFields = (builderObj?.fields ?? []).filter(
    (f) => ['select', 'text', 'checkbox', 'relation'].includes(f.type) && !f.hidden
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    if (!event.over || event.active.id === event.over.id) return;
    const reordered = reorderById(widgets, String(event.active.id), String(event.over.id));
    await reorderWidgets(reordered.map((w) => w.id));
  };

  const handleCreateWidget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!builderObj || !wTitle.trim()) return;
    const widget: DashboardWidget = {
      id: generateId('wid'),
      workspaceId: activeBundle.workspace.id,
      title: wTitle.trim(),
      type: wType,
      objectId: builderObj.id,
      metric: wMetric,
      metricFieldKey: wMetric !== 'count' ? wMetricField || numericFields[0]?.key : undefined,
      groupByFieldKey:
        wType !== 'kpi' ? wGroupField || builderObj.pipelineFieldKey || groupableFields[0]?.key : undefined,
      order: widgets.length,
      width: wWidth,
      moduleRequired: 'analytical',
    };
    await upsertWidget(widget);
    setWTitle('');
    setBuilderOpen(false);
  };

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            Analytics Dashboard
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Live charts computed from your workspace records. Drag widgets to reorder.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={dateRange} onValueChange={(v) => v && setDateRange(v as DateRangePreset)}>
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All time</SelectItem>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="365d">Last 365 days</SelectItem>
            </SelectContent>
          </Select>
          <Button
            size="sm"
            className="h-8 text-xs gap-1.5"
            onClick={() => {
              if (!wObjectId && objects[0]) setWObjectId(objects[0].id);
              setBuilderOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add chart widget
          </Button>
        </div>
      </div>

      {!analyticalEnabled && (
        <Card className="border border-amber-500/40 bg-amber-500/5 shadow-none">
          <CardContent className="py-3 text-xs text-amber-700 dark:text-amber-300">
            The Analytical CRM module is currently turned off. Your widgets are preserved and hidden from the sidebar until re-enabled in Modules.
          </CardContent>
        </Card>
      )}

      {widgets.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center space-y-2">
          <p className="text-sm font-medium">No dashboard widgets yet</p>
          <p className="text-xs text-muted-foreground">
            Create a KPI card, funnel, bar, line, or pie chart from any object.
          </p>
          <Button size="sm" onClick={() => setBuilderOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add chart widget
          </Button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={widgets.map((w) => w.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {widgets.map((widget) => {
                const obj = objects.find((o) => o.id === widget.objectId);
                const objRecs = obj
                  ? activeBundle.records.filter((r) => r.objectId === obj.id)
                  : [];
                const filtered = filterRecordsByDateRange(objRecs, dateRange, obj);
                return (
                  <SortableWidgetCard
                    key={widget.id}
                    widget={widget}
                    object={obj}
                    filteredRecords={filtered}
                    allRecords={activeBundle.records}
                    onDelete={() => void deleteWidget(widget.id)}
                  />
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Custom Chart Widget Builder */}
      <Dialog open={builderOpen} onOpenChange={setBuilderOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add chart widget</DialogTitle>
            <DialogDescription>
              Build a custom KPI or visual chart from any object and field.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateWidget} className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Widget title</Label>
              <Input
                className="h-8 text-xs"
                placeholder="e.g. Revenue by Source"
                value={wTitle}
                onChange={(e) => setWTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Chart type</Label>
                <Select
                  value={wType}
                  onValueChange={(v) => v && setWType(v as DashboardWidget['type'])}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kpi">KPI Card</SelectItem>
                    <SelectItem value="bar">Bar Chart</SelectItem>
                    <SelectItem value="line">Line Chart</SelectItem>
                    <SelectItem value="pie">Pie / Donut</SelectItem>
                    <SelectItem value="funnel">Pipeline Funnel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Object</Label>
                <Select
                  value={wObjectId}
                  onValueChange={(v) => {
                    if (v) {
                      setWObjectId(v);
                      setWMetricField('');
                      setWGroupField('');
                    }
                  }}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {objects.map((o) => (
                      <SelectItem key={o.id} value={o.id}>
                        {o.pluralName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">Metric</Label>
                <Select
                  value={wMetric}
                  onValueChange={(v) => v && setWMetric(v as DashboardWidget['metric'])}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="count">Count records</SelectItem>
                    <SelectItem value="sum">Sum field</SelectItem>
                    <SelectItem value="avg">Average field</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {wMetric !== 'count' && (
                <div className="space-y-1">
                  <Label className="text-xs">Value field</Label>
                  <Select
                    value={wMetricField || numericFields[0]?.key || ''}
                    onValueChange={(v) => v && setWMetricField(v)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Pick field" />
                    </SelectTrigger>
                    <SelectContent>
                      {numericFields.map((f) => (
                        <SelectItem key={f.id} value={f.key}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {wType !== 'kpi' && wType !== 'funnel' && (
              <div className="space-y-1">
                <Label className="text-xs">Group by</Label>
                <Select
                  value={wGroupField || groupableFields[0]?.key || ''}
                  onValueChange={(v) => v && setWGroupField(v)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Pick group field" />
                  </SelectTrigger>
                  <SelectContent>
                    {groupableFields.map((f) => (
                      <SelectItem key={f.id} value={f.key}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1">
              <Label className="text-xs">Card width</Label>
              <Select
                value={wWidth}
                onValueChange={(v) => v && setWWidth(v as 'half' | 'full')}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="half">Half width</SelectItem>
                  <SelectItem value="full">Full width</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setBuilderOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add widget</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
