import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus } from 'lucide-react';
import type { CrmRecord, ObjectDefinition, PipelineStage } from '@/types/crm';
import {
  computeStageCurrencyTotal,
  moveRecordToStage,
  reorderPipelineStages,
} from '@/lib/kanban';
import { formatDateIN, formatINR } from '@/lib/formatters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const COL_PREFIX = 'col:';
const CARD_PREFIX = 'card:';

function KanbanCard({
  record,
  object,
  allRecords,
  onOpenRecord,
  isOverlay = false,
}: {
  record: CrmRecord;
  object: ObjectDefinition;
  allRecords: CrmRecord[];
  onOpenRecord: (id: string) => void;
  isOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: `${CARD_PREFIX}${record.id}`,
      data: { type: 'card', recordId: record.id },
      disabled: isOverlay,
    });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      };

  const title = String(record.data[object.primaryFieldKey] ?? record.id);
  const currencyField = object.fields.find((f) => f.type === 'currency' && !f.hidden);
  const dateField =
    object.fields.find((f) => f.key === object.dateFieldKey) ??
    object.fields.find((f) => f.type === 'date' && !f.hidden);
  const relationField = object.fields.find((f) => f.type === 'relation' && !f.hidden);

  const amountVal =
    currencyField && record.data[currencyField.key] !== undefined && record.data[currencyField.key] !== ''
      ? Number(record.data[currencyField.key])
      : null;

  const dateVal =
    dateField && record.data[dateField.key] ? String(record.data[dateField.key]) : null;

  const relatedRec =
    relationField && record.data[relationField.key]
      ? allRecords.find((r) => r.id === String(record.data[relationField.key]))
      : undefined;

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      onClick={() => {
        if (!isDragging && !isOverlay) onOpenRecord(record.id);
      }}
      className={`rounded-md border bg-card p-2.5 space-y-1.5 text-left transition-colors cursor-grab active:cursor-grabbing ${
        isOverlay ? 'shadow-lg ring-1 ring-foreground/10 w-64' : 'hover:border-foreground/30'
      }`}
    >
      <p className="text-sm font-medium leading-snug line-clamp-2">{title}</p>

      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-muted-foreground">
        {amountVal !== null && Number.isFinite(amountVal) && (
          <span className="font-medium text-foreground tabular-nums">
            {formatINR(amountVal)}
          </span>
        )}
        {dateVal && <span className="tabular-nums">{formatDateIN(dateVal)}</span>}
      </div>

      {relatedRec && (
        <p className="text-[11px] text-muted-foreground truncate">
          {String(relatedRec.data.name ?? relatedRec.id)}
        </p>
      )}
    </div>
  );
}

function KanbanColumn({
  stage,
  records,
  object,
  allRecords,
  onOpenRecord,
  onAddInStage,
}: {
  stage: PipelineStage;
  records: CrmRecord[];
  object: ObjectDefinition;
  allRecords: CrmRecord[];
  onOpenRecord: (id: string) => void;
  onAddInStage: (stageId: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `${COL_PREFIX}${stage.id}`,
    data: { type: 'column', stageId: stage.id },
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `${COL_PREFIX}drop:${stage.id}`,
    data: { type: 'column', stageId: stage.id },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const { fieldKey: hasCurrency, total } = computeStageCurrencyTotal(object, records);

  return (
    <div
      ref={setSortableRef}
      style={style}
      className={`w-72 shrink-0 flex flex-col rounded-lg border bg-muted/20 max-h-[calc(100vh-220px)] ${
        isOver ? 'ring-1 ring-foreground/40 bg-accent/20' : ''
      }`}
    >
      {/* Column Header (Drag handle for reordering columns) */}
      <div className="p-2.5 border-b flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="p-0.5 text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing shrink-0"
              title="Drag to reorder stage"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: stage.color }}
            />
            <span className="text-xs font-medium truncate">{stage.label}</span>
          </div>
          <Badge variant="secondary" className="text-[10px] font-normal h-5 px-1.5">
            {records.length}
          </Badge>
        </div>
        {hasCurrency && (
          <p className="text-[11px] text-muted-foreground tabular-nums pl-5">
            {formatINR(total, true)}
          </p>
        )}
      </div>

      {/* Cards Area */}
      <div ref={setDropRef} className="flex-1 p-2 space-y-2 overflow-y-auto min-h-[80px]">
        <SortableContext
          items={records.map((r) => `${CARD_PREFIX}${r.id}`)}
          strategy={horizontalListSortingStrategy}
        >
          {records.map((rec) => (
            <KanbanCard
              key={rec.id}
              record={rec}
              object={object}
              allRecords={allRecords}
              onOpenRecord={onOpenRecord}
            />
          ))}
        </SortableContext>

        {records.length === 0 && (
          <div className="rounded-md border border-dashed py-6 text-center text-[11px] text-muted-foreground">
            Drop records here
          </div>
        )}
      </div>

      {/* Add Card Button */}
      <div className="p-2 border-t">
        <Button
          variant="ghost"
          size="sm"
          className="w-full h-7 text-xs justify-start text-muted-foreground hover:text-foreground"
          onClick={() => onAddInStage(stage.id)}
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Add {object.singularName.toLowerCase()}
        </Button>
      </div>
    </div>
  );
}

export function DynamicKanbanView({
  object,
  records,
  allRecords,
  onOpenRecord,
  onMoveRecord,
  onReorderStages,
  onAddInStage,
}: {
  object: ObjectDefinition;
  records: CrmRecord[];
  allRecords: CrmRecord[];
  onOpenRecord: (id: string) => void;
  onMoveRecord: (recordId: string, nextData: Record<string, unknown>) => Promise<void>;
  onReorderStages: (stages: PipelineStage[]) => Promise<void>;
  onAddInStage: (stageId: string) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const stages = useMemo(
    () => [...(object.stages ?? [])].sort((a, b) => a.order - b.order),
    [object.stages]
  );

  const pipelineKey = object.pipelineFieldKey;

  const groupedByStage = useMemo(() => {
    const map = new Map<string, CrmRecord[]>();
    for (const s of stages) map.set(s.id, []);
    for (const rec of records) {
      const stageId = pipelineKey ? String(rec.data[pipelineKey] ?? '') : '';
      if (map.has(stageId)) {
        map.get(stageId)!.push(rec);
      } else if (stages[0]) {
        map.get(stages[0].id)!.push(rec);
      }
    }
    return map;
  }, [stages, records, pipelineKey]);

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    if (id.startsWith(CARD_PREFIX)) {
      setActiveCardId(id.slice(CARD_PREFIX.length));
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveCardId(null);
    const { active, over } = event;
    if (!over || !pipelineKey) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    // Column reordering
    if (activeId.startsWith(COL_PREFIX) && overId.startsWith(COL_PREFIX)) {
      const fromStageId = activeId.slice(COL_PREFIX.length);
      const rawTo = overId.slice(COL_PREFIX.length);
      const toStageId = rawTo.startsWith('drop:') ? rawTo.slice(5) : rawTo;
      if (fromStageId !== toStageId) {
        const nextStages = reorderPipelineStages(stages, fromStageId, toStageId);
        await onReorderStages(nextStages);
      }
      return;
    }

    // Card moving across stages
    if (activeId.startsWith(CARD_PREFIX)) {
      const recId = activeId.slice(CARD_PREFIX.length);
      const rec = records.find((r) => r.id === recId);
      if (!rec) return;

      let targetStageId: string | null = null;
      if (overId.startsWith(`${COL_PREFIX}drop:`)) {
        targetStageId = overId.slice(`${COL_PREFIX}drop:`.length);
      } else if (overId.startsWith(COL_PREFIX)) {
        targetStageId = overId.slice(COL_PREFIX.length);
      } else if (overId.startsWith(CARD_PREFIX)) {
        const overRecId = overId.slice(CARD_PREFIX.length);
        const overRec = records.find((r) => r.id === overRecId);
        if (overRec) {
          targetStageId = String(overRec.data[pipelineKey] ?? '');
        }
      }

      if (targetStageId && targetStageId !== String(rec.data[pipelineKey] ?? '')) {
        const nextData = moveRecordToStage(rec, pipelineKey, targetStageId);
        await onMoveRecord(rec.id, nextData);
      }
    }
  };

  if (!pipelineKey || stages.length === 0) {
    return (
      <div className="rounded-lg border border-dashed py-16 text-center text-sm text-muted-foreground">
        No pipeline stages configured for {object.pluralName}.
      </div>
    );
  }

  const activeCard = activeCardId
    ? records.find((r) => r.id === activeCardId) ?? null
    : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-3 overflow-x-auto pb-3">
        <SortableContext
          items={stages.map((s) => `${COL_PREFIX}${s.id}`)}
          strategy={horizontalListSortingStrategy}
        >
          {stages.map((stage) => (
            <KanbanColumn
              key={stage.id}
              stage={stage}
              records={groupedByStage.get(stage.id) ?? []}
              object={object}
              allRecords={allRecords}
              onOpenRecord={onOpenRecord}
              onAddInStage={onAddInStage}
            />
          ))}
        </SortableContext>
      </div>

      <DragOverlay>
        {activeCard ? (
          <KanbanCard
            record={activeCard}
            object={object}
            allRecords={allRecords}
            onOpenRecord={() => {}}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
