import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { calculateLineItemTotal, formatINR, generateId } from '@/lib/formatters';
import { summarizeQuoteLineItems } from '@/lib/automations';
import type { CrmRecord, QuoteLineItem } from '@/types/crm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function QuoteLineItemsEditor({ record }: { record: CrmRecord }) {
  const { activeBundle, updateQuoteLineItems } = useCrmStore();
  const [selectedProductId, setSelectedProductId] = useState('');

  if (!activeBundle) return null;

  const productsObj = activeBundle.objects.find((o) => o.slug === 'products');
  const productRecords = productsObj
    ? activeBundle.records.filter((r) => r.objectId === productsObj.id)
    : [];

  const lineItems = record.lineItems ?? [];
  const summary = summarizeQuoteLineItems(lineItems);

  const handleAddLine = async () => {
    const product = productRecords.find((p) => p.id === selectedProductId);
    const unitPrice = Number(product?.data.price ?? 0);
    const newItem: QuoteLineItem = {
      id: generateId('qli'),
      productRecordId: product?.id,
      productName: product ? String(product.data.name ?? 'Item') : 'Custom Item',
      quantity: 1,
      unitPrice,
      discountPercent: 0,
      taxPercent: 18,
      total: calculateLineItemTotal({
        quantity: 1,
        unitPrice,
        discountPercent: 0,
        taxPercent: 18,
      }),
    };
    await updateQuoteLineItems(record.id, [...lineItems, newItem]);
    setSelectedProductId('');
  };

  const handleUpdateLine = async (
    id: string,
    patch: Partial<Pick<QuoteLineItem, 'productName' | 'quantity' | 'unitPrice' | 'discountPercent' | 'taxPercent'>>
  ) => {
    const next = lineItems.map((item) => {
      if (item.id !== id) return item;
      const merged = { ...item, ...patch };
      return {
        ...merged,
        total: calculateLineItemTotal(merged),
      };
    });
    await updateQuoteLineItems(record.id, next);
  };

  const handleRemoveLine = async (id: string) => {
    await updateQuoteLineItems(
      record.id,
      lineItems.filter((item) => item.id !== id)
    );
  };

  return (
    <div className="space-y-3 pt-3 border-t">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">Quote Line Items</p>
        <div className="flex items-center gap-1.5">
          {productRecords.length > 0 && (
            <Select
              value={selectedProductId || '__custom__'}
              onValueChange={(v) => setSelectedProductId(!v || v === '__custom__' ? '' : v)}
            >
              <SelectTrigger className="h-7 w-36 text-xs">
                <SelectValue placeholder="Pick product" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__custom__">Custom line item</SelectItem>
                {productRecords.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {String(p.data.name ?? p.id)} ({formatINR(Number(p.data.price ?? 0))})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleAddLine}>
            <Plus className="h-3 w-3" />
            Add item
          </Button>
        </div>
      </div>

      {lineItems.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-4 rounded-md border border-dashed">
          No line items yet. Add a {productsObj?.singularName.toLowerCase() ?? 'product'} to calculate totals.
        </p>
      ) : (
        <div className="space-y-2">
          {lineItems.map((item) => (
            <div key={item.id} className="rounded-md border p-2.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <Input
                  className="h-7 text-xs font-medium"
                  value={item.productName}
                  onChange={(e) =>
                    void handleUpdateLine(item.id, { productName: e.target.value })
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                  onClick={() => void handleRemoveLine(item.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <label className="space-y-0.5 text-[10px] text-muted-foreground">
                  Qty
                  <Input
                    type="number"
                    min={1}
                    className="h-7 text-xs"
                    value={item.quantity}
                    onChange={(e) =>
                      void handleUpdateLine(item.id, {
                        quantity: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                  />
                </label>
                <label className="space-y-0.5 text-[10px] text-muted-foreground">
                  Price (₹)
                  <Input
                    type="number"
                    min={0}
                    className="h-7 text-xs"
                    value={item.unitPrice}
                    onChange={(e) =>
                      void handleUpdateLine(item.id, {
                        unitPrice: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                  />
                </label>
                <label className="space-y-0.5 text-[10px] text-muted-foreground">
                  Disc %
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    className="h-7 text-xs"
                    value={item.discountPercent}
                    onChange={(e) =>
                      void handleUpdateLine(item.id, {
                        discountPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                  />
                </label>
                <label className="space-y-0.5 text-[10px] text-muted-foreground">
                  Tax %
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    className="h-7 text-xs"
                    value={item.taxPercent}
                    onChange={(e) =>
                      void handleUpdateLine(item.id, {
                        taxPercent: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                  />
                </label>
              </div>
              <div className="flex justify-end text-xs font-medium tabular-nums">
                Line total: {formatINR(item.total)}
              </div>
            </div>
          ))}

          <div className="rounded-md bg-muted/40 border p-2.5 space-y-1 text-xs tabular-nums">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatINR(summary.subtotal)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Discount</span>
              <span>-{formatINR(summary.discountTotal)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Tax (GST)</span>
              <span>+{formatINR(summary.taxTotal)}</span>
            </div>
            <div className="flex justify-between font-semibold text-sm border-t pt-1.5">
              <span>Grand Total</span>
              <span>{formatINR(summary.grandTotal)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
