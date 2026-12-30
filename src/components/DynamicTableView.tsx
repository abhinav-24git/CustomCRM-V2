import { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Columns3,
  Download,
  Filter,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  CrmRecord,
  FieldDefinition,
  ObjectDefinition,
  SavedView,
  ViewFilter,
} from '@/types/crm';
import { applyFilters } from '@/lib/rulesEngine';
import { exportRecordsToCsv, parseCsvWithValidation, type CsvImportError } from '@/lib/csv';
import { DynamicFieldDisplay, DynamicFieldInput } from '@/components/DynamicFieldControl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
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
import { Textarea } from '@/components/ui/textarea';

export function DynamicTableView({
  object,
  records,
  allRecords,
  activeView,
  onOpenRecord,
  onOpenCreate,
  onUpdateRecord,
  onDeleteRecord,
  onImportRows,
  onSaveView,
}: {
  object: ObjectDefinition;
  records: CrmRecord[];
  allRecords: CrmRecord[];
  activeView?: SavedView;
  onOpenRecord: (recordId: string) => void;
  onOpenCreate: () => void;
  onUpdateRecord: (recordId: string, patch: Partial<CrmRecord>) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onImportRows: (rows: Record<string, unknown>[]) => Promise<void>;
  onSaveView: (patch: Partial<SavedView>) => void;
}) {
  const allFields = useMemo(
    () => [...object.fields].filter((f) => !f.hidden).sort((a, b) => a.order - b.order),
    [object.fields]
  );

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<ViewFilter[]>(activeView?.filters ?? []);
  const [groupByKey, setGroupByKey] = useState<string>(activeView?.groupByFieldKey ?? '');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [visibleKeys, setVisibleKeys] = useState<string[]>(
    activeView?.visibleFieldKeys ??
      allFields.filter((f) => f.showInTable !== false).map((f) => f.key)
  );
  const [sorting, setSorting] = useState<SortingState>(
    activeView?.sortBy
      ? [{ id: activeView.sortBy.fieldKey, desc: activeView.sortBy.direction === 'desc' }]
      : []
  );

  // Inline cell editing
  const [editingCell, setEditingCell] = useState<{
    recordId: string;
    fieldKey: string;
    value: unknown;
  } | null>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<CrmRecord | null>(null);

  // CSV Import dialog
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importErrors, setImportErrors] = useState<CsvImportError[]>([]);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  // Filter draft
  const [draftFieldKey, setDraftFieldKey] = useState(allFields[0]?.key ?? 'name');
  const [draftOp, setDraftOp] = useState<ViewFilter['operator']>('contains');
  const [draftVal, setDraftVal] = useState('');

  const filteredRecords = useMemo(() => {
    let list = applyFilters(records, filters);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((rec) =>
        Object.values(rec.data).some((v) => String(v ?? '').toLowerCase().includes(q))
      );
    }
    return list;
  }, [records, filters, search]);

  const visibleFields = useMemo(
    () => allFields.filter((f) => visibleKeys.includes(f.key)),
    [allFields, visibleKeys]
  );

  const commitInlineEdit = async () => {
    if (!editingCell) return;
    const rec = records.find((r) => r.id === editingCell.recordId);
    if (rec) {
      await onUpdateRecord(rec.id, {
        data: { ...rec.data, [editingCell.fieldKey]: editingCell.value },
      });
    }
    setEditingCell(null);
  };

  const columns = useMemo<ColumnDef<CrmRecord>[]>(() => {
    const fieldCols: ColumnDef<CrmRecord>[] = visibleFields.map((field: FieldDefinition) => ({
      id: field.key,
      accessorFn: (row) => row.data[field.key] ?? '',
      header: ({ column }) => (
        <button
          type="button"
          className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          <span>{field.label}</span>
          <ArrowUpDown className="h-3 w-3 opacity-60" />
        </button>
      ),
      cell: ({ row }) => {
        const rec = row.original;
        const isEditing =
          editingCell?.recordId === rec.id && editingCell?.fieldKey === field.key;

        if (isEditing) {
          return (
            <div
              className="flex items-center gap-1 min-w-[140px]"
              onClick={(e) => e.stopPropagation()}
            >
              <DynamicFieldInput
                field={field}
                value={editingCell.value}
                onChange={(val) =>
                  setEditingCell((prev) => (prev ? { ...prev, value: val } : null))
                }
                allRecords={allRecords}
                compact
              />
              <Button size="sm" className="h-7 px-2 text-xs" onClick={commitInlineEdit}>
                Save
              </Button>
            </div>
          );
        }

        const val = rec.data[field.key];
        const isPrimary = field.key === object.primaryFieldKey;

        return (
          <div className="group/cell flex items-center justify-between gap-2 min-w-[100px]">
            <div
              className={`truncate ${isPrimary ? 'font-medium text-foreground' : ''}`}
              onClick={() => {
                if (isPrimary) onOpenRecord(rec.id);
              }}
            >
              <DynamicFieldDisplay field={field} value={val} allRecords={allRecords} />
            </div>
            <button
              type="button"
              title={`Edit ${field.label}`}
              className="opacity-0 group-hover/cell:opacity-100 p-1 rounded hover:bg-muted text-muted-foreground transition-opacity"
              onClick={(e) => {
                e.stopPropagation();
                setEditingCell({ recordId: rec.id, fieldKey: field.key, value: val });
              }}
            >
              <Pencil className="h-3 w-3" />
            </button>
          </div>
        );
      },
    }));

    fieldCols.push({
      id: '_actions',
      header: () => null,
      cell: ({ row }) => {
        const rec = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger className="p-1 rounded hover:bg-muted text-muted-foreground">
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onOpenRecord(rec.id)}>
                Open details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setDeleteTarget(rec)}
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    });

    return fieldCols;
  }, [visibleFields, editingCell, allRecords, object.primaryFieldKey, onOpenRecord]);

  const table = useReactTable({
    data: filteredRecords,
    columns,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      setSorting(next);
      onSaveView({
        sortBy: next[0]
          ? { fieldKey: next[0].id, direction: next[0].desc ? 'desc' : 'asc' }
          : undefined,
      });
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 15 } },
  });

  // Grouping logic on sorted rows
  const groupedRows = useMemo(() => {
    const rows = table.getRowModel().rows;
    if (!groupByKey) return null;
    const field = allFields.find((f) => f.key === groupByKey);
    const groups = new Map<string, typeof rows>();

    for (const row of rows) {
      const raw = row.original.data[groupByKey];
      let label = 'Unassigned';
      if (raw !== undefined && raw !== null && raw !== '') {
        if (field?.type === 'select') {
          label = field.options?.find((o) => o.id === String(raw))?.label ?? String(raw);
        } else if (field?.type === 'relation') {
          const target = allRecords.find((r) => r.id === String(raw));
          label = target ? String(target.data.name ?? target.id) : String(raw);
        } else if (field?.type === 'checkbox') {
          label = raw ? 'Yes' : 'No';
        } else {
          label = String(raw);
        }
      }
      const list = groups.get(label) ?? [];
      list.push(row);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [table.getRowModel().rows, groupByKey, allFields, allRecords]);

  const handleAddFilter = () => {
    const next: ViewFilter[] = [
      ...filters,
      { fieldKey: draftFieldKey, operator: draftOp, value: draftVal },
    ];
    setFilters(next);
    onSaveView({ filters: next });
    setDraftVal('');
  };

  const handleRemoveFilter = (idx: number) => {
    const next = filters.filter((_, i) => i !== idx);
    setFilters(next);
    onSaveView({ filters: next });
  };

  const handleToggleColumn = (key: string) => {
    const next = visibleKeys.includes(key)
      ? visibleKeys.filter((k) => k !== key)
      : [...visibleKeys, key];
    if (next.length === 0) return;
    setVisibleKeys(next);
    onSaveView({ visibleFieldKeys: next });
  };

  const handleExportCsv = () => {
    const csv = exportRecordsToCsv(object, filteredRecords, allRecords, visibleKeys);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${object.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunCsvImport = async () => {
    setImportErrors([]);
    setImportedCount(null);
    const result = parseCsvWithValidation(csvText, object);
    if (result.errors.length > 0) {
      setImportErrors(result.errors);
    }
    if (result.validRows.length > 0) {
      await onImportRows(result.validRows);
      setImportedCount(result.validRows.length);
      if (result.errors.length === 0) {
        setCsvText('');
        setImportOpen(false);
      }
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
            <Input
              className="h-8 w-52 pl-8 text-xs"
              placeholder={`Search ${object.pluralName.toLowerCase()}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Filter Popover */}
          <Popover>
            <PopoverTrigger className="inline-flex items-center justify-center rounded-md border border-input bg-background px-2.5 h-8 text-xs font-medium gap-1.5 hover:bg-accent">
              <Filter className="h-3.5 w-3.5" />
              Filter
              {filters.length > 0 && (
                <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                  {filters.length}
                </Badge>
              )}
            </PopoverTrigger>
            <PopoverContent className="w-80 space-y-3" align="start">
              <p className="text-xs font-medium">Add filter</p>
              <div className="grid grid-cols-2 gap-2">
                <Select value={draftFieldKey} onValueChange={(v) => v && setDraftFieldKey(v)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {allFields.map((f) => (
                      <SelectItem key={f.id} value={f.key}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={draftOp}
                  onValueChange={(v) => setDraftOp(v as ViewFilter['operator'])}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="contains">Contains</SelectItem>
                    <SelectItem value="equals">Equals</SelectItem>
                    <SelectItem value="not_equals">Not equals</SelectItem>
                    <SelectItem value="gt">Greater than</SelectItem>
                    <SelectItem value="lt">Less than</SelectItem>
                    <SelectItem value="is_empty">Is empty</SelectItem>
                    <SelectItem value="is_not_empty">Is not empty</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {draftOp !== 'is_empty' && draftOp !== 'is_not_empty' && (
                <Input
                  className="h-8 text-xs"
                  placeholder="Value..."
                  value={draftVal}
                  onChange={(e) => setDraftVal(e.target.value)}
                />
              )}
              <Button size="sm" className="w-full h-7 text-xs" onClick={handleAddFilter}>
                Apply filter
              </Button>
            </PopoverContent>
          </Popover>

          {/* Group By */}
          <Select
            value={groupByKey || '__none__'}
            onValueChange={(v) => {
              const next = !v || v === '__none__' ? '' : v;
              setGroupByKey(next);
              onSaveView({ groupByFieldKey: next || undefined });
            }}
          >
            <SelectTrigger className="h-8 w-36 text-xs">
              <Layers className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder="Group by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">No grouping</SelectItem>
              {allFields
                .filter((f) => ['select', 'text', 'checkbox', 'relation'].includes(f.type))
                .map((f) => (
                  <SelectItem key={f.id} value={f.key}>
                    Group: {f.label}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>

          {/* Column Visibility */}
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center justify-center rounded-md border border-input bg-background px-2.5 h-8 text-xs font-medium hover:bg-accent">
              <Columns3 className="mr-1.5 h-3.5 w-3.5" />
              Columns
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuLabel className="text-xs">Visible columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {allFields.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center gap-2 px-2 py-1.5 text-xs cursor-pointer hover:bg-accent rounded-sm"
                  onClick={() => handleToggleColumn(f.key)}
                >
                  <Checkbox checked={visibleKeys.includes(f.key)} />
                  <span>{f.label}</span>
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Import
          </Button>
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleExportCsv}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export
          </Button>
          <Button size="sm" className="h-8 text-xs" onClick={onOpenCreate}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New {object.singularName}
          </Button>
        </div>
      </div>

      {/* Active Filter Pills */}
      {filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {filters.map((f, idx) => {
            const label = allFields.find((fld) => fld.key === f.fieldKey)?.label ?? f.fieldKey;
            return (
              <Badge key={idx} variant="secondary" className="text-xs font-normal gap-1.5">
                <span>
                  {label} {f.operator} {String(f.value ?? '')}
                </span>
                <button
                  type="button"
                  className="hover:text-destructive"
                  onClick={() => handleRemoveFilter(idx)}
                >
                  ×
                </button>
              </Badge>
            );
          })}
        </div>
      )}

      {/* Table or Empty State */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center space-y-2">
          <p className="text-sm font-medium">
            {records.length === 0
              ? `No ${object.pluralName.toLowerCase()} yet`
              : 'No matching records'}
          </p>
          <p className="text-xs text-muted-foreground">
            {records.length === 0
              ? `Create your first ${object.singularName.toLowerCase()} or import a CSV file.`
              : 'Try adjusting your search or filters.'}
          </p>
          {records.length === 0 && (
            <Button size="sm" className="mt-2" onClick={onOpenCreate}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              New {object.singularName}
            </Button>
          )}
        </div>
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id}>
                  {hg.headers.map((header) => (
                    <TableHead key={header.id} className="h-9 text-xs">
                      {header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {groupedRows
                ? groupedRows.map(([groupLabel, groupRows]) => {
                    const isCollapsed = Boolean(collapsedGroups[groupLabel]);
                    return (
                      <>
                        <TableRow
                          key={`grp_${groupLabel}`}
                          className="bg-muted/40 hover:bg-muted/60 cursor-pointer"
                          onClick={() =>
                            setCollapsedGroups((prev) => ({
                              ...prev,
                              [groupLabel]: !prev[groupLabel],
                            }))
                          }
                        >
                          <TableCell colSpan={columns.length} className="py-1.5 text-xs font-medium">
                            <div className="flex items-center gap-1.5">
                              {isCollapsed ? (
                                <ChevronRight className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                              <span>{groupLabel}</span>
                              <Badge variant="outline" className="text-[10px] font-normal">
                                {groupRows.length}
                              </Badge>
                            </div>
                          </TableCell>
                        </TableRow>
                        {!isCollapsed &&
                          groupRows.map((row) => (
                            <TableRow key={row.id} className="h-10 hover:bg-accent/30">
                              {row.getVisibleCells().map((cell) => (
                                <TableCell key={cell.id} className="py-1.5 text-sm">
                                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}
                      </>
                    );
                  })
                : table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id} className="h-10 hover:bg-accent/30">
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className="py-1.5 text-sm">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination */}
      {table.getPageCount() > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <span>
            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} (
            {filteredRecords.length} records)
          </span>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete {object.singularName}?</DialogTitle>
            <DialogDescription>
              This will permanently delete{' '}
              <strong>
                {String(deleteTarget?.data[object.primaryFieldKey] ?? 'this record')}
              </strong>{' '}
              and its activity history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (deleteTarget) {
                  await onDeleteRecord(deleteTarget.id);
                  setDeleteTarget(null);
                }
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CSV Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Import {object.pluralName} from CSV</DialogTitle>
            <DialogDescription>
              Upload a `.csv` file or paste CSV data. Columns are matched by field name.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} />
            <Textarea
              rows={6}
              className="font-mono text-xs"
              placeholder={`Name,Email,Phone\nAarav Sharma,aarav@example.com,+91 98000 10001`}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            {importedCount !== null && (
              <p className="text-xs text-emerald-600 font-medium">
                Imported {importedCount} valid record(s).
              </p>
            )}
            {importErrors.length > 0 && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 max-h-32 overflow-y-auto space-y-1">
                {importErrors.map((err, i) => (
                  <p key={i} className="text-xs text-destructive">
                    Row {err.rowNumber}: {err.message}
                  </p>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Close
            </Button>
            <Button onClick={handleRunCsvImport} disabled={!csvText.trim()}>
              Validate &amp; Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
