import type { QuoteLineItem } from '@/types/crm';

/**
 * Formats a number in Indian Rupee (INR) with Lakh/Crore grouping (e.g. ₹12,50,000).
 */
export function formatINR(amount: number | null | undefined, compact = false): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '₹0';
  }
  if (compact) {
    const abs = Math.abs(amount);
    const sign = amount < 0 ? '-' : '';
    if (abs >= 1_00_00_000) {
      return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
    }
    if (abs >= 1_00_000) {
      return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`;
    }
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats an ISO date string as DD/MM/YYYY in IST (Asia/Kolkata).
 */
export function formatDateIN(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats an ISO date string as DD/MM/YYYY, hh:mm am/pm IST.
 */
export function formatDateTimeIST(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${formatted} IST`;
}

/**
 * Generates a stable snake_case key from a human-readable label.
 */
export function slugifyKey(label: string): string {
  const base = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || `field_${Date.now().toString(36)}`;
}

/**
 * Calculates total for a QuoteLineItem: (qty * price) - discount + tax.
 */
export function calculateLineItemTotal(
  item: Pick<QuoteLineItem, 'quantity' | 'unitPrice' | 'discountPercent' | 'taxPercent'>
): number {
  const subtotal = item.quantity * item.unitPrice;
  const afterDiscount = subtotal * (1 - (item.discountPercent || 0) / 100);
  const withTax = afterDiscount * (1 + (item.taxPercent || 0) / 100);
  return Math.round(withTax * 100) / 100;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
