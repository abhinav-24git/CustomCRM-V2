import { useMemo, useState } from 'react';
import { Bell, CheckCircle2, ChevronLeft, ChevronRight, Circle } from 'lucide-react';
import type { CrmRecord, ObjectDefinition, TaskItem } from '@/types/crm';
import {
  buildCalendarEvents,
  getMonthGridDays,
  getWeekGridDays,
  toDateKey,
  type CalendarEvent,
} from '@/lib/calendar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DynamicCalendarView({
  object,
  records,
  tasks,
  onOpenRecord,
  onToggleTask,
}: {
  object: ObjectDefinition;
  records: CrmRecord[];
  tasks: TaskItem[];
  onOpenRecord: (recordId: string) => void;
  onToggleTask: (taskId: string) => Promise<void>;
}) {
  const dateFields = useMemo(
    () => object.fields.filter((f) => f.type === 'date' && !f.hidden),
    [object.fields]
  );

  const [selectedDateField, setSelectedDateField] = useState<string>(
    object.dateFieldKey ?? dateFields[0]?.key ?? ''
  );
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [showTasks, setShowTasks] = useState(true);

  const [todayKey] = useState(() => toDateKey(new Date()));

  const gridDays = useMemo(() => {
    return mode === 'month'
      ? getMonthGridDays(cursorDate.getFullYear(), cursorDate.getMonth())
      : getWeekGridDays(cursorDate);
  }, [mode, cursorDate]);

  const eventsByDate = useMemo(() => {
    const events = buildCalendarEvents({
      object,
      records,
      tasks,
      dateFieldKey: selectedDateField || undefined,
      includeTasks: showTasks,
    });
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.dateKey) ?? [];
      list.push(ev);
      map.set(ev.dateKey, list);
    }
    return map;
  }, [object, records, tasks, selectedDateField, showTasks]);

  const handlePrev = () => {
    setCursorDate((prev) =>
      mode === 'month'
        ? new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
        : new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() - 7)
    );
  };

  const handleNext = () => {
    setCursorDate((prev) =>
      mode === 'month'
        ? new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
        : new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 7)
    );
  };

  const headerLabel = useMemo(() => {
    if (mode === 'month') {
      return cursorDate.toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
      });
    }
    const start = gridDays[0].date;
    const end = gridDays[6].date;
    return `${start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} – ${end.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`;
  }, [mode, cursorDate, gridDays]);

  return (
    <div className="space-y-3">
      {/* Calendar Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-md border">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handlePrev}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={() => setCursorDate(new Date())}
            >
              Today
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleNext}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <h2 className="text-sm font-semibold ml-1">{headerLabel}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dateFields.length > 0 && (
            <Select
              value={selectedDateField || '__none__'}
              onValueChange={(v) => setSelectedDateField(!v || v === '__none__' ? '' : v)}
            >
              <SelectTrigger className="h-8 w-44 text-xs">
                <SelectValue placeholder="Date field" />
              </SelectTrigger>
              <SelectContent>
                {dateFields.map((f) => (
                  <SelectItem key={f.id} value={f.key}>
                    Date: {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Button
            variant={showTasks ? 'secondary' : 'outline'}
            size="sm"
            className="h-8 text-xs"
            onClick={() => setShowTasks((s) => !s)}
          >
            Tasks &amp; reminders
          </Button>

          <div className="inline-flex rounded-md border p-0.5 bg-muted/30">
            <Button
              size="sm"
              variant={mode === 'month' ? 'secondary' : 'ghost'}
              className="h-7 px-2.5 text-xs"
              onClick={() => setMode('month')}
            >
              Month
            </Button>
            <Button
              size="sm"
              variant={mode === 'week' ? 'secondary' : 'ghost'}
              className="h-7 px-2.5 text-xs"
              onClick={() => setMode('week')}
            >
              Week
            </Button>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="rounded-md border overflow-hidden">
        <div className="grid grid-cols-7 border-b bg-muted/30">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2 py-1.5 text-[11px] font-medium text-muted-foreground border-r last:border-r-0"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {gridDays.map((cell) => {
            const dayEvents = eventsByDate.get(cell.dateKey) ?? [];
            const isToday = cell.dateKey === todayKey;

            return (
              <div
                key={cell.dateKey}
                className={`border-r border-b last:border-r-0 p-1.5 space-y-1 ${
                  mode === 'week' ? 'min-h-[260px]' : 'min-h-[104px]'
                } ${cell.inMonth ? 'bg-background' : 'bg-muted/15 text-muted-foreground'}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-full ${
                      isToday
                        ? 'bg-primary text-primary-foreground font-semibold'
                        : 'font-medium'
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {dayEvents.length > 0 && (
                    <Badge variant="outline" className="text-[9px] h-4 px-1 font-normal">
                      {dayEvents.length}
                    </Badge>
                  )}
                </div>

                <div className="space-y-1">
                  {dayEvents.slice(0, mode === 'week' ? 12 : 3).map((ev) => {
                    if (ev.kind === 'record') {
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => ev.recordId && onOpenRecord(ev.recordId)}
                          className="w-full text-left truncate rounded border bg-card px-1.5 py-0.5 text-[11px] font-medium hover:bg-accent transition-colors"
                          title={ev.title}
                        >
                          {ev.title}
                        </button>
                      );
                    }
                    if (ev.kind === 'reminder') {
                      return (
                        <div
                          key={ev.id}
                          className="flex items-center gap-1 truncate rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[11px]"
                          title={ev.title}
                        >
                          <Bell className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">{ev.title}</span>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => ev.taskId && void onToggleTask(ev.taskId)}
                        className={`w-full flex items-center gap-1 text-left truncate rounded bg-muted/60 px-1.5 py-0.5 text-[11px] hover:bg-muted transition-colors ${
                          ev.completed ? 'line-through text-muted-foreground' : ''
                        }`}
                        title={ev.title}
                      >
                        {ev.completed ? (
                          <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="h-2.5 w-2.5 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate">{ev.title}</span>
                      </button>
                    );
                  })}
                  {mode === 'month' && dayEvents.length > 3 && (
                    <p className="text-[10px] text-muted-foreground px-1">
                      +{dayEvents.length - 3} more
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
