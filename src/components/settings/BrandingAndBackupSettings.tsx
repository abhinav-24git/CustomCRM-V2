import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, RotateCcw, Upload } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import {
  ACCENT_COLOR_PRESETS,
  validateConfigImportJson,
} from '@/lib/customization';
import type { WorkspaceBundle } from '@/types/crm';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

export function BrandingAndBackupSettings() {
  const {
    activeBundle,
    updateWorkspaceBranding,
    exportConfigJson,
    importConfigIntoCurrentWorkspace,
    resetDemoData,
  } = useCrmStore();

  const [name, setName] = useState(activeBundle?.workspace.name ?? '');
  const [logoText, setLogoText] = useState(
    activeBundle?.workspace.logoText ?? activeBundle?.workspace.name[0] ?? 'C'
  );
  const [accentColor, setAccentColor] = useState(
    activeBundle?.workspace.accentColor ?? '#4F46E5'
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const [pendingImport, setPendingImport] = useState<WorkspaceBundle | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  if (!activeBundle) return null;

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await updateWorkspaceBranding({
      name: name.trim(),
      logoText: logoText.trim().slice(0, 2) || name.trim()[0].toUpperCase(),
      accentColor,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleExport = async () => {
    const json = await exportConfigJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBundle.workspace.name.toLowerCase().replace(/\s+/g, '-')}-config.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    setImportSuccess('');
    setPendingImport(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = validateConfigImportJson(String(reader.result ?? ''));
      if (!result.valid) {
        setImportError(result.error);
      } else {
        setPendingImport(result.bundle);
      }
    };
    reader.readAsText(file);
  };

  const handleApplyImport = async () => {
    if (!pendingImport) return;
    await importConfigIntoCurrentWorkspace(pendingImport);
    setImportSuccess(
      `Restored ${pendingImport.objects.length} object(s), ${pendingImport.records.length} record(s), ${pendingImport.tasks.length} task(s), ${pendingImport.activities.length} activity log(s), and ${pendingImport.teamMembers.length} team member(s).`
    );
    setPendingImport(null);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Branding */}
      <Card className="border shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Workspace Branding</CardTitle>
          <CardDescription className="text-xs">
            Personalize your workspace name, logo mark, and accent colour.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveBranding} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-3 space-y-1.5">
                <Label className="text-xs">Workspace name</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Logo mark</Label>
                <Input
                  value={logoText}
                  maxLength={2}
                  onChange={(e) => setLogoText(e.target.value)}
                  placeholder="A"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Accent colour</Label>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENT_COLOR_PRESETS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setAccentColor(c.value)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      accentColor === c.value
                        ? 'border-foreground scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-7 w-8 rounded border cursor-pointer bg-transparent"
                  title="Custom colour"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <Button type="submit" size="sm">
                Save branding
              </Button>
              {savedNotice && (
                <span className="text-xs text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Export / Import Configuration */}
      <Card className="border shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Configuration Backup</CardTitle>
          <CardDescription className="text-xs">
            A full backup includes <strong>all workspace data</strong>: branding, objects, fields, pipelines, saved views, dashboard widgets, records &amp; relationships, tasks &amp; reminders, activity logs (notes, calls, emails, meetings, attachment metadata), team members &amp; roles, @mentions, automations, segments, and goals. Importing into another workspace safely remaps all IDs and preserves isolation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void handleExport()}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export configuration
            </Button>
            <Label className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 h-8 text-xs font-medium cursor-pointer hover:bg-accent">
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              Import backup file
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
            </Label>
          </div>

          {importError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive flex gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          {importSuccess && (
            <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-700 dark:text-emerald-300 flex gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{importSuccess}</span>
            </div>
          )}

          {pendingImport && (
            <div className="rounded-md border p-3 space-y-2 bg-muted/30 text-xs">
              <p className="font-medium">Ready to import backup:</p>
              <p className="text-muted-foreground">
                Schema v{pendingImport.schemaVersion} • {pendingImport.objects.length} object(s) •{' '}
                {pendingImport.records.length} record(s) • {pendingImport.tasks.length} task(s) •{' '}
                {pendingImport.activities.length} activity log(s) •{' '}
                {pendingImport.teamMembers.length} team member(s)
              </p>
              <div className="flex gap-2 pt-1">
                <Button size="sm" className="h-7 text-xs" onClick={() => void handleApplyImport()}>
                  Apply configuration
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={() => setPendingImport(null)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reset Demo Data */}
      <Card className="border border-destructive/30 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm text-destructive">Reset Workspace Data</CardTitle>
          <CardDescription className="text-xs">
            Restore the default template objects and sample records for this workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" size="sm" onClick={() => setResetOpen(true)}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset demo data
          </Button>
        </CardContent>
      </Card>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset demo data?</DialogTitle>
            <DialogDescription>
              This will replace current objects and records with the fresh default sample dataset.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                await resetDemoData();
                setResetOpen(false);
              }}
            >
              Reset now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
