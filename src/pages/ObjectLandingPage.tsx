import { useParams } from 'react-router-dom';
import { useCrmStore } from '@/store/useCrmStore';
import { DynamicIcon } from '@/components/DynamicIcon';
import { formatDateIN, formatINR } from '@/lib/formatters';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { FieldDefinition } from '@/types/crm';

export function ObjectLandingPage() {
  const { objectId } = useParams<{ objectId: string }>();
  const { activeBundle } = useCrmStore();

  if (!activeBundle) return null;

  const obj = activeBundle.objects.find((o) => o.id === objectId);
  if (!obj) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        Object not found in this workspace.
      </div>
    );
  }

  const records = activeBundle.records.filter((r) => r.objectId === obj.id);
  const visibleFields = obj.fields
    .filter((f) => !f.hidden && f.showInTable !== false)
    .sort((a, b) => a.order - b.order);

  const renderCell = (field: FieldDefinition, val: unknown) => {
    if (val === undefined || val === null || val === '') return '—';
    if (field.type === 'currency') return formatINR(Number(val));
    if (field.type === 'date') return formatDateIN(String(val));
    if (field.type === 'checkbox') return val ? 'Yes' : 'No';
    if (field.type === 'select') {
      const opt = field.options?.find((o) => o.id === String(val));
      return (
        <Badge variant="outline" className="font-normal text-xs">
          {opt?.label ?? String(val)}
        </Badge>
      );
    }
    if (field.type === 'relation') {
      const target = activeBundle.records.find((r) => r.id === String(val));
      return target ? String(target.data.name ?? target.id) : '—';
    }
    return String(val);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="flex items-center gap-2.5">
          <DynamicIcon name={obj.icon} className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-lg font-semibold tracking-tight">{obj.pluralName}</h1>
          <Badge variant="secondary" className="text-xs font-normal">
            {records.length}
          </Badge>
        </div>
        {obj.hasPipeline && (
          <Badge variant="outline" className="text-xs font-normal">
            {obj.stages?.length ?? 0} pipeline stages
          </Badge>
        )}
      </div>

      {records.length === 0 ? (
        <div className="rounded-lg border border-dashed py-16 text-center space-y-1">
          <p className="text-sm font-medium">No {obj.pluralName.toLowerCase()} yet</p>
          <p className="text-xs text-muted-foreground">
            {visibleFields.length} fields configured ({visibleFields.map((f) => f.label).join(', ')}).
          </p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {visibleFields.map((f) => (
                  <TableHead key={f.id} className="text-xs font-medium h-9">
                    {f.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((rec) => (
                <TableRow key={rec.id} className="h-10">
                  {visibleFields.map((f) => (
                    <TableCell key={f.id} className="text-sm py-2">
                      {renderCell(f, rec.data[f.key])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
