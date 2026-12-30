import { useState } from 'react';
import {
  ArrowRightCircle,
  Calendar,
  CheckCircle2,
  Circle,
  Link2,
  Mail,
  MessageSquare,
  Paperclip,
  Phone,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { formatDateIN, formatDateTimeIST, formatINR, generateId } from '@/lib/formatters';
import { computeRecordHealthScore, computeRecordLtv } from '@/lib/rulesEngine';
import type { ActivityItem, CrmRecord, ObjectDefinition } from '@/types/crm';
import { DynamicFieldInput } from '@/components/DynamicFieldControl';
import { QuoteLineItemsEditor } from '@/components/QuoteLineItemsEditor';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

export function RecordDetailSheet({
  recordId,
  object,
  onClose,
  onSelectRecord,
}: {
  recordId: string | null;
  object: ObjectDefinition;
  onClose: () => void;
  onSelectRecord?: (objectId: string, recordId: string) => void;
}) {
  const {
    activeBundle,
    session,
    updateRecord,
    deleteRecord,
    addActivity,
    upsertTask,
    convertLead,
  } = useCrmStore();

  const [activityType, setActivityType] = useState<ActivityItem['type']>('note');
  const [activityTitle, setActivityTitle] = useState('');
  const [activityBody, setActivityBody] = useState('');
  const [attachmentName, setAttachmentName] = useState('');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [taskAssignee, setTaskAssignee] = useState('');
  const [mentions, setMentions] = useState<string[]>([]);
  const [converting, setConverting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  if (!activeBundle || !recordId) return null;

  const record: CrmRecord | undefined = activeBundle.records.find(
    (r) => r.id === recordId
  );
  if (!record) return null;

  const detailFields = [...object.fields]
    .filter((f) => !f.hidden && f.showInDetail !== false)
    .sort((a, b) => a.order - b.order);

  const activities = activeBundle.activities
    .filter((a) => a.recordId === record.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const linkedTasks = activeBundle.tasks.filter((t) => t.linkedRecordId === record.id);

  // Find incoming relations from other objects pointing to this record
  const relatedRecords = activeBundle.records.filter((r) => {
    if (r.id === record.id) return false;
    const rObj = activeBundle.objects.find((o) => o.id === r.objectId);
    if (!rObj) return false;
    return rObj.fields.some(
      (f) =>
        f.type === 'relation' &&
        f.relationObjectId === object.id &&
        r.data[f.key] === record.id
    );
  });

  const leadCfg = activeBundle.leadConversionConfig;
  const canConvertLead = leadCfg?.sourceObjectId === object.id;
  const isAlreadyConverted =
    canConvertLead &&
    leadCfg?.statusFieldKey &&
    leadCfg?.convertedStatusValue &&
    record.data[leadCfg.statusFieldKey] === leadCfg.convertedStatusValue;

  const targetContactObj = leadCfg
    ? activeBundle.objects.find((o) => o.id === leadCfg.targetContactObjectId)
    : undefined;
  const targetDealObj = leadCfg?.targetDealObjectId
    ? activeBundle.objects.find((o) => o.id === leadCfg.targetDealObjectId)
    : undefined;

  const handleFieldChange = async (fieldKey: string, value: unknown) => {
    await updateRecord(record.id, {
      data: { ...record.data, [fieldKey]: value },
    });
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activityType === 'attachment') {
      if (!attachmentName.trim()) return;
      await addActivity({
        recordId: record.id,
        objectId: object.id,
        type: 'attachment',
        title: attachmentName.trim(),
        attachmentMeta: {
          name: attachmentName.trim(),
          sizeLabel: '245 KB (mocked)',
          mime: 'application/pdf',
        },
        createdBy: session?.userId ?? 'user',
      });
      setAttachmentName('');
      return;
    }

    if (!activityTitle.trim() && !activityBody.trim()) return;
    await addActivity({
      recordId: record.id,
      objectId: object.id,
      type: activityType,
      title:
        activityTitle.trim() ||
        `${activityType.charAt(0).toUpperCase() + activityType.slice(1)} logged`,
      body: activityBody.trim() || undefined,
      mentions: mentions.length > 0 ? mentions : undefined,
      createdBy: session?.userId ?? 'user',
    });
    setActivityTitle('');
    setActivityBody('');
    setMentions([]);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await upsertTask({
      id: generateId('tsk'),
      workspaceId: activeBundle.workspace.id,
      title: taskTitle.trim(),
      dueDate: taskDue || new Date().toISOString().slice(0, 10),
      completed: false,
      priority: 'medium',
      linkedRecordId: record.id,
      linkedObjectId: object.id,
      assigneeId: taskAssignee || session?.userId,
      createdAt: new Date().toISOString(),
    });
    setTaskTitle('');
  };

  const handleConvert = async () => {
    setConverting(true);
    try {
      const res = await convertLead(record.id);
      if (res && onSelectRecord && leadCfg) {
        onSelectRecord(leadCfg.targetContactObjectId, res.contactId);
      }
    } finally {
      setConverting(false);
    }
  };

  const recordTitle = String(record.data[object.primaryFieldKey] ?? record.id);

  return (
    <Sheet open={Boolean(recordId)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto flex flex-col gap-4">
        <SheetHeader className="border-b pb-3">
          <div className="flex items-start justify-between gap-2 pr-6">
            <div>
              <Badge variant="outline" className="text-[11px] font-normal mb-1.5">
                {object.singularName}
              </Badge>
              <SheetTitle className="text-lg leading-tight">{recordTitle}</SheetTitle>
              <SheetDescription className="text-xs mt-1">
                Updated {formatDateTimeIST(record.updatedAt)}
              </SheetDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              title={`Delete ${object.singularName}`}
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          {canConvertLead && (
            <div className="pt-2">
              <Button
                size="sm"
                className="w-full h-8 text-xs gap-1.5"
                variant={isAlreadyConverted ? 'secondary' : 'default'}
                disabled={converting || Boolean(isAlreadyConverted)}
                onClick={handleConvert}
              >
                <ArrowRightCircle className="h-3.5 w-3.5" />
                {isAlreadyConverted
                  ? `Converted to ${targetContactObj?.singularName ?? 'Contact'}`
                  : `Convert to ${targetContactObj?.singularName ?? 'Contact'}${
                      targetDealObj ? ` + ${targetDealObj.singularName}` : ''
                    }`}
              </Button>
            </div>
          )}
        </SheetHeader>

        <Tabs defaultValue="details" className="flex-1">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="details" className="text-xs">
              Details
            </TabsTrigger>
            <TabsTrigger value="activity" className="text-xs">
              Activity ({activities.length})
            </TabsTrigger>
            <TabsTrigger value="tasks" className="text-xs">
              Tasks ({linkedTasks.length})
            </TabsTrigger>
          </TabsList>

          {/* Details & Related Records */}
          <TabsContent value="details" className="space-y-4 pt-3">
            <div className="space-y-3">
              {detailFields.map((field) => (
                <div key={field.id} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{field.label}</Label>
                  <DynamicFieldInput
                    field={field}
                    value={record.data[field.key]}
                    onChange={(val) => void handleFieldChange(field.key, val)}
                    allRecords={activeBundle.records}
                    compact
                  />
                </div>
              ))}
            </div>

            {activeBundle.workspace.enabledModules.collaborative &&
              activeBundle.teamMembers.length > 0 && (
              <div className="space-y-1 pt-2 border-t">
                <Label className="text-xs text-muted-foreground">Assignee</Label>
                <Select
                  value={record.assigneeId ?? '__none__'}
                  onValueChange={(v) =>
                    void updateRecord(record.id, {
                      assigneeId: !v || v === '__none__' ? undefined : v,
                    })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Unassigned</SelectItem>
                    {activeBundle.teamMembers.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {activeBundle.workspace.enabledModules.strategic &&
              activeBundle.ltvRule?.targetObjectId === object.id && (() => {
                const ltv = computeRecordLtv(
                  record,
                  activeBundle.ltvRule,
                  activeBundle.records,
                  activeBundle.objects
                );
                const health = computeRecordHealthScore(
                  record,
                  activeBundle.healthScoreRule,
                  ltv,
                  activeBundle.records,
                  activeBundle.activities,
                  activeBundle.objects
                );
                return (
                  <div className="rounded-md border p-3 bg-muted/20 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-muted-foreground">Customer Insights</span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums">LTV: {formatINR(ltv)}</span>
                        <Badge
                          variant={health.score >= 75 ? 'default' : health.score >= 50 ? 'secondary' : 'destructive'}
                          className="tabular-nums text-[10px]"
                        >
                          Health {health.score}/100
                        </Badge>
                      </div>
                    </div>
                    {health.breakdown.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {health.breakdown.map((line, i) => (
                          <Badge key={i} variant="outline" className="text-[10px] font-normal">
                            {line}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

            {object.slug === 'quotes' && <QuoteLineItemsEditor record={record} />}

            {relatedRecords.length > 0 && (
              <div className="space-y-2 pt-3 border-t">
                <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Related Records ({relatedRecords.length})
                </p>
                <div className="space-y-1.5">
                  {relatedRecords.map((rel) => {
                    const relObj = activeBundle.objects.find((o) => o.id === rel.objectId);
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => onSelectRecord?.(rel.objectId, rel.id)}
                        className="w-full flex items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs hover:bg-accent/50 transition-colors"
                      >
                        <span className="font-medium truncate">
                          {String(rel.data[relObj?.primaryFieldKey ?? 'name'] ?? rel.id)}
                        </span>
                        <Badge variant="secondary" className="text-[10px] font-normal">
                          {relObj?.singularName}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Activity History + Logger */}
          <TabsContent value="activity" className="space-y-4 pt-3">
            <form onSubmit={handleLogActivity} className="rounded-md border p-3 space-y-2.5 bg-muted/20">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'note', label: 'Note', icon: MessageSquare },
                    { id: 'call', label: 'Call', icon: Phone },
                    { id: 'email', label: 'Email', icon: Mail },
                    { id: 'meeting', label: 'Meeting', icon: Users },
                    { id: 'attachment', label: 'Attachment', icon: Paperclip },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      size="sm"
                      variant={activityType === item.id ? 'secondary' : 'ghost'}
                      className="h-7 px-2 text-xs gap-1"
                      onClick={() => setActivityType(item.id)}
                    >
                      <Icon className="h-3 w-3" />
                      {item.label}
                    </Button>
                  );
                })}
              </div>

              {activityType === 'attachment' ? (
                <Input
                  className="h-8 text-xs"
                  placeholder="Mocked file name (e.g. Proposal_2027.pdf)"
                  value={attachmentName}
                  onChange={(e) => setAttachmentName(e.target.value)}
                />
              ) : (
                <>
                  <Input
                    className="h-8 text-xs"
                    placeholder={`Title (e.g. Follow-up ${activityType})`}
                    value={activityTitle}
                    onChange={(e) => setActivityTitle(e.target.value)}
                  />
                  <Textarea
                    rows={2}
                    className="text-xs"
                    placeholder="Details or summary..."
                    value={activityBody}
                    onChange={(e) => setActivityBody(e.target.value)}
                  />
                </>
              )}

              {activeBundle.workspace.enabledModules.collaborative &&
                activeBundle.teamMembers.length > 0 &&
                activityType !== 'attachment' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground">@mention:</span>
                    {activeBundle.teamMembers.map((m) => {
                      const active = mentions.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setMentions((prev) =>
                              active ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                            )
                          }
                          className={`rounded-full border px-2 py-0.5 text-[10px] transition-colors ${
                            active
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background text-muted-foreground hover:bg-accent'
                          }`}
                        >
                          @{m.name.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                )}

              <div className="flex justify-end">
                <Button type="submit" size="sm" className="h-7 text-xs">
                  Log {activityType}
                </Button>
              </div>
            </form>

            <div className="space-y-2.5">
              {activities.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No activity logged yet.
                </p>
              ) : (
                activities.map((act) => (
                  <div key={act.id} className="rounded-md border p-2.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{act.title}</span>
                      <Badge variant="outline" className="text-[10px] capitalize font-normal">
                        {act.type}
                      </Badge>
                    </div>
                    {act.body && (
                      <p className="text-muted-foreground whitespace-pre-wrap">{act.body}</p>
                    )}
                    {act.attachmentMeta && (
                      <p className="text-muted-foreground flex items-center gap-1">
                        <Paperclip className="h-3 w-3" />
                        {act.attachmentMeta.name} ({act.attachmentMeta.sizeLabel})
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground/80">
                      {formatDateTimeIST(act.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          {/* Tasks */}
          <TabsContent value="tasks" className="space-y-4 pt-3">
            <form onSubmit={handleCreateTask} className="rounded-md border p-3 space-y-2.5 bg-muted/20">
              <Input
                className="h-8 text-xs"
                placeholder="New task (e.g. Send revised quote)"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  className="h-8 text-xs w-36"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                />
                {activeBundle.teamMembers.length > 1 && (
                  <Select
                    value={taskAssignee || '__self__'}
                    onValueChange={(v) => setTaskAssignee(!v || v === '__self__' ? '' : v)}
                  >
                    <SelectTrigger className="h-8 text-xs flex-1">
                      <SelectValue placeholder="Assign to" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__self__">Me</SelectItem>
                      {activeBundle.teamMembers.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Button type="submit" size="sm" className="h-8 text-xs ml-auto">
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add task
                </Button>
              </div>
            </form>

            <div className="space-y-2">
              {linkedTasks.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No tasks linked to this {object.singularName.toLowerCase()}.
                </p>
              ) : (
                linkedTasks.map((t) => {
                  const assignee = activeBundle.teamMembers.find(
                    (m) => m.id === t.assigneeId
                  );
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-md border p-2.5 text-xs"
                    >
                      <button
                        type="button"
                        className="flex items-center gap-2 text-left flex-1 min-w-0"
                        onClick={() =>
                          void upsertTask({ ...t, completed: !t.completed })
                        }
                      >
                        {t.completed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                        )}
                        <span
                          className={`truncate ${
                            t.completed ? 'line-through text-muted-foreground' : 'font-medium'
                          }`}
                        >
                          {t.title}
                        </span>
                      </button>
                      <div className="flex items-center gap-2 shrink-0 text-muted-foreground">
                        {assignee && <span>{assignee.name.split(' ')[0]}</span>}
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDateIN(t.dueDate)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>
        </Tabs>
      </SheetContent>

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {object.singularName}?</DialogTitle>
            <DialogDescription>
              This will permanently delete <strong>{recordTitle}</strong> and its activity history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                await deleteRecord(record.id);
                setConfirmDeleteOpen(false);
                onClose();
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
