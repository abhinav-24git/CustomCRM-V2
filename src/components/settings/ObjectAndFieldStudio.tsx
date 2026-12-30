import { useMemo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import {
  AVAILABLE_FIELD_TYPES,
  AVAILABLE_OBJECT_ICONS,
  assessFieldTypeChange,
  convertRecordFieldValues,
  createCustomObjectDefinition,
  generateUniqueFieldKey,
  reorderById,
} from '@/lib/customization';
import { generateId, slugifyKey } from '@/lib/formatters';
import type {
  DependencyReport,
  FieldDefinition,
  FieldType,
  ObjectDefinition,
  SelectOption,
} from '@/types/crm';
import { DynamicIcon } from '@/components/DynamicIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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

function SortableFieldRow({
  field,
  isPrimary,
  onEdit,
  onToggleHidden,
  onDelete,
}: {
  field: FieldDefinition;
  isPrimary: boolean;
  onEdit: () => void;
  onToggleHidden: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: field.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between gap-3 rounded-md border bg-card px-3 py-2 text-sm"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="text-muted-foreground hover:text-foreground cursor-grab active:cursor-grabbing"
          title="Drag to reorder"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`font-medium truncate ${field.hidden ? 'line-through text-muted-foreground' : ''}`}>
              {field.label}
            </span>
            {isPrimary && (
              <Badge variant="secondary" className="text-[10px] font-normal gap-1">
                <Lock className="h-2.5 w-2.5" />
                Primary
              </Badge>
            )}
            {field.required && !isPrimary && (
              <Badge variant="outline" className="text-[10px] font-normal">
                Required
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {AVAILABLE_FIELD_TYPES.find((t) => t.value === field.type)?.label ?? field.type}
            {' • '}
            key: <code className="text-[10px]">{field.key}</code>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit} title="Edit field">
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        {!isPrimary && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onToggleHidden}
              title={field.hidden ? 'Show field' : 'Hide field'}
            >
              {field.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
              onClick={onDelete}
              title="Delete field"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export function ObjectAndFieldStudio() {
  const {
    activeBundle,
    upsertObject,
    reorderObjects,
    updateRecord,
    getObjectDependencies,
    deleteObject,
    getFieldDependencies,
    deleteField,
  } = useCrmStore();

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const objects = useMemo(
    () => [...(activeBundle?.objects ?? [])].sort((a, b) => a.navOrder - b.navOrder),
    [activeBundle?.objects]
  );

  const [selectedObjId, setSelectedObjId] = useState<string>(objects[0]?.id ?? '');
  const selectedObj = objects.find((o) => o.id === selectedObjId) ?? objects[0];

  // Create Object Modal
  const [newObjOpen, setNewObjOpen] = useState(false);
  const [newObjSingular, setNewObjSingular] = useState('');
  const [newObjPlural, setNewObjPlural] = useState('');
  const [newObjIcon, setNewObjIcon] = useState<string>('Package');
  const [newObjPipeline, setNewObjPipeline] = useState(false);

  // Add / Edit Field Modal
  const [fieldDialogOpen, setFieldDialogOpen] = useState(false);
  const [editingField, setEditingField] = useState<FieldDefinition | null>(null);
  const [fldLabel, setFldLabel] = useState('');
  const [fldType, setFldType] = useState<FieldType>('text');
  const [fldRequired, setFldRequired] = useState(false);
  const [fldShowTable, setFldShowTable] = useState(true);
  const [fldShowDetail, setFldShowDetail] = useState(true);
  const [fldShowForm, setFldShowForm] = useState(true);
  const [fldRelationTarget, setFldRelationTarget] = useState('');
  const [fldOptionsText, setFldOptionsText] = useState('');
  const [typeError, setTypeError] = useState('');

  // Dependency Confirmation Dialog
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'object' | 'field';
    title: string;
    objectId: string;
    fieldKey?: string;
    report: DependencyReport;
  } | null>(null);

  if (!activeBundle) return null;

  const objectRecords = selectedObj
    ? activeBundle.records.filter((r) => r.objectId === selectedObj.id)
    : [];

  const handleCreateObject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObjSingular.trim()) return;
    const plural = newObjPlural.trim() || `${newObjSingular.trim()}s`;
    const created = createCustomObjectDefinition({
      workspaceId: activeBundle.workspace.id,
      singularName: newObjSingular,
      pluralName: plural,
      icon: newObjIcon,
      navOrder: objects.length,
      hasPipeline: newObjPipeline,
    });
    await upsertObject(created);
    setSelectedObjId(created.id);
    setNewObjSingular('');
    setNewObjPlural('');
    setNewObjPipeline(false);
    setNewObjOpen(false);
  };

  const openAddField = () => {
    setEditingField(null);
    setFldLabel('');
    setFldType('text');
    setFldRequired(false);
    setFldShowTable(true);
    setFldShowDetail(true);
    setFldShowForm(true);
    setFldRelationTarget(objects.find((o) => o.id !== selectedObj?.id)?.id ?? '');
    setFldOptionsText('');
    setTypeError('');
    setFieldDialogOpen(true);
  };

  const openEditField = (field: FieldDefinition) => {
    setEditingField(field);
    setFldLabel(field.label);
    setFldType(field.type);
    setFldRequired(Boolean(field.required));
    setFldShowTable(field.showInTable !== false);
    setFldShowDetail(field.showInDetail !== false);
    setFldShowForm(field.showInCreateForm !== false);
    setFldRelationTarget(field.relationObjectId ?? '');
    setFldOptionsText((field.options ?? []).map((o) => o.label).join(', '));
    setTypeError('');
    setFieldDialogOpen(true);
  };

  const handleSaveField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedObj || !fldLabel.trim()) return;
    setTypeError('');

    let options: SelectOption[] | undefined;
    if (fldType === 'select' || fldType === 'multi_select') {
      const labels = fldOptionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const colors = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#64748b'];
      options = labels.map((label, idx) => ({
        id: slugifyKey(label),
        label,
        color: colors[idx % colors.length],
      }));
    }

    if (editingField) {
      // Check field type change safety
      if (editingField.type !== fldType) {
        const assessment = assessFieldTypeChange(editingField, fldType, objectRecords);
        if (!assessment.safe) {
          setTypeError(assessment.message);
          return;
        }
        // Safely convert existing values
        const converted = convertRecordFieldValues(objectRecords, editingField.key, fldType);
        for (const rec of converted) {
          await updateRecord(rec.id, { data: rec.data });
        }
      }

      // Preserve stable internal key even when label changes
      const updatedFields = selectedObj.fields.map((f) =>
        f.id === editingField.id
          ? {
              ...f,
              label: fldLabel.trim(),
              type: fldType,
              required: editingField.key === selectedObj.primaryFieldKey ? true : fldRequired,
              showInTable: fldShowTable,
              showInDetail: fldShowDetail,
              showInCreateForm: fldShowForm,
              relationObjectId: fldType === 'relation' ? fldRelationTarget : undefined,
              options: fldType === 'select' || fldType === 'multi_select' ? options : undefined,
            }
          : f
      );
      await upsertObject({ ...selectedObj, fields: updatedFields });
    } else {
      const key = generateUniqueFieldKey(fldLabel, selectedObj.fields);
      const newField: FieldDefinition = {
        id: generateId('fld'),
        key,
        label: fldLabel.trim(),
        type: fldType,
        required: fldRequired,
        showInTable: fldShowTable,
        showInDetail: fldShowDetail,
        showInCreateForm: fldShowForm,
        order: selectedObj.fields.length,
        relationObjectId: fldType === 'relation' ? fldRelationTarget : undefined,
        options,
      };
      await upsertObject({ ...selectedObj, fields: [...selectedObj.fields, newField] });
    }

    setFieldDialogOpen(false);
  };

  const handleFieldDragEnd = async (event: DragEndEvent) => {
    if (!selectedObj || !event.over || event.active.id === event.over.id) return;
    const sorted = [...selectedObj.fields].sort((a, b) => a.order - b.order);
    const reordered = reorderById(sorted, String(event.active.id), String(event.over.id)).map(
      (f, idx) => ({ ...f, order: idx })
    );
    await upsertObject({ ...selectedObj, fields: reordered });
  };

  const handleMoveObject = async (obj: ObjectDefinition, dir: -1 | 1) => {
    const idx = objects.findIndex((o) => o.id === obj.id);
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= objects.length) return;
    const copy = [...objects];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    await reorderObjects(copy.map((o) => o.id));
  };

  const promptDeleteObject = async (obj: ObjectDefinition) => {
    const report = await getObjectDependencies(obj.id);
    setDeleteConfirm({
      kind: 'object',
      title: `Delete "${obj.pluralName}"?`,
      objectId: obj.id,
      report,
    });
  };

  const promptDeleteField = async (field: FieldDefinition) => {
    if (!selectedObj) return;
    const report = await getFieldDependencies(selectedObj.id, field.key);
    setDeleteConfirm({
      kind: 'field',
      title: `Delete field "${field.label}"?`,
      objectId: selectedObj.id,
      fieldKey: field.key,
      report,
    });
  };

  const sortedFields = [...(selectedObj?.fields ?? [])].sort((a, b) => a.order - b.order);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Objects List */}
      <Card className="lg:col-span-4 border shadow-none h-fit">
        <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm">Objects</CardTitle>
            <CardDescription className="text-xs">
              Create or manage record types
            </CardDescription>
          </div>
          <Button size="sm" className="h-7 text-xs gap-1" onClick={() => setNewObjOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New object
          </Button>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {objects.map((obj, idx) => {
            const active = selectedObj?.id === obj.id;
            return (
              <div
                key={obj.id}
                onClick={() => setSelectedObjId(obj.id)}
                className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${
                  active ? 'bg-accent border-foreground/20' : 'hover:bg-accent/40'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <DynamicIcon name={obj.icon} className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className={`text-xs font-medium truncate ${obj.hidden ? 'line-through text-muted-foreground' : ''}`}>
                      {obj.pluralName}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {obj.fields.length} fields
                      {obj.isSystem ? ' • Core' : ' • Custom'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-xs"
                    disabled={idx === 0}
                    onClick={() => void handleMoveObject(obj, -1)}
                    title="Move up"
                  >
                    ↑
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-xs"
                    disabled={idx === objects.length - 1}
                    onClick={() => void handleMoveObject(obj, 1)}
                    title="Move down"
                  >
                    ↓
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => void upsertObject({ ...obj, hidden: !obj.hidden })}
                    title={obj.hidden ? 'Show in sidebar' : 'Hide from sidebar'}
                  >
                    {obj.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </Button>
                  {objects.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-destructive"
                      onClick={() => void promptDeleteObject(obj)}
                      title="Delete object"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Right: Field Studio */}
      <Card className="lg:col-span-8 border shadow-none">
        <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm">
              Fields for {selectedObj?.pluralName ?? 'Object'}
            </CardTitle>
            <CardDescription className="text-xs">
              Drag to reorder. Internal field keys stay stable when labels are renamed.
            </CardDescription>
          </div>
          {selectedObj && (
            <Button size="sm" className="h-7 text-xs gap-1" onClick={openAddField}>
              <Plus className="h-3.5 w-3.5" />
              Add field
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {selectedObj ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleFieldDragEnd}
            >
              <SortableContext
                items={sortedFields.map((f) => f.id)}
                strategy={verticalListSortingStrategy}
              >
                {sortedFields.map((f) => (
                  <SortableFieldRow
                    key={f.id}
                    field={f}
                    isPrimary={f.key === selectedObj.primaryFieldKey}
                    onEdit={() => openEditField(f)}
                    onToggleHidden={() => {
                      const next = selectedObj.fields.map((fld) =>
                        fld.id === f.id ? { ...fld, hidden: !fld.hidden } : fld
                      );
                      void upsertObject({ ...selectedObj, fields: next });
                    }}
                    onDelete={() => void promptDeleteField(f)}
                  />
                ))}
              </SortableContext>
            </DndContext>
          ) : (
            <p className="text-xs text-muted-foreground py-8 text-center">
              Select an object to manage its fields.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Create Object Dialog */}
      <Dialog open={newObjOpen} onOpenChange={setNewObjOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create custom object</DialogTitle>
            <DialogDescription>
              Define a new record type (e.g. Vehicle, Student, Property). It immediately works in Table, Kanban, and Calendar views.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateObject} className="space-y-3.5 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Singular name</Label>
                <Input
                  placeholder="e.g. Vehicle"
                  value={newObjSingular}
                  onChange={(e) => setNewObjSingular(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Plural name</Label>
                <Input
                  placeholder="e.g. Vehicles"
                  value={newObjPlural}
                  onChange={(e) => setNewObjPlural(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Icon</Label>
              <div className="flex flex-wrap gap-1.5">
                {AVAILABLE_OBJECT_ICONS.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => setNewObjIcon(icon)}
                    className={`p-2 rounded-md border transition-colors ${
                      newObjIcon === icon ? 'bg-accent border-foreground' : 'hover:bg-accent/40'
                    }`}
                  >
                    <DynamicIcon name={icon} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <p className="text-xs font-medium">Include pipeline / Kanban board</p>
                <p className="text-[11px] text-muted-foreground">
                  Adds a Stage field with default stages
                </p>
              </div>
              <Switch checked={newObjPipeline} onCheckedChange={setNewObjPipeline} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewObjOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create object</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Field Dialog */}
      <Dialog open={fieldDialogOpen} onOpenChange={setFieldDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingField ? 'Edit field' : 'Add field'}</DialogTitle>
            <DialogDescription>
              {editingField
                ? `Internal key "${editingField.key}" remains unchanged when renaming.`
                : `Add a new field to ${selectedObj?.pluralName}.`}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveField} className="space-y-3.5 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Display label</Label>
              <Input
                placeholder="e.g. Registration Number"
                value={fldLabel}
                onChange={(e) => setFldLabel(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Field type</Label>
              <Select
                value={fldType}
                onValueChange={(v) => {
                  if (v) setFldType(v as FieldType);
                  setTypeError('');
                }}
                disabled={editingField?.key === selectedObj?.primaryFieldKey}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_FIELD_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {fldType === 'relation' && (
              <div className="space-y-1.5">
                <Label className="text-xs">Link to object</Label>
                <Select
                  value={fldRelationTarget}
                  onValueChange={(v) => v && setFldRelationTarget(v)}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Choose target object" />
                  </SelectTrigger>
                  <SelectContent>
                    {objects
                      .filter((o) => o.id !== selectedObj?.id)
                      .map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.pluralName}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(fldType === 'select' || fldType === 'multi_select') && (
              <div className="space-y-1.5">
                <Label className="text-xs">Options (comma-separated)</Label>
                <Input
                  placeholder="e.g. Active, Pending, Closed"
                  value={fldOptionsText}
                  onChange={(e) => setFldOptionsText(e.target.value)}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <label className="flex items-center gap-2">
                <Checkbox checked={fldRequired} onCheckedChange={(c) => setFldRequired(Boolean(c))} />
                Required
              </label>
              <label className="flex items-center gap-2">
                <Checkbox checked={fldShowTable} onCheckedChange={(c) => setFldShowTable(Boolean(c))} />
                Show in table
              </label>
              <label className="flex items-center gap-2">
                <Checkbox checked={fldShowDetail} onCheckedChange={(c) => setFldShowDetail(Boolean(c))} />
                Show in detail panel
              </label>
              <label className="flex items-center gap-2">
                <Checkbox checked={fldShowForm} onCheckedChange={(c) => setFldShowForm(Boolean(c))} />
                Show in create form
              </label>
            </div>

            {typeError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive flex gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{typeError}</span>
              </div>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFieldDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save field</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dependency Warning Confirmation Dialog */}
      <Dialog open={Boolean(deleteConfirm)} onOpenChange={(o) => !o && setDeleteConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              {deleteConfirm?.title}
            </DialogTitle>
            <DialogDescription>
              Please review the impact before confirming deletion.
            </DialogDescription>
          </DialogHeader>
          {deleteConfirm && (
            <div className="space-y-2 py-2 text-xs">
              {deleteConfirm.report.warnings.length === 0 ? (
                <p className="text-muted-foreground">No dependent records or views found.</p>
              ) : (
                <ul className="list-disc pl-4 space-y-1 text-amber-700 dark:text-amber-300">
                  {deleteConfirm.report.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!deleteConfirm) return;
                if (deleteConfirm.kind === 'object') {
                  await deleteObject(deleteConfirm.objectId);
                  setSelectedObjId(objects.find((o) => o.id !== deleteConfirm.objectId)?.id ?? '');
                } else if (deleteConfirm.fieldKey) {
                  await deleteField(deleteConfirm.objectId, deleteConfirm.fieldKey);
                }
                setDeleteConfirm(null);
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
