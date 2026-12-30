import type { CrmRecord, ObjectDefinition, TaskItem } from '@/types/crm';

export interface CalendarEvent {
  id: string;
  kind: 'record' | 'task' | 'reminder';
  title: string;
  dateKey: string; // YYYY-MM-DD
  recordId?: string;
  taskId?: string;
  completed?: boolean;
  priority?: TaskItem['priority'];
}

export function toDateKey(input: string | Date | null | undefined): string | null {
  if (!input) return null;
  if (typeof input === 'string') {
    const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(input);
    if (isoMatch) return isoMatch[1];
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Generates the 42-day (6 week) grid for a given year & 0-indexed month.
 */
export function getMonthGridDays(year: number, month: number): { date: Date; dateKey: string; inMonth: boolean }[] {
  const firstOfMonth = new Date(year, month, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sun
  const start = new Date(year, month, 1 - startDayOfWeek);

  const days: { date: Date; dateKey: string; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    days.push({
      date: d,
      dateKey: toDateKey(d)!,
      inMonth: d.getMonth() === month,
    });
  }
  return days;
}

/**
 * Generates the 7 days (Sun-Sat) for the week containing `anchor`.
 */
export function getWeekGridDays(anchor: Date): { date: Date; dateKey: string; inMonth: boolean }[] {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - anchor.getDay());
  const days: { date: Date; dateKey: string; inMonth: boolean }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    days.push({
      date: d,
      dateKey: toDateKey(d)!,
      inMonth: d.getMonth() === anchor.getMonth(),
    });
  }
  return days;
}

/**
 * Collects calendar events from records (by `dateFieldKey`) and workspace tasks/reminders.
 */
export function buildCalendarEvents(params: {
  object: ObjectDefinition;
  records: CrmRecord[];
  tasks: TaskItem[];
  dateFieldKey?: string;
  includeTasks?: boolean;
}): CalendarEvent[] {
  const { object, records, tasks, dateFieldKey, includeTasks = true } = params;
  const events: CalendarEvent[] = [];

  if (dateFieldKey) {
    for (const rec of records) {
      const key = toDateKey(rec.data[dateFieldKey] as string | undefined);
      if (!key) continue;
      events.push({
        id: `ev_rec_${rec.id}`,
        kind: 'record',
        title: String(rec.data[object.primaryFieldKey] ?? rec.id),
        dateKey: key,
        recordId: rec.id,
      });
    }
  }

  if (includeTasks) {
    for (const task of tasks) {
      const dueKey = toDateKey(task.dueDate);
      if (dueKey) {
        events.push({
          id: `ev_tsk_${task.id}`,
          kind: 'task',
          title: task.title,
          dateKey: dueKey,
          taskId: task.id,
          recordId: task.linkedObjectId === object.id ? task.linkedRecordId : undefined,
          completed: task.completed,
          priority: task.priority,
        });
      }
      if (task.reminderAt) {
        const remKey = toDateKey(task.reminderAt);
        if (remKey && remKey !== dueKey) {
          events.push({
            id: `ev_rem_${task.id}`,
            kind: 'reminder',
            title: `Reminder: ${task.title}`,
            dateKey: remKey,
            taskId: task.id,
            completed: task.completed,
          });
        }
      }
    }
  }

  return events;
}
