import { useState } from 'react';
import type { CrmRecord, ObjectDefinition } from '@/types/crm';
import { DynamicFieldInput } from '@/components/DynamicFieldControl';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function CreateRecordDialog({
  open,
  onOpenChange,
  object,
  allRecords,
  onCreate,
  defaultValues = {},
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  object: ObjectDefinition;
  allRecords: CrmRecord[];
  onCreate: (data: Record<string, unknown>) => Promise<void>;
  defaultValues?: Record<string, unknown>;
}) {
  const formFields = object.fields
    .filter((f) => !f.hidden && f.showInCreateForm !== false)
    .sort((a, b) => a.order - b.order);

  const [values, setValues] = useState<Record<string, unknown>>(defaultValues);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    for (const f of formFields) {
      if (f.required && (values[f.key] === undefined || values[f.key] === '')) {
        setError(`"${f.label}" is required.`);
        return;
      }
    }
    setSaving(true);
    try {
      await onCreate(values);
      setValues({});
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New {object.singularName}</DialogTitle>
          <DialogDescription>
            Fill in the details below to add a {object.singularName.toLowerCase()}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
          {formFields.map((field) => (
            <div key={field.id} className="space-y-1.5">
              <Label className="text-xs font-medium">
                {field.label}
                {field.required && <span className="text-destructive ml-0.5">*</span>}
              </Label>
              <DynamicFieldInput
                field={field}
                value={values[field.key]}
                onChange={(val) => setValues((prev) => ({ ...prev, [field.key]: val }))}
                allRecords={allRecords}
              />
            </div>
          ))}

          {error && <p className="text-xs text-destructive">{error}</p>}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : `Create ${object.singularName}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
