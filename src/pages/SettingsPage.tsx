import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ObjectAndFieldStudio } from '@/components/settings/ObjectAndFieldStudio';
import { PipelineAndTermsEditor } from '@/components/settings/PipelineAndTermsEditor';
import { BrandingAndBackupSettings } from '@/components/settings/BrandingAndBackupSettings';

export function SettingsPage() {
  return (
    <div className="max-w-6xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Workspace Customization</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Adapt objects, fields, pipelines, terminology, and branding without writing code.
        </p>
      </div>

      <Tabs defaultValue="objects" className="space-y-4">
        <TabsList>
          <TabsTrigger value="objects" className="text-xs">
            Objects &amp; Fields
          </TabsTrigger>
          <TabsTrigger value="pipelines" className="text-xs">
            Pipelines &amp; Terms
          </TabsTrigger>
          <TabsTrigger value="branding" className="text-xs">
            Branding &amp; Backup
          </TabsTrigger>
        </TabsList>

        <TabsContent value="objects">
          <ObjectAndFieldStudio />
        </TabsContent>

        <TabsContent value="pipelines">
          <PipelineAndTermsEditor />
        </TabsContent>

        <TabsContent value="branding">
          <BrandingAndBackupSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}
