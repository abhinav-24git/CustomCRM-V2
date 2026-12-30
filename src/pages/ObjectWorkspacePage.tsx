import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bookmark, Calendar, Kanban, Plus, Star, Table2, Trash2 } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { generateId } from '@/lib/formatters';
import type { SavedView, ViewType } from '@/types/crm';
import { DynamicIcon } from '@/components/DynamicIcon';
import { DynamicTableView } from '@/components/DynamicTableView';
import { DynamicKanbanView } from '@/components/DynamicKanbanView';
import { DynamicCalendarView } from '@/components/DynamicCalendarView';
import { CreateRecordDialog } from '@/components/CreateRecordDialog';
import { RecordDetailSheet } from '@/components/RecordDetailSheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function ObjectWorkspacePage() {
  const navigate = useNavigate();
  const { objectId } = useParams<{ objectId: string }>();
  const {
    activeBundle,
    createRecord,
    updateRecord,
    deleteRecord,
    upsertView,
    deleteView,
    updateStages,
    upsertTask,
  } = useCrmStore();

  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaults, setCreateDefaults] = useState<Record<string, unknown>>({});
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewType>('table');
  const [selectedViewId, setSelectedViewId] = useState<string | null>(null);

  const obj = activeBundle?.objects.find((o) => o.id === objectId);

  const objectViews = useMemo(
    () => (activeBundle?.views ?? []).filter((v) => v.objectId === objectId),
    [activeBundle?.views, objectId]
  );

  const activeView = useMemo(() => {
    if (selectedViewId) {
      const found = objectViews.find((v) => v.id === selectedViewId);
      if (found) return found;
    }
    return objectViews.find((v) => v.isDefault) ?? objectViews[0];
  }, [objectViews, selectedViewId]);

  useEffect(() => {
    setSelectedViewId(null);
    setSelectedRecordId(null);
    setViewMode(activeView?.type ?? 'table');
  }, [objectId]);

  if (!activeBundle) return null;

  if (!obj) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        Object not found in this workspace.
      </div>
    );
  }

  const objectRecords = activeBundle.records.filter((r) => r.objectId === obj.id);
  const hasDateField =
    Boolean(obj.dateFieldKey) || obj.fields.some((f) => f.type === 'date' && !f.hidden);

  const handleSaveViewPatch = (patch: Partial<SavedView>) => {
    if (!activeView) return;
    void upsertView({ ...activeView, ...patch });
  };

  const handleCreateSavedView = async () => {
    if (!newViewName.trim()) return;
    const view: SavedView = {
      id: generateId('view'),
      workspaceId: activeBundle.workspace.id,
      objectId: obj.id,
      name: newViewName.trim(),
      type: viewMode,
      filters: activeView?.filters ?? [],
      sortBy: activeView?.sortBy,
      groupByFieldKey: activeView?.groupByFieldKey,
      visibleFieldKeys: activeView?.visibleFieldKeys,
      isDefault: false,
    };
    await upsertView(view);
    setSelectedViewId(view.id);
    setNewViewName('');
    setSaveViewOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Object Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-2.5">
          <DynamicIcon name={obj.icon} className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-lg font-semibold tracking-tight">{obj.pluralName}</h1>
          <Badge variant="secondary" className="text-xs font-normal">
            {objectRecords.length}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-md border p-0.5 bg-muted/30">
            <Button
              size="sm"
              variant={viewMode === 'table' ? 'secondary' : 'ghost'}
              className="h-7 px-2.5 text-xs gap-1.5"
              onClick={() => {
                setViewMode('table');
                handleSaveViewPatch({ type: 'table' });
              }}
            >
              <Table2 className="h-3.5 w-3.5" />
              Table
            </Button>
            {obj.hasPipeline && (
              <Button
                size="sm"
                variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
                className="h-7 px-2.5 text-xs gap-1.5"
                onClick={() => {
                  setViewMode('kanban');
                  handleSaveViewPatch({ type: 'kanban' });
                }}
              >
                <Kanban className="h-3.5 w-3.5" />
                Kanban
              </Button>
            )}
            {hasDateField && (
              <Button
                size="sm"
                variant={viewMode === 'calendar' ? 'secondary' : 'ghost'}
                className="h-7 px-2.5 text-xs gap-1.5"
                onClick={() => {
                  setViewMode('calendar');
                  handleSaveViewPatch({ type: 'calendar' });
                }}
              >
                <Calendar className="h-3.5 w-3.5" />
                Calendar
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Saved Views Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {objectViews.map((v) => {
          const isSelected = activeView?.id === v.id;
          return (
            <div key={v.id} className="inline-flex items-center">
              <Button
                size="sm"
                variant={isSelected ? 'secondary' : 'ghost'}
                className="h-7 text-xs gap-1.5"
                onClick={() => {
                  setSelectedViewId(v.id);
                  setViewMode(v.type);
                }}
              >
                <Bookmark className="h-3 w-3" />
                <span>{v.name}</span>
                {v.isDefault && <Star className="h-2.5 w-2.5 fill-current opacity-70" />}
              </Button>
              {isSelected && !v.isDefault && (
                <button
                  type="button"
                  title="Set as default view"
                  className="p-1 text-muted-foreground hover:text-foreground"
                  onClick={() => void upsertView({ ...v, isDefault: true })}
                >
                  <Star className="h-3 w-3" />
                </button>
              )}
              {isSelected && objectViews.length > 1 && (
                <button
                  type="button"
                  title="Delete view"
                  className="p-1 text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    void deleteView(v.id);
                    setSelectedViewId(null);
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs text-muted-foreground"
          onClick={() => setSaveViewOpen(true)}
        >
          <Plus className="mr-1 h-3 w-3" />
          Save view
        </Button>
      </div>

      {/* Main View Content */}
      {viewMode === 'kanban' && obj.hasPipeline ? (
        <DynamicKanbanView
          object={obj}
          records={objectRecords}
          allRecords={activeBundle.records}
          onOpenRecord={(id) => setSelectedRecordId(id)}
          onMoveRecord={async (recordId, nextData) => {
            await updateRecord(recordId, { data: nextData });
          }}
          onReorderStages={async (stages) => {
            await updateStages(obj.id, stages);
          }}
          onAddInStage={(stageId) => {
            setCreateDefaults(
              obj.pipelineFieldKey ? { [obj.pipelineFieldKey]: stageId } : {}
            );
            setCreateOpen(true);
          }}
        />
      ) : viewMode === 'calendar' && hasDateField ? (
        <DynamicCalendarView
          object={obj}
          records={objectRecords}
          tasks={activeBundle.tasks}
          onOpenRecord={(id) => setSelectedRecordId(id)}
          onToggleTask={async (taskId) => {
            const task = activeBundle.tasks.find((t) => t.id === taskId);
            if (task) {
              await upsertTask({ ...task, completed: !task.completed });
            }
          }}
        />
      ) : (
        <DynamicTableView
          key={`${obj.id}_${activeView?.id ?? 'default'}`}
          object={obj}
          records={objectRecords}
          allRecords={activeBundle.records}
          activeView={activeView}
          onOpenRecord={(id) => setSelectedRecordId(id)}
          onOpenCreate={() => {
            setCreateDefaults({});
            setCreateOpen(true);
          }}
          onUpdateRecord={updateRecord}
          onDeleteRecord={deleteRecord}
          onImportRows={async (rows) => {
            for (const row of rows) {
              await createRecord(obj.id, row);
            }
          }}
          onSaveView={handleSaveViewPatch}
        />
      )}

      {/* Create Record Dialog */}
      <CreateRecordDialog
        key={JSON.stringify(createDefaults)}
        open={createOpen}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o) setCreateDefaults({});
        }}
        object={obj}
        allRecords={activeBundle.records}
        defaultValues={createDefaults}
        onCreate={async (data) => {
          await createRecord(obj.id, data);
        }}
      />

      {/* Save View Dialog */}
      <Dialog open={saveViewOpen} onOpenChange={setSaveViewOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-sm">Save current view</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="e.g. High Value Deals"
            value={newViewName}
            onChange={(e) => setNewViewName(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSaveViewOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleCreateSavedView}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Detail Side Panel */}
      <RecordDetailSheet
        recordId={selectedRecordId}
        object={obj}
        onClose={() => setSelectedRecordId(null)}
        onSelectRecord={(targetObjId, targetRecId) => {
          if (targetObjId !== obj.id) {
            navigate(`/app/objects/${targetObjId}`);
          }
          setTimeout(() => setSelectedRecordId(targetRecId), 50);
        }}
      />
    </div>
  );
}
