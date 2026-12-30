import { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { generateId, slugifyKey } from '@/lib/formatters';
import type { DependencyReport, ObjectDefinition, PipelineStage } from '@/types/crm';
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
import { Switch } from '@/components/ui/switch';

const STAGE_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b'];

export function PipelineAndTermsEditor() {
  const {
    activeBundle,
    upsertObject,
    updateStages,
    getStageDependencies,
    deleteStage,
  } = useCrmStore();

  const objects = useMemo(
    () => [...(activeBundle?.objects ?? [])].sort((a, b) => a.navOrder - b.navOrder),
    [activeBundle?.objects]
  );

  const [selectedObjId, setSelectedObjId] = useState(
    objects.find((o) => o.hasPipeline)?.id ?? objects[0]?.id ?? ''
  );
  const selectedObj = objects.find((o) => o.id === selectedObjId) ?? objects[0];
  const [newStageLabel, setNewStageLabel] = useState('');

  const [stageDeleteConfirm, setStageDeleteConfirm] = useState<{
    stage: PipelineStage;
    report: DependencyReport;
    fallbackStageId: string;
  } | null>(null);

  if (!activeBundle) return null;

  const handleRenameTerm = async (
    obj: ObjectDefinition,
    field: 'singularName' | 'pluralName',
    value: string
  ) => {
    await upsertObject({ ...obj, [field]: value });
  };

  const handleTogglePipeline = async (obj: ObjectDefinition, enabled: boolean) => {
    if (enabled && (!obj.stages || obj.stages.length === 0)) {
      const stages: PipelineStage[] = [
        { id: 'new', label: 'New', color: '#6366f1', order: 0 },
        { id: 'in_progress', label: 'In Progress', color: '#0ea5e9', order: 1 },
        { id: 'won', label: 'Completed', color: '#10b981', order: 2, isWon: true },
      ];
      const hasStageField = obj.fields.some((f) => f.key === 'stage');
      const nextFields = hasStageField
        ? obj.fields
        : [
            ...obj.fields,
            {
              id: generateId('fld'),
              key: 'stage',
              label: 'Stage',
              type: 'select' as const,
              showInTable: true,
              showInDetail: true,
              showInCreateForm: true,
              order: obj.fields.length,
              options: stages.map((s) => ({ id: s.id, label: s.label, color: s.color })),
            },
          ];
      await upsertObject({
        ...obj,
        hasPipeline: true,
        pipelineFieldKey: obj.pipelineFieldKey ?? 'stage',
        stages,
        fields: nextFields,
      });
    } else {
      await upsertObject({ ...obj, hasPipeline: enabled });
    }
  };

  const handleAddStage = async () => {
    if (!selectedObj || !newStageLabel.trim()) return;
    const stages = [...(selectedObj.stages ?? [])];
    const id = `${slugifyKey(newStageLabel)}_${Date.now().toString(36).slice(-3)}`;
    stages.push({
      id,
      label: newStageLabel.trim(),
      color: STAGE_COLORS[stages.length % STAGE_COLORS.length],
      order: stages.length,
    });
    await updateStages(selectedObj.id, stages);
    // Sync select field options
    if (selectedObj.pipelineFieldKey) {
      const nextFields = selectedObj.fields.map((f) =>
        f.key === selectedObj.pipelineFieldKey
          ? { ...f, options: stages.map((s) => ({ id: s.id, label: s.label, color: s.color })) }
          : f
      );
      await upsertObject({ ...selectedObj, stages, fields: nextFields });
    }
    setNewStageLabel('');
  };

  const handleUpdateStage = async (stageId: string, patch: Partial<PipelineStage>) => {
    if (!selectedObj) return;
    const stages = (selectedObj.stages ?? []).map((s) =>
      s.id === stageId ? { ...s, ...patch } : s
    );
    await updateStages(selectedObj.id, stages);
    if (selectedObj.pipelineFieldKey) {
      const nextFields = selectedObj.fields.map((f) =>
        f.key === selectedObj.pipelineFieldKey
          ? { ...f, options: stages.map((s) => ({ id: s.id, label: s.label, color: s.color })) }
          : f
      );
      await upsertObject({ ...selectedObj, stages, fields: nextFields });
    }
  };

  const handleMoveStage = async (stageId: string, dir: -1 | 1) => {
    if (!selectedObj?.stages) return;
    const sorted = [...selectedObj.stages].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((s) => s.id === stageId);
    const target = idx + dir;
    if (target < 0 || target >= sorted.length) return;
    const [moved] = sorted.splice(idx, 1);
    sorted.splice(target, 0, moved);
    await updateStages(
      selectedObj.id,
      sorted.map((s, i) => ({ ...s, order: i }))
    );
  };

  const promptDeleteStage = async (stage: PipelineStage) => {
    if (!selectedObj) return;
    const report = await getStageDependencies(selectedObj.id, stage.id);
    const fallback = (selectedObj.stages ?? []).find((s) => s.id !== stage.id)?.id ?? '';
    setStageDeleteConfirm({ stage, report, fallbackStageId: fallback });
  };

  const sortedStages = [...(selectedObj?.stages ?? [])].sort((a, b) => a.order - b.order);
  const dateFields = (selectedObj?.fields ?? []).filter((f) => f.type === 'date' && !f.hidden);

  return (
    <div className="space-y-6">
      {/* Terminology Editor */}
      <Card className="border shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Terminology</CardTitle>
          <CardDescription className="text-xs">
            Rename any CRM term (e.g. &ldquo;Deal&rdquo; to &ldquo;Admission&rdquo;). Internal references and saved data stay intact.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {objects.map((obj) => (
            <div key={obj.id} className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
              <span className="text-xs text-muted-foreground">
                Object: <code className="text-[11px]">{obj.slug}</code>
              </span>
              <Input
                className="h-8 text-xs"
                value={obj.singularName}
                onChange={(e) => void handleRenameTerm(obj, 'singularName', e.target.value)}
                placeholder="Singular"
              />
              <Input
                className="h-8 text-xs"
                value={obj.pluralName}
                onChange={(e) => void handleRenameTerm(obj, 'pluralName', e.target.value)}
                placeholder="Plural"
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Pipeline & Calendar Date Field Editor */}
      <Card className="border shadow-none">
        <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-sm">Pipeline Stages &amp; Calendar</CardTitle>
            <CardDescription className="text-xs">
              Configure Kanban columns, colours, and default calendar date field.
            </CardDescription>
          </div>
          <Select value={selectedObjId} onValueChange={(v) => v && setSelectedObjId(v)}>
            <SelectTrigger className="h-8 w-44 text-xs">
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
        </CardHeader>

        {selectedObj && (
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
              <div>
                <p className="text-xs font-medium">Enable pipeline (Kanban view)</p>
                <p className="text-[11px] text-muted-foreground">
                  Allow dragging {selectedObj.pluralName.toLowerCase()} across stages.
                </p>
              </div>
              <Switch
                checked={selectedObj.hasPipeline}
                onCheckedChange={(checked) => void handleTogglePipeline(selectedObj, checked)}
              />
            </div>

            {dateFields.length > 0 && (
              <div className="flex items-center justify-between gap-3 rounded-md border p-3">
                <Label className="text-xs font-medium">Default Calendar Date Field</Label>
                <Select
                  value={selectedObj.dateFieldKey ?? '__none__'}
                  onValueChange={(v) =>
                    void upsertObject({
                      ...selectedObj,
                      dateFieldKey: !v || v === '__none__' ? undefined : v,
                    })
                  }
                >
                  <SelectTrigger className="h-8 w-48 text-xs">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {dateFields.map((f) => (
                      <SelectItem key={f.id} value={f.key}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedObj.hasPipeline && (
              <div className="space-y-2.5">
                {sortedStages.map((stage, idx) => (
                  <div
                    key={stage.id}
                    className="flex flex-wrap items-center gap-2 rounded-md border p-2"
                  >
                    <input
                      type="color"
                      value={stage.color}
                      onChange={(e) => void handleUpdateStage(stage.id, { color: e.target.value })}
                      className="h-7 w-7 rounded border cursor-pointer bg-transparent"
                      title="Stage color"
                    />
                    <Input
                      className="h-8 text-xs flex-1 min-w-[140px]"
                      value={stage.label}
                      onChange={(e) => void handleUpdateStage(stage.id, { label: e.target.value })}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-xs"
                      disabled={idx === 0}
                      onClick={() => void handleMoveStage(stage.id, -1)}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-xs"
                      disabled={idx === sortedStages.length - 1}
                      onClick={() => void handleMoveStage(stage.id, 1)}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      disabled={sortedStages.length <= 1}
                      onClick={() => void promptDeleteStage(stage)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}

                <div className="flex gap-2 pt-1">
                  <Input
                    className="h-8 text-xs"
                    placeholder="New stage name..."
                    value={newStageLabel}
                    onChange={(e) => setNewStageLabel(e.target.value)}
                  />
                  <Button size="sm" className="h-8 text-xs gap-1" onClick={handleAddStage}>
                    <Plus className="h-3.5 w-3.5" />
                    Add stage
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Delete Stage Dependency Dialog */}
      <Dialog
        open={Boolean(stageDeleteConfirm)}
        onOpenChange={(o) => !o && setStageDeleteConfirm(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Delete stage &ldquo;{stageDeleteConfirm?.stage.label}&rdquo;?
            </DialogTitle>
            <DialogDescription>
              Any records in this stage will be safely moved to the fallback stage.
            </DialogDescription>
          </DialogHeader>
          {stageDeleteConfirm && (
            <div className="space-y-3 py-2 text-xs">
              {stageDeleteConfirm.report.warnings.length > 0 && (
                <ul className="list-disc pl-4 space-y-1 text-amber-700 dark:text-amber-300">
                  {stageDeleteConfirm.report.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
              <div className="space-y-1">
                <Label className="text-xs">Move affected records to:</Label>
                <Select
                  value={stageDeleteConfirm.fallbackStageId}
                  onValueChange={(v) =>
                    v &&
                    setStageDeleteConfirm((prev) =>
                      prev ? { ...prev, fallbackStageId: v } : null
                    )
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sortedStages
                      .filter((s) => s.id !== stageDeleteConfirm.stage.id)
                      .map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.label}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setStageDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!selectedObj || !stageDeleteConfirm) return;
                await deleteStage(
                  selectedObj.id,
                  stageDeleteConfirm.stage.id,
                  stageDeleteConfirm.fallbackStageId
                );
                setStageDeleteConfirm(null);
              }}
            >
              Confirm delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
