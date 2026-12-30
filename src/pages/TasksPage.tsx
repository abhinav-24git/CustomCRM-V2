import { useMemo, useState } from 'react';
import { Bell, Calendar, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { formatDateIN, generateId } from '@/lib/formatters';
import type { TaskItem } from '@/types/crm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function TasksPage() {
  const { activeBundle, session, upsertTask, deleteTask } = useCrmStore();
  const [filter, setFilter] = useState<'open' | 'completed' | 'all'>('open');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reminderDate, setReminderDate] = useState('');
  const [priority, setPriority] = useState<TaskItem['priority']>('medium');
  const [assigneeId, setAssigneeId] = useState('');

  const showCollab = Boolean(activeBundle?.workspace.enabledModules.collaborative);

  const filteredTasks = useMemo(() => {
    const list = activeBundle?.tasks ?? [];
    return [...list]
      .filter((t) => {
        if (filter === 'open') return !t.completed;
        if (filter === 'completed') return t.completed;
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [activeBundle?.tasks, filter]);

  if (!activeBundle) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await upsertTask({
      id: generateId('tsk'),
      workspaceId: activeBundle.workspace.id,
      title: title.trim(),
      dueDate: dueDate || new Date().toISOString().slice(0, 10),
      reminderAt: reminderDate ? `${reminderDate}T09:00:00Z` : undefined,
      completed: false,
      priority,
      assigneeId: assigneeId || session?.userId,
      createdAt: new Date().toISOString(),
    });
    setTitle('');
    setReminderDate('');
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Tasks &amp; Reminders</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track follow-ups, due dates, and reminders across your workspace.
          </p>
        </div>

        <div className="inline-flex rounded-md border p-0.5 bg-muted/30">
          {(['open', 'completed', 'all'] as const).map((tab) => (
            <Button
              key={tab}
              size="sm"
              variant={filter === tab ? 'secondary' : 'ghost'}
              className="h-7 px-3 text-xs capitalize"
              onClick={() => setFilter(tab)}
            >
              {tab}
            </Button>
          ))}
        </div>
      </div>

      {/* Quick Create */}
      <Card className="border shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">New task</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[200px] space-y-1">
              <span className="text-[11px] text-muted-foreground">Title</span>
              <Input
                className="h-8 text-xs"
                placeholder="e.g. Call client to confirm renewal"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">Due date</span>
              <Input
                type="date"
                className="h-8 text-xs w-36"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">Reminder</span>
              <Input
                type="date"
                className="h-8 text-xs w-36"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">Priority</span>
              <Select
                value={priority}
                onValueChange={(v) => v && setPriority(v as TaskItem['priority'])}
              >
                <SelectTrigger className="h-8 w-28 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {showCollab && activeBundle.teamMembers.length > 0 && (
              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground">Assignee</span>
                <Select
                  value={assigneeId || '__self__'}
                  onValueChange={(v) => setAssigneeId(!v || v === '__self__' ? '' : v)}
                >
                  <SelectTrigger className="h-8 w-36 text-xs">
                    <SelectValue placeholder="Me" />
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
              </div>
            )}
            <Button type="submit" size="sm" className="h-8 text-xs gap-1">
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Task List */}
      <div className="space-y-2">
        {filteredTasks.length === 0 ? (
          <div className="rounded-lg border border-dashed py-12 text-center text-xs text-muted-foreground">
            No {filter === 'all' ? '' : filter} tasks.
          </div>
        ) : (
          filteredTasks.map((t) => {
            const assignee = activeBundle.teamMembers.find((m) => m.id === t.assigneeId);
            const linkedRec = t.linkedRecordId
              ? activeBundle.records.find((r) => r.id === t.linkedRecordId)
              : undefined;
            return (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card px-3 py-2.5 text-xs"
              >
                <button
                  type="button"
                  className="flex items-center gap-2.5 text-left flex-1 min-w-[200px]"
                  onClick={() => void upsertTask({ ...t, completed: !t.completed })}
                >
                  {t.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`font-medium truncate ${
                        t.completed ? 'line-through text-muted-foreground' : ''
                      }`}
                    >
                      {t.title}
                    </p>
                    {linkedRec && (
                      <p className="text-[11px] text-muted-foreground truncate">
                        Linked: {String(linkedRec.data.name ?? linkedRec.id)}
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0 text-muted-foreground">
                  <Badge
                    variant={t.priority === 'high' ? 'destructive' : 'outline'}
                    className="text-[10px] capitalize font-normal"
                  >
                    {t.priority}
                  </Badge>
                  {showCollab && assignee && <span>{assignee.name.split(' ')[0]}</span>}
                  {t.reminderAt && (
                    <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Bell className="h-3 w-3" />
                      {formatDateIN(t.reminderAt)}
                    </span>
                  )}
                  <span className="flex items-center gap-1 tabular-nums">
                    <Calendar className="h-3 w-3" />
                    {formatDateIN(t.dueDate)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => void deleteTask(t.id)}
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
