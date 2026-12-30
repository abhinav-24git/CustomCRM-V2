import { formatDateIN, formatINR } from '@/lib/formatters';
import type { CrmRecord, FieldDefinition } from '@/types/crm';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function DynamicFieldDisplay({
  field,
  value,
  allRecords,
}: {
  field: FieldDefinition;
  value: unknown;
  allRecords: CrmRecord[];
}) {
  if (value === undefined || value === null || value === '') {
    return <span className="text-muted-foreground/60">—</span>;
  }

  switch (field.type) {
    case 'currency':
      return <span className="tabular-nums font-medium">{formatINR(Number(value))}</span>;
    case 'number':
      return <span className="tabular-nums">{Number(value).toLocaleString('en-IN')}</span>;
    case 'date':
      return <span className="tabular-nums">{formatDateIN(String(value))}</span>;
    case 'checkbox':
      return (
        <Badge variant={value ? 'default' : 'outline'} className="text-[11px] font-normal">
          {value ? 'Yes' : 'No'}
        </Badge>
      );
    case 'select': {
      const opt = field.options?.find((o) => o.id === String(value));
      return (
        <Badge
          variant="outline"
          className="text-xs font-normal"
          style={opt?.color ? { borderColor: opt.color, color: opt.color } : undefined}
        >
          {opt?.label ?? String(value)}
        </Badge>
      );
    }
    case 'multi_select': {
      const arr = Array.isArray(value) ? value : [String(value)];
      return (
        <div className="flex flex-wrap gap-1">
          {arr.map((v) => {
            const opt = field.options?.find((o) => o.id === String(v));
            return (
              <Badge key={String(v)} variant="secondary" className="text-[11px] font-normal">
                {opt?.label ?? String(v)}
              </Badge>
            );
          })}
        </div>
      );
    }
    case 'relation': {
      const target = allRecords.find((r) => r.id === String(value));
      return (
        <span className="text-xs font-medium underline decoration-muted-foreground/40 underline-offset-2">
          {target ? String(target.data.name ?? target.id) : '—'}
        </span>
      );
    }
    case 'email':
      return <span className="text-muted-foreground">{String(value)}</span>;
    case 'phone':
      return <span className="tabular-nums text-muted-foreground">{String(value)}</span>;
    default:
      return <span>{String(value)}</span>;
  }
}

export function DynamicFieldInput({
  field,
  value,
  onChange,
  allRecords,
  compact = false,
}: {
  field: FieldDefinition;
  value: unknown;
  onChange: (nextValue: unknown) => void;
  allRecords: CrmRecord[];
  compact?: boolean;
}) {
  const heightClass = compact ? 'h-8 text-xs' : 'h-9 text-sm';

  switch (field.type) {
    case 'number':
    case 'currency':
      return (
        <Input
          type="number"
          className={heightClass}
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) =>
            onChange(e.target.value === '' ? '' : Number(e.target.value))
          }
          placeholder={field.type === 'currency' ? '₹ Amount' : '0'}
        />
      );

    case 'date':
      return (
        <Input
          type="date"
          className={heightClass}
          value={value ? String(value).slice(0, 10) : ''}
          onChange={(e) => onChange(e.target.value)}
        />
      );

    case 'checkbox':
      return (
        <div className="flex items-center gap-2 py-1">
          <Checkbox
            checked={Boolean(value)}
            onCheckedChange={(checked) => onChange(Boolean(checked))}
          />
          <span className="text-xs text-muted-foreground">
            {value ? 'Yes' : 'No'}
          </span>
        </div>
      );

    case 'select':
      return (
        <Select
          value={value ? String(value) : '__none__'}
          onValueChange={(v) => onChange(v === '__none__' ? '' : v)}
        >
          <SelectTrigger className={heightClass}>
            <SelectValue placeholder={`Select ${field.label}`} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">— None —</SelectItem>
            {(field.options ?? []).map((opt) => (
              <SelectItem key={opt.id} value={opt.id}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case 'multi_select': {
      const selected = Array.isArray(value) ? value.map(String) : [];
      return (
        <div className="flex flex-wrap gap-1.5 rounded-md border p-2">
          {(field.options ?? []).map((opt) => {
            const active = selected.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  const next = active
                    ? selected.filter((id) => id !== opt.id)
                    : [...selected, opt.id];
                  onChange(next);
                }}
                className={`rounded px-2 py-0.5 text-xs border transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-muted/40 text-muted-foreground hover:bg-muted'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          {(field.options ?? []).length === 0 && (
            <span className="text-xs text-muted-foreground">No options configured</span>
          )}
        </div>
      );
    }

    case 'relation': {
      const targetRecords = allRecords.filter(
        (r) => r.objectId === field.relationObjectId
      );
      return (
        <Select
          value={value ? String(value) : '__none__'}
          onValueChange={(v) => onChange(v === '__none__' ? '' : v)}
        >
          <SelectTrigger className={heightClass}>
            <SelectValue placeholder={`Link ${field.label}`} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">— None —</SelectItem>
            {targetRecords.map((rec) => (
              <SelectItem key={rec.id} value={rec.id}>
                {String(rec.data.name ?? rec.id)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    case 'email':
      return (
        <Input
          type="email"
          className={heightClass}
          value={value ? String(value) : ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="name@example.com"
        />
      );

    case 'phone':
      return (
        <Input
          type="tel"
          className={heightClass}
          value={value ? String(value) : ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="+91 98000 00000"
        />
      );

    default:
      return (
        <Input
          type="text"
          className={heightClass}
          value={value ? String(value) : ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.label}
        />
      );
  }
}
