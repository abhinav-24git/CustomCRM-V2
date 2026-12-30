import { useState } from 'react';
import { MessageSquare, Plus, Trash2, Users } from 'lucide-react';
import { useCrmStore } from '@/store/useCrmStore';
import { formatDateTimeIST, generateId } from '@/lib/formatters';
import type { TeamMember, UserRole } from '@/types/crm';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const AVATAR_COLORS = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#7C3AED'];

export function TeamActivityPage() {
  const { activeBundle, upsertTeamMember, deleteTeamMember } = useCrmStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('member');
  const [title, setTitle] = useState('');

  if (!activeBundle) return null;

  const collaborativeEnabled = activeBundle.workspace.enabledModules.collaborative;

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const member: TeamMember = {
      id: generateId('mem'),
      workspaceId: activeBundle.workspace.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      title: title.trim() || undefined,
      avatarColor: AVATAR_COLORS[activeBundle.teamMembers.length % AVATAR_COLORS.length],
      active: true,
      createdAt: new Date().toISOString(),
    };
    await upsertTeamMember(member);
    setName('');
    setEmail('');
    setTitle('');
  };

  const timeline = [...activeBundle.activities].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <Users className="h-5 w-5 text-muted-foreground" />
          Team &amp; Shared Activity
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage team members, mocked roles, @mentions, and view the workspace activity timeline.
        </p>
      </div>

      {!collaborativeEnabled && (
        <Card className="border border-amber-500/40 bg-amber-500/5 shadow-none">
          <CardContent className="py-3 text-xs text-amber-700 dark:text-amber-300">
            The Collaborative CRM module is currently turned off. Team members and activity history are preserved and hidden elsewhere until you re-enable it in Modules.
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList>
          <TabsTrigger value="timeline" className="text-xs">
            Shared Timeline ({timeline.length})
          </TabsTrigger>
          <TabsTrigger value="members" className="text-xs">
            Team &amp; Roles ({activeBundle.teamMembers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-2.5">
          {timeline.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 text-center text-xs text-muted-foreground">
              No shared activity yet. Log a note, call, email, or meeting on any record.
            </div>
          ) : (
            timeline.map((act) => {
              const author = activeBundle.teamMembers.find((m) => m.id === act.createdBy);
              const obj = activeBundle.objects.find((o) => o.id === act.objectId);
              const rec = activeBundle.records.find((r) => r.id === act.recordId);
              return (
                <div key={act.id} className="rounded-md border bg-card p-3 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="font-medium">{act.title}</span>
                      <Badge variant="outline" className="text-[10px] capitalize font-normal">
                        {act.type}
                      </Badge>
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {formatDateTimeIST(act.createdAt)}
                    </span>
                  </div>
                  {act.body && <p className="text-muted-foreground">{act.body}</p>}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>By {author?.name ?? 'User'}</span>
                    {rec && obj && (
                      <span>
                        • On {obj.singularName}:{' '}
                        <strong className="font-medium text-foreground">
                          {String(rec.data[obj.primaryFieldKey] ?? rec.id)}
                        </strong>
                      </span>
                    )}
                    {act.mentions && act.mentions.length > 0 && (
                      <div className="flex gap-1">
                        {act.mentions.map((mid) => {
                          const m = activeBundle.teamMembers.find((tm) => tm.id === mid);
                          return (
                            <Badge key={mid} variant="secondary" className="text-[10px] font-normal">
                              @{m ? m.name.split(' ')[0] : 'member'}
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="members" className="space-y-4">
          <Card className="border shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Add team member (mocked)</CardTitle>
              <CardDescription className="text-xs">
                Team members appear in assignees and @mention pickers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <Input
                  className="h-8 text-xs"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <Input
                  className="h-8 text-xs"
                  type="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Input
                  className="h-8 text-xs"
                  placeholder="Title (optional)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <Select value={role} onValueChange={(v) => v && setRole(v as UserRole)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                  </SelectContent>
                </Select>
                <Button type="submit" size="sm" className="h-8 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2">
            {activeBundle.teamMembers.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-7 w-7 rounded-full text-white flex items-center justify-center text-xs font-medium"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {m.name[0]?.toUpperCase()}
                  </span>
                  <div>
                    <p className="font-medium">{m.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {m.email}
                      {m.title ? ` • ${m.title}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    value={m.role}
                    onValueChange={(v) =>
                      v && void upsertTeamMember({ ...m, role: v as UserRole })
                    }
                  >
                    <SelectTrigger className="h-7 w-28 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="member">Member</SelectItem>
                    </SelectContent>
                  </Select>
                  {activeBundle.teamMembers.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => void deleteTeamMember(m.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
