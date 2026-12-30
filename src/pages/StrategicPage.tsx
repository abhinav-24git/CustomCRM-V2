import { useMemo, useState } from 'react';
import { Plus, Target, Trash2 } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { computeGoalProgress } from '@/lib/analytics';
import {
  computeRecordHealthScore,
  computeRecordLtv,
  evaluateSegment,
} from '@/lib/rulesEngine';
import { formatDateIN, formatINR, generateId } from '@/lib/formatters';
import type {
  CrmGoal,
  HealthScoreRuleConfig,
  LtvRuleConfig,
  SegmentDefinition,
  ViewFilter,
} from '@/types/crm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function StrategicPage() {
  const {
    activeBundle,
    upsertSegment,
    deleteSegment,
    upsertGoal,
    deleteGoal,
    updateLtvRule,
    updateHealthScoreRule,
  } = useCrmStore();

  const objects = activeBundle?.objects ?? [];
  const contactsObj = objects.find((o) => o.slug === 'contacts') ?? objects[0];
  const dealsObj = objects.find((o) => o.slug === 'deals') ?? objects[0];
  const ticketsObj = objects.find((o) => o.slug === 'tickets');

  // Segment draft
  const [segName, setSegName] = useState('');
  const [segObjId, setSegObjId] = useState(contactsObj?.id ?? '');
  const [segFieldKey, setSegFieldKey] = useState('source');
  const [segOp, setSegOp] = useState<ViewFilter['operator']>('equals');
  const [segValue, setSegValue] = useState('');

  // Goal draft
  const [goalTitle, setGoalTitle] = useState('');
  const [goalObjId, setGoalObjId] = useState(dealsObj?.id ?? '');
  const [goalMetric, setGoalMetric] = useState<CrmGoal['metric']>('sum');
  const [goalFieldKey, setGoalFieldKey] = useState('amount');
  const [goalTarget, setGoalTarget] = useState('5000000');
  const [goalDue, setGoalDue] = useState('2027-03-31');

  const ltvRule: LtvRuleConfig | undefined = useMemo(() => {
    if (!activeBundle) return undefined;
    return (
      activeBundle.ltvRule ??
      (contactsObj
        ? {
            id: generateId('ltv'),
            workspaceId: activeBundle.workspace.id,
            targetObjectId: contactsObj.id,
            mode: 'sum_related_records',
            sourceObjectId: dealsObj?.id,
            relationFieldKey: 'contact',
            amountFieldKey: 'amount',
            onlyWonStage: true,
          }
        : undefined)
    );
  }, [activeBundle, contactsObj, dealsObj]);

  const healthRule: HealthScoreRuleConfig | undefined = useMemo(() => {
    if (!activeBundle) return undefined;
    return (
      activeBundle.healthScoreRule ??
      (contactsObj
        ? {
            id: generateId('hlt'),
            workspaceId: activeBundle.workspace.id,
            targetObjectId: contactsObj.id,
            baseScore: 50,
            recentActivityBonus: 25,
            recentActivityDays: 14,
            openTicketPenalty: 15,
            ticketObjectId: ticketsObj?.id,
            ticketRelationFieldKey: 'contact',
            ticketClosedStageIds: ['resolved'],
            highValueThreshold: 100000,
            highValueBonus: 25,
          }
        : undefined)
    );
  }, [activeBundle, contactsObj, ticketsObj]);

  if (!activeBundle) return null;

  const strategicEnabled = activeBundle.workspace.enabledModules.strategic;
  const targetObj = objects.find((o) => o.id === ltvRule?.targetObjectId) ?? contactsObj;
  const customerRecords = targetObj
    ? activeBundle.records.filter((r) => r.objectId === targetObj.id)
    : [];

  const segTargetObj = objects.find((o) => o.id === segObjId) ?? contactsObj;
  const segFields = (segTargetObj?.fields ?? []).filter((f) => !f.hidden);

  const goalTargetObj = objects.find((o) => o.id === goalObjId) ?? dealsObj;
  const goalNumFields = (goalTargetObj?.fields ?? []).filter(
    (f) => (f.type === 'currency' || f.type === 'number') && !f.hidden
  );

  const handleCreateSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!segTargetObj || !segName.trim()) return;
    const seg: SegmentDefinition = {
      id: generateId('seg'),
      workspaceId: activeBundle.workspace.id,
      name: segName.trim(),
      objectId: segTargetObj.id,
      filters: [{ fieldKey: segFieldKey || segFields[0]?.key || 'name', operator: segOp, value: segValue }],
      color: '#4F46E5',
    };
    await upsertSegment(seg);
    setSegName('');
    setSegValue('');
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTargetObj || !goalTitle.trim()) return;
    const goal: CrmGoal = {
      id: generateId('goal'),
      workspaceId: activeBundle.workspace.id,
      title: goalTitle.trim(),
      objectId: goalTargetObj.id,
      metric: goalMetric,
      metricFieldKey:
        goalMetric === 'sum' ? goalFieldKey || goalNumFields[0]?.key : undefined,
      targetValue: Math.max(1, Number(goalTarget) || 0),
      dueDate: goalDue,
    };
    await upsertGoal(goal);
    setGoalTitle('');
  };

  return (
    <div className="max-w-6xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <Target className="h-5 w-5 text-muted-foreground" />
          Strategic CRM
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Customer Lifetime Value (LTV), health scores with transparent breakdowns, dynamic segments, and goals.
        </p>
      </div>

      {!strategicEnabled && (
        <Card className="border border-amber-500/40 bg-amber-500/5 shadow-none">
          <CardContent className="py-3 text-xs text-amber-700 dark:text-amber-300">
            The Strategic CRM module is currently turned off. Your rules, segments, and goals are preserved and hidden until re-enabled in Modules.
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="health" className="space-y-4">
        <TabsList>
          <TabsTrigger value="health" className="text-xs">
            LTV &amp; Health Scores
          </TabsTrigger>
          <TabsTrigger value="segments" className="text-xs">
            Segments ({activeBundle.segments.length})
          </TabsTrigger>
          <TabsTrigger value="goals" className="text-xs">
            Goals ({activeBundle.goals.length})
          </TabsTrigger>
        </TabsList>

        {/* LTV & Health Score Tab */}
        <TabsContent value="health" className="space-y-5">
          {/* Live Leaderboard */}
          <Card className="border shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">
                {targetObj?.pluralName ?? 'Customer'} Value &amp; Health Breakdown
              </CardTitle>
              <CardDescription className="text-xs">
                Every score is dynamically computed from your editable rules below.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {customerRecords.length === 0 ? (
                <p className="text-xs text-muted-foreground py-8 text-center">
                  No records to score yet.
                </p>
              ) : (
                customerRecords.map((rec) => {
                  const ltv = computeRecordLtv(
                    rec,
                    ltvRule,
                    activeBundle.records,
                    activeBundle.objects
                  );
                  const health = computeRecordHealthScore(
                    rec,
                    healthRule,
                    ltv,
                    activeBundle.records,
                    activeBundle.activities,
                    activeBundle.objects
                  );
                  const badgeVariant =
                    health.score >= 75
                      ? 'default'
                      : health.score >= 50
                        ? 'secondary'
                        : 'destructive';
                  return (
                    <div
                      key={rec.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-xs"
                    >
                      <div className="space-y-1 min-w-[200px]">
                        <p className="font-medium text-sm">
                          {String(rec.data[targetObj?.primaryFieldKey ?? 'name'] ?? rec.id)}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {health.breakdown.map((line, i) => (
                            <Badge key={i} variant="outline" className="text-[10px] font-normal">
                              {line}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <p className="text-[10px] text-muted-foreground">LTV</p>
                          <p className="font-semibold tabular-nums">{formatINR(ltv)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-muted-foreground mb-0.5">Health</p>
                          <Badge variant={badgeVariant} className="tabular-nums">
                            {health.score} / 100
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Editable Rules */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {ltvRule && (
              <Card className="border shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Editable LTV Rule</CardTitle>
                  <CardDescription className="text-xs">
                    Controls how Lifetime Value is computed.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      Target object
                      <Select
                        value={ltvRule.targetObjectId}
                        onValueChange={(v) =>
                          v && void updateLtvRule({ ...ltvRule, targetObjectId: v })
                        }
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
                    </label>
                    <label className="space-y-1">
                      Calculation mode
                      <Select
                        value={ltvRule.mode}
                        onValueChange={(v) =>
                          v &&
                          void updateLtvRule({
                            ...ltvRule,
                            mode: v as LtvRuleConfig['mode'],
                          })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sum_related_records">Sum related records</SelectItem>
                          <SelectItem value="direct_field">Read direct field</SelectItem>
                        </SelectContent>
                      </Select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      Amount field key
                      <Input
                        className="h-8 text-xs"
                        value={ltvRule.amountFieldKey}
                        onChange={(e) =>
                          void updateLtvRule({ ...ltvRule, amountFieldKey: e.target.value })
                        }
                      />
                    </label>
                    {ltvRule.mode === 'sum_related_records' && (
                      <label className="space-y-1">
                        Relation field key
                        <Input
                          className="h-8 text-xs"
                          value={ltvRule.relationFieldKey ?? ''}
                          onChange={(e) =>
                            void updateLtvRule({ ...ltvRule, relationFieldKey: e.target.value })
                          }
                        />
                      </label>
                    )}
                  </div>

                  {ltvRule.mode === 'sum_related_records' && (
                    <div className="flex items-center justify-between rounded-md border p-2.5">
                      <span>Only count Won pipeline stage</span>
                      <Switch
                        checked={Boolean(ltvRule.onlyWonStage)}
                        onCheckedChange={(checked) =>
                          void updateLtvRule({ ...ltvRule, onlyWonStage: checked })
                        }
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {healthRule && (
              <Card className="border shadow-none">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Editable Health Score Rule</CardTitle>
                  <CardDescription className="text-xs">
                    Adjust weights for transparent 0–100 scoring.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    Base score
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={healthRule.baseScore}
                      onChange={(e) =>
                        void updateHealthScoreRule({
                          ...healthRule,
                          baseScore: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    Recent activity bonus
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={healthRule.recentActivityBonus}
                      onChange={(e) =>
                        void updateHealthScoreRule({
                          ...healthRule,
                          recentActivityBonus: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    Activity window (days)
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={healthRule.recentActivityDays}
                      onChange={(e) =>
                        void updateHealthScoreRule({
                          ...healthRule,
                          recentActivityDays: Number(e.target.value) || 1,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    Open ticket penalty
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={healthRule.openTicketPenalty}
                      onChange={(e) =>
                        void updateHealthScoreRule({
                          ...healthRule,
                          openTicketPenalty: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    High LTV threshold (₹)
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={healthRule.highValueThreshold}
                      onChange={(e) =>
                        void updateHealthScoreRule({
                          ...healthRule,
                          highValueThreshold: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1">
                    High LTV bonus
                    <Input
                      type="number"
                      className="h-8 text-xs"
                      value={healthRule.highValueBonus}
                      onChange={(e) =>
                        void updateHealthScoreRule({
                          ...healthRule,
                          highValueBonus: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </label>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Segments Tab */}
        <TabsContent value="segments" className="space-y-4">
          <Card className="border shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Create customer segment</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateSegment} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <Input
                  className="h-8 text-xs"
                  placeholder="Segment name"
                  value={segName}
                  onChange={(e) => setSegName(e.target.value)}
                  required
                />
                <Select value={segObjId} onValueChange={(v) => v && setSegObjId(v)}>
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
                <Select value={segFieldKey} onValueChange={(v) => v && setSegFieldKey(v)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Field" />
                  </SelectTrigger>
                  <SelectContent>
                    {segFields.map((f) => (
                      <SelectItem key={f.id} value={f.key}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="flex gap-1.5">
                  <Select
                    value={segOp}
                    onValueChange={(v) => v && setSegOp(v as ViewFilter['operator'])}
                  >
                    <SelectTrigger className="h-8 w-28 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="equals">Equals</SelectItem>
                      <SelectItem value="contains">Contains</SelectItem>
                      <SelectItem value="gt">&gt;</SelectItem>
                      <SelectItem value="lt">&lt;</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    className="h-8 text-xs flex-1"
                    placeholder="Value"
                    value={segValue}
                    onChange={(e) => setSegValue(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm" className="h-8 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeBundle.segments.map((seg) => {
              const matches = evaluateSegment(seg, activeBundle.records);
              const obj = objects.find((o) => o.id === seg.objectId);
              return (
                <Card key={seg.id} className="border shadow-none">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle className="text-sm">{seg.name}</CardTitle>
                      <CardDescription className="text-xs">
                        {obj?.pluralName ?? 'Object'} • {matches.length} matching
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => void deleteSegment(seg.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-1.5">
                    {matches.length === 0 ? (
                      <span className="text-xs text-muted-foreground">No matching records</span>
                    ) : (
                      matches.slice(0, 8).map((r) => (
                        <Badge key={r.id} variant="secondary" className="text-[11px] font-normal">
                          {String(r.data[obj?.primaryFieldKey ?? 'name'] ?? r.id)}
                        </Badge>
                      ))
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* Goals Tab */}
        <TabsContent value="goals" className="space-y-4">
          <Card className="border shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Add customer or revenue goal</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateGoal} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                <div className="sm:col-span-2 space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Goal title</Label>
                  <Input
                    className="h-8 text-xs"
                    placeholder="e.g. Q1 Admissions Target"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Object</Label>
                  <Select value={goalObjId} onValueChange={(v) => v && setGoalObjId(v)}>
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
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Metric</Label>
                  <Select
                    value={goalMetric}
                    onValueChange={(v) => v && setGoalMetric(v as CrmGoal['metric'])}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sum">Sum field</SelectItem>
                      <SelectItem value="count">Count</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Target</Label>
                  <Input
                    type="number"
                    className="h-8 text-xs"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                  />
                </div>
                <Button type="submit" size="sm" className="h-8 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" />
                  Add goal
                </Button>
                {goalMetric === 'sum' && goalNumFields.length > 0 && (
                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-[11px] text-muted-foreground">Value field</Label>
                    <Select value={goalFieldKey} onValueChange={(v) => v && setGoalFieldKey(v)}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {goalNumFields.map((f) => (
                          <SelectItem key={f.id} value={f.key}>
                            {f.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">Due date</Label>
                  <Input
                    type="date"
                    className="h-8 text-xs"
                    value={goalDue}
                    onChange={(e) => setGoalDue(e.target.value)}
                  />
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {activeBundle.goals.map((goal) => {
              const obj = objects.find((o) => o.id === goal.objectId);
              const prog = computeGoalProgress(goal, activeBundle.records, obj);
              const fmt = (n: number) =>
                prog.isCurrency ? formatINR(n, true) : n.toLocaleString('en-IN');
              return (
                <Card key={goal.id} className="border shadow-none">
                  <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle className="text-sm">{goal.title}</CardTitle>
                      <CardDescription className="text-xs">
                        {obj?.pluralName ?? 'Object'} • Due {formatDateIN(goal.dueDate)}
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => void deleteGoal(goal.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    <div className="flex justify-between tabular-nums">
                      <span className="font-medium">
                        {fmt(prog.current)} / {fmt(prog.target)}
                      </span>
                      <span className="text-muted-foreground">{prog.percent}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${prog.percent}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
