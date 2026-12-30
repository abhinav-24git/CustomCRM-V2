import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export function LoginPage() {
  const navigate = useNavigate();
  const { loginDemo, loginUser } = useCrmStore();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      setError('Please enter your name.');
      return;
    }
    const dest = await loginUser({ name, email, mode });
    navigate(dest === 'workspace' ? '/app' : '/onboarding', { replace: true });
  };

  const handleDemo = async () => {
    await loginDemo();
    navigate('/app', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border bg-card font-semibold text-sm shadow-xs">
            C
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            {mode === 'login' ? 'Sign in to your workspace' : 'Create your CRM workspace'}
          </h1>
          <p className="text-sm text-muted-foreground">
            A minimalist CRM that adapts to any business without code.
          </p>
        </div>

        <Card className="border shadow-xs">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">
              {mode === 'login' ? 'Welcome back' : 'Get started'}
            </CardTitle>
            <CardDescription>
              {mode === 'login'
                ? 'Enter your email to open your saved workspace.'
                : 'Answer 3 quick questions to tailor your workspace.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="secondary"
              className="w-full justify-between"
              onClick={handleDemo}
            >
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Try demo workspace
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>

            <div className="relative flex items-center py-1">
              <Separator className="flex-1" />
              <span className="px-2 text-xs text-muted-foreground uppercase">or</span>
              <Separator className="flex-1" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'signup' && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name">Full name</Label>
                  <Input
                    id="auth-name"
                    placeholder="e.g. Aarav Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="auth-email">Work email</Label>
                <Input
                  id="auth-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="auth-password">Password</Label>
                <Input
                  id="auth-password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}

              <Button type="submit" className="w-full">
                {mode === 'login' ? 'Sign in' : 'Continue'}
              </Button>
            </form>

            <div className="text-center text-xs text-muted-foreground pt-1">
              {mode === 'login' ? (
                <>
                  New here?{' '}
                  <button
                    type="button"
                    className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                    onClick={() => {
                      setMode('signup');
                      setError('');
                    }}
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have a workspace?{' '}
                  <button
                    type="button"
                    className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                    onClick={() => {
                      setMode('login');
                      setError('');
                    }}
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
