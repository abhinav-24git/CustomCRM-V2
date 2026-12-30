import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Layers, Sparkles } from 'lucide-react';
import {
  INDUSTRY_OPTIONS,
  ONBOARDING_GOALS,
  getTemplatePreview,
} from '@/data/templates';
import { useCrmStore } from '@/store/useCrmStore';
import type { CrmModuleId, IndustryType, TeamSize } from '@/types/crm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const TEAM_SIZE_OPTIONS: { id: TeamSize; label: string; hint: string }[] = [
  { id: 'just_me', label: 'Just me', hint: 'Solo workspace; team features hidden by default' },
  { id: '2_10', label: '2–10 people', hint: 'Small growing team' },
  { id: '11_50', label: '11–50 people', hint: 'Mid-sized team with shared pipelines' },
  { id: '50_plus', label: '50+ people', hint: 'Larger organisation' },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { session, createWorkspaceFromTemplate, createBlankWorkspace } = useCrmStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [industry, setIndustry] = useState<IndustryType>('services');
  const [customIndustry, setCustomIndustry] = useState('');
  const [goals, setGoals] = useState<CrmModuleId[]>(['operational']);
  const [teamSize, setTeamSize] = useState<TeamSize>('2_10');

  const toggleGoal = (id: CrmModuleId) => {
    setGoals((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id]
    );
  };

  const preview = getTemplatePreview(industry, customIndustry, goals, teamSize);

  const handleUseTemplate = async () => {
    await createWorkspaceFromTemplate({
      industry,
      customIndustryLabel: industry === 'other' ? customIndustry : undefined,
      goals,
      teamSize,
      ownerName: session?.name,
      ownerEmail: session?.email,
    });
    navigate('/app', { replace: true });
  };

  const handleStartBlank = async () => {
    await createBlankWorkspace({
      workspaceName:
        industry === 'other' && customIndustry.trim()
          ? `${customIndustry.trim()} CRM`
          : 'My Workspace',
      industry,
      customIndustryLabel: industry === 'other' ? customIndustry : undefined,
      teamSize,
      ownerName: session?.name,
      ownerEmail: session?.email,
    });
    navigate('/app', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Setup ({step} of 4)</span>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={`h-1.5 w-6 rounded-full transition-colors ${
                  n <= step ? 'bg-foreground' : 'bg-muted'
                }`}
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <Card className="border shadow-xs">
            <CardHeader>
              <CardTitle className="text-lg">What is your field of work?</CardTitle>
              <CardDescription>
                We will suggest objects and stages tailored to your business. You can change anything later.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {INDUSTRY_OPTIONS.map((opt) => {
                  const selected = industry === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setIndustry(opt.id)}
                      className={`text-left rounded-lg border p-3 transition-colors ${
                        selected
                          ? 'border-foreground bg-accent/50'
                          : 'border-border hover:bg-accent/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{opt.label}</span>
                        {selected && <Check className="h-4 w-4" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{opt.tagline}</p>
                    </button>
                  );
                })}
              </div>

              {industry === 'other' && (
                <div className="space-y-1.5 pt-1">
                  <Input
                    placeholder="Enter your field (e.g. Logistics, Legal, Architecture)"
                    value={customIndustry}
                    onChange={(e) => setCustomIndustry(e.target.value)}
                  />
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => setStep(2)}
                  disabled={industry === 'other' && !customIndustry.trim()}
                >
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 2 && (
          <Card className="border shadow-xs">
            <CardHeader>
              <CardTitle className="text-lg">What do you most want to do?</CardTitle>
              <CardDescription>
                Select all that apply. This preselects your modules—you can switch any module on or off anytime.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5">
                {ONBOARDING_GOALS.map((g) => {
                  const selected = goals.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGoal(g.id)}
                      className={`w-full text-left rounded-lg border p-3.5 transition-colors ${
                        selected
                          ? 'border-foreground bg-accent/50'
                          : 'border-border hover:bg-accent/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{g.label}</span>
                        {selected && <Check className="h-4 w-4" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{g.description}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button onClick={() => setStep(3)}>
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 3 && (
          <Card className="border shadow-xs">
            <CardHeader>
              <CardTitle className="text-lg">How big is your team?</CardTitle>
              <CardDescription>
                Solo users get a streamlined view with team collaboration features tucked away until needed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TEAM_SIZE_OPTIONS.map((opt) => {
                  const selected = teamSize === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTeamSize(opt.id)}
                      className={`text-left rounded-lg border p-3.5 transition-colors ${
                        selected
                          ? 'border-foreground bg-accent/50'
                          : 'border-border hover:bg-accent/30'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{opt.label}</span>
                        {selected && <Check className="h-4 w-4" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{opt.hint}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="ghost" onClick={() => setStep(2)}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button onClick={() => setStep(4)}>
                  See suggested setup
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 4 && (
          <Card className="border shadow-xs">
            <CardHeader>
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground mb-1">
                <Sparkles className="h-3.5 w-3.5" />
                Recommended setup for {preview.industryLabel}
              </div>
              <CardTitle className="text-lg">{preview.workspaceName}</CardTitle>
              <CardDescription>
                Start with ready-to-explore sample data, or begin with a clean blank Contacts list.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Included Objects
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {preview.objects.map((o) => (
                    <Badge key={o.plural} variant="secondary" className="font-normal">
                      <Layers className="mr-1 h-3 w-3" />
                      {o.plural}
                      {o.hasPipeline ? ' • Pipeline' : ''}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Preselected Modules
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {preview.modules.length === 0 ? (
                    <span className="text-xs text-muted-foreground">None selected</span>
                  ) : (
                    preview.modules.map((m) => (
                      <Badge key={m} variant="outline" className="capitalize">
                        {m}
                      </Badge>
                    ))
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
                <Button variant="ghost" onClick={() => setStep(3)}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <div className="flex items-center gap-2">
                  <Button variant="outline" onClick={handleStartBlank}>
                    Start blank
                  </Button>
                  <Button onClick={handleUseTemplate}>
                    Use this
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
