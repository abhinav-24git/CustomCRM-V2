import { useState } from 'react';
import { Plus, Trash2, Zap } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { generateId } from '@/lib/formatters';
import type { AutomationRule } from '@/types/crm';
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

export function AutomationsPage() {
  const { activeBundle, upsertAutomation, deleteAutomation } = useCrmStore();

  const objects = activeBundle?.objects ?? [];
  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState<AutomationRule['trigger']['type']>('stage_changed');
  const [objectId, setObjectId] = useState(
    objects.find((o) => o.hasPipeline)?.id ?? objects[0]?.id ?? ''
  );
  const [stageId, setStageId] = useState('');
  const [actionType, setActionType] = useState<AutomationRule['action']['type']>('create_task');
  const [taskTitle, setTaskTitle] = useState('');
  const [fieldKey, setFieldKey] = useState('');
  const [fieldValue, setFieldValue] = useState('');

  if (!activeBundle) return null;

  const operationalEnabled = activeBundle.workspace.enabledModules.operational;
  const selectedObj = objects.find((o) => o.id === objectId) ?? objects[0];
  const stages = selectedObj?.stages ?? [];
  const fields = selectedObj?.fields.filter((f) => !f.hidden) ?? [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedObj || !name.trim()) return;
    const rule: AutomationRule = {
      id: generateId('auto'),
      workspaceId: activeBundle.workspace.id,
      name: name.trim(),
      enabled: true,
      trigger: {
        type: triggerType,
        objectId: selectedObj.id,
        stageId: triggerType === 'stage_changed' ? stageId || stages[0]?.id : undefined,
      },
      action:
        actionType === 'create_task'
          ? { type: 'create_task', taskTitle: taskTitle.trim() || 'Follow up' }
          : {
              type: 'update_field',
              fieldKey: fieldKey || fields[0]?.key,
              value: fieldValue,
            },
    };
    await upsertAutomation(rule);
    setName('');
    setTaskTitle('');
    setFieldValue('');
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <Zap className="h-5 w-5 text-muted-foreground" />
          Automations
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Simple if-this-then-that rules. Duplicate tasks and infinite loops are automatically prevented.
        </p>
      </div>

      {!operationalEnabled && (
        <Card className="border border-amber-500/40 bg-amber-500/5 shadow-none">
          <CardContent className="py-3 text-xs text-amber-700 dark:text-amber-300">
            The Operational CRM module is currently turned off. Your rules are preserved and will resume when you enable Operational in Modules.
          </CardContent>
        </Card>
      )}

      {/* Rule Builder */}
      <Card className="border shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Create automation rule</CardTitle>
          <CardDescription className="text-xs">
            Works dynamically with renamed and custom objects.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Rule name</Label>
              <Input
                className="h-8 text-xs"
                placeholder="e.g. Create onboarding task when Won"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label className="text-xs">When</Label>
                <Select
                  value={triggerType}
                  onValueChange={(v) => v && setTriggerType(v as AutomationRule['trigger']['type'])}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="stage_changed">Stage changes</SelectItem>
                    <SelectItem value="record_created">Record is created</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Object</Label>
                <Select
                  value={objectId}
                  onValueChange={(v) => {
                    if (v) {
                      setObjectId(v);
                      setStageId('');
                      setFieldKey('');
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

              {triggerType === 'stage_changed' && (
                <div className="space-y-1">
                  <Label className="text-xs">To stage</Label>
                  <Select
                    value={stageId || stages[0]?.id || '__none__'}
                    onValueChange={(v) => setStageId(!v || v === '__none__' ? '' : v)}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Pick stage" />
                    </SelectTrigger>
                    <SelectContent>
                      {stages.length === 0 ? (
                        <SelectItem value="__none__">No stages</SelectItem>
                      ) : (
                        stages.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.label}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="space-y-1">
                <Label className="text-xs">Then</Label>
                <Select
                  value={actionType}
                  onValueChange={(v) => v && setActionType(v as AutomationRule['action']['type'])}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="create_task">Create a task</SelectItem>
                    <SelectItem value="update_field">Update a field</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {actionType === 'create_task' ? (
                <div className="sm:col-span-2 space-y-1">
                  <Label className="text-xs">Task title</Label>
                  <Input
                    className="h-8 text-xs"
                    placeholder="e.g. Send welcome kit & invoice"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                  />
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs">Field</Label>
                    <Select
                      value={fieldKey || fields[0]?.key || ''}
                      onValueChange={(v) => v && setFieldKey(v)}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {fields.map((f) => (
                          <SelectItem key={f.id} value={f.key}>
                            {f.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Set value to</Label>
                    <Input
                      className="h-8 text-xs"
                      value={fieldValue}
                      onChange={(e) => setFieldValue(e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <Button type="submit" size="sm" className="h-8 text-xs gap-1">
                <Plus className="h-3.5 w-3.5" />
                Save rule
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Rules List */}
      <div className="space-y-2">
        {activeBundle.automations.length === 0 ? (
          <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
            No automation rules yet.
          </div>
        ) : (
          activeBundle.automations.map((rule) => {
            const obj = objects.find((o) => o.id === rule.trigger.objectId);
            const stg = obj?.stages?.find((s) => s.id === rule.trigger.stageId);
            return (
              <div
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card px-3 py-2.5 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-medium">{rule.name}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                    <Badge variant="outline" className="text-[10px] font-normal">
                      {obj?.singularName ?? 'Deleted object'}
                    </Badge>
                    <span>
                      {rule.trigger.type === 'stage_changed'
                        ? `Stage → ${stg?.label ?? 'Deleted stage'}`
                        : 'Record created'}
                    </span>
                    <span>•</span>
                    <span>
                      {rule.action.type === 'create_task'
                        ? `Create task: "${rule.action.taskTitle}"`
                        : `Set ${rule.action.fieldKey} = "${rule.action.value}"`}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={rule.enabled}
                    onCheckedChange={(checked) =>
                      void upsertAutomation({ ...rule, enabled: checked })
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => void deleteAutomation(rule.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
