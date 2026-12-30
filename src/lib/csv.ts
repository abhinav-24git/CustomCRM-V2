import type { CrmRecord, FieldDefinition, ObjectDefinition } from '@/types/crm';

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = Array.isArray(value) ? value.join('; ') : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsToCsv(
  object: ObjectDefinition,
  records: CrmRecord[],
  allRecords: CrmRecord[],
  visibleFieldKeys?: string[]
): string {
  const fields = object.fields
    .filter((f) => !f.hidden && (!visibleFieldKeys || visibleFieldKeys.includes(f.key)))
    .sort((a, b) => a.order - b.order);

  const header = fields.map((f) => escapeCsvCell(f.label)).join(',');
  const rows = records.map((rec) =>
    fields
      .map((f) => {
        const raw = rec.data[f.key];
        if (f.type === 'relation' && raw) {
          const target = allRecords.find((r) => r.id === String(raw));
          return escapeCsvCell(target ? target.data.name ?? target.id : raw);
        }
        return escapeCsvCell(raw);
      })
      .join(',')
  );

  return [header, ...rows].join('\n');
}

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c !== ''));
}

export interface CsvImportError {
  rowNumber: number;
  message: string;
}

export interface CsvImportResult {
  validRows: Record<string, unknown>[];
  errors: CsvImportError[];
}

export function parseCsvWithValidation(
  csvText: string,
  object: ObjectDefinition
): CsvImportResult {
  const lines = parseCsvLines(csvText);
  if (lines.length < 2) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, message: 'CSV must contain a header row and at least one data row.' }],
    };
  }

  const headers = lines[0];
  const fieldByColIndex: (FieldDefinition | undefined)[] = headers.map((h) => {
    const lower = h.toLowerCase();
    return object.fields.find(
      (f) => f.key.toLowerCase() === lower || f.label.toLowerCase() === lower
    );
  });

  if (fieldByColIndex.every((f) => !f)) {
    return {
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          message: `No matching columns found. Expected headers like: ${object.fields
            .map((f) => f.label)
            .join(', ')}`,
        },
      ],
    };
  }

  const validRows: Record<string, unknown>[] = [];
  const errors: CsvImportError[] = [];

  for (let rIdx = 1; rIdx < lines.length; rIdx++) {
    const rawRow = lines[rIdx];
    const rowNumber = rIdx + 1;
    const recordData: Record<string, unknown> = {};
    const rowErrors: string[] = [];

    fieldByColIndex.forEach((field, cIdx) => {
      if (!field) return;
      const rawVal = rawRow[cIdx] ?? '';
      if (rawVal === '') return;

      if (field.type === 'number' || field.type === 'currency') {
        const cleaned = rawVal.replace(/[₹,\s]/g, '');
        const num = Number(cleaned);
        if (Number.isNaN(num)) {
          rowErrors.push(`"${field.label}" must be a valid number (got "${rawVal}")`);
        } else {
          recordData[field.key] = num;
        }
      } else if (field.type === 'email') {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawVal)) {
          rowErrors.push(`"${field.label}" is not a valid email (got "${rawVal}")`);
        } else {
          recordData[field.key] = rawVal;
        }
      } else if (field.type === 'checkbox') {
        recordData[field.key] = ['true', '1', 'yes', 'y'].includes(rawVal.toLowerCase());
      } else if (field.type === 'select' && field.options?.length) {
        const match = field.options.find(
          (o) =>
            o.id.toLowerCase() === rawVal.toLowerCase() ||
            o.label.toLowerCase() === rawVal.toLowerCase()
        );
        if (!match) {
          rowErrors.push(`"${field.label}" has unknown option "${rawVal}"`);
        } else {
          recordData[field.key] = match.id;
        }
      } else if (field.type === 'date') {
        // Accept YYYY-MM-DD or DD/MM/YYYY
        const ddmmyyyy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(rawVal);
        if (ddmmyyyy) {
          recordData[field.key] = `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
        } else if (!Number.isNaN(Date.parse(rawVal))) {
          recordData[field.key] = rawVal;
        } else {
          rowErrors.push(`"${field.label}" has invalid date "${rawVal}"`);
        }
      } else {
        recordData[field.key] = rawVal;
      }
    });

    // Check required fields
    for (const f of object.fields) {
      if (f.required && (recordData[f.key] === undefined || recordData[f.key] === '')) {
        rowErrors.push(`Missing required field "${f.label}"`);
      }
    }

    if (rowErrors.length > 0) {
      errors.push({ rowNumber, message: rowErrors.join('; ') });
    } else {
      validRows.push(recordData);
    }
  }

  return { validRows, errors };
}
