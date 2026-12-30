import { describe, it, expect } from 'vitest';
import { createTemplateWorkspaceBundle } from '@/data/templates';
import {
  buildCalendarEvents,
  getMonthGridDays,
  getWeekGridDays,
} from '@/lib/calendar';

describe('Phase 3 Sub-stage 4: Calendar View', () => {
  it('generates 42-day month grid and 7-day week grid', () => {
    const monthDays = getMonthGridDays(2027, 0);
    expect(monthDays).toHaveLength(42);
    expect(monthDays.some((d) => d.dateKey === '2027-01-01' && d.inMonth)).toBe(true);

    const weekDays = getWeekGridDays(new Date(2027, 0, 15));
    expect(weekDays).toHaveLength(7);
  });

  it('builds events from configurable date fields, tasks, and reminders', () => {
    const bundle = createTemplateWorkspaceBundle({
      industry: 'real_estate',
      goals: ['operational'],
      teamSize: '2_10',
    });
    const dealsObj = bundle.objects.find((o) => o.slug === 'deals')!;
    const deals = bundle.records.filter((r) => r.objectId === dealsObj.id);

    const tasks = [
      ...bundle.tasks,
      {
        id: 'tsk_rem_1',
        workspaceId: bundle.workspace.id,
        title: 'Site visit reminder',
        dueDate: '2027-01-20',
        reminderAt: '2027-01-19T09:00:00Z',
        completed: false,
        priority: 'high' as const,
        createdAt: new Date().toISOString(),
      },
    ];

    const events = buildCalendarEvents({
      object: dealsObj,
      records: deals,
      tasks,
      dateFieldKey: dealsObj.dateFieldKey,
      includeTasks: true,
    });

    expect(events.some((e) => e.kind === 'record')).toBe(true);
    expect(events.some((e) => e.kind === 'task' && e.dateKey === '2027-01-20')).toBe(true);
    expect(events.some((e) => e.kind === 'reminder' && e.dateKey === '2027-01-19')).toBe(true);

    const noTasks = buildCalendarEvents({
      object: dealsObj,
      records: deals,
      tasks,
      dateFieldKey: dealsObj.dateFieldKey,
      includeTasks: false,
    });
    expect(noTasks.every((e) => e.kind === 'record')).toBe(true);
  });
});
