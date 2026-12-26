import { useEffect, useState } from 'react';
import { UserCog, UserPlus, Link2, Loader2 } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { supabase, entities } from '@/api/supabase';
import { db } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { ASSIGNABLE_ROLES, ROLE_LABEL } from '@/lib/navigation';
import StudentPickerDialog from '@/components/students/StudentPickerDialog';

export default function Users() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invite, setInvite] = useState({ email: '', role: 'leader' });
  const [saving, setSaving] = useState(false);
  const [linkFor, setLinkFor] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      setUsers(await entities.User.list());
    } catch (error) {
      toast({ title: 'Could not load users', description: error?.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const setRole = async (target, role) => {
    try {
      await db.User.update(target.id, {
        staff_role: role,
        role: role === 'administrator' ? 'admin' : 'user',
      });
      await writeAudit(user, {
        action: 'user.role_changed',
        entity_type: 'User',
        entity_id: target.id,
        entity_label: target.full_name || target.email,
        previous_values: { staff_role: target.staff_role || 'none' },
        new_values: { staff_role: role },
      });
      toast({ title: 'Role updated', description: `${target.full_name || target.email} → ${ROLE_LABEL[role]}` });
      load();
    } catch (error) {
      toast({ title: 'Could not change role', description: error?.message, variant: 'destructive' });
    }
  };

  const sendInvite = async (event) => {
    event.preventDefault();
    if (!invite.email.trim()) return;
    setSaving(true);
    try {
      if (!supabase) throw new Error('Supabase is not configured.');
      const { data, error } = await supabase.functions.invoke('invite-user', {
        body: { email: invite.email.trim(), role: invite.role },
      });
      if (error) throw error;
      const all = await entities.User.list();
      const created = all.find((item) => (item.email || '').toLowerCase() === invite.email.trim().toLowerCase());
      if (created) {
        await db.User.update(created.id, { staff_role: invite.role, role: platformRole });
      }
      await writeAudit(user, {
        action: 'user.invited',
        entity_type: 'User',
        entity_label: invite.email.trim(),
        new_values: { staff_role: invite.role },
      });
      toast({
        title: 'Invitation sent',
        description: created
          ? `${invite.email.trim()} was invited as ${ROLE_LABEL[invite.role]}.`
          : 'The role is applied once they accept the invitation — re-check this list afterwards.',
      });
      setInviteOpen(false);
      setInvite({ email: '', role: 'leader' });
      load();
    } catch (error) {
      toast({ title: 'Could not invite', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const linkStudent = async (student) => {
    if (!linkFor) return;
    await db.User.update(linkFor.id, { staff_role: 'student', role: 'user', student_id: student.id });
    await db.Student.update(student.id, { user_id: linkFor.id });
    await writeAudit(user, {
      action: 'user.linked_to_student',
      entity_type: 'User',
      entity_id: linkFor.id,
      entity_label: linkFor.email,
      new_values: { student_id: student.id, student: student.full_name },
    });
    toast({ title: 'Account linked', description: `${linkFor.email} can now open the student portal.` });
    setLinkFor(null);
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users & roles"
        description="Roles are stored on the platform user record and enforced by database access rules, not just by hidden buttons."
      >
        <Button onClick={() => setInviteOpen(true)}>
          <UserPlus className="mr-1.5 h-4 w-4" /> Invite user
        </Button>
      </PageHeader>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 px-5 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading users…
          </div>
        ) : users.length === 0 ? (
          <EmptyState icon={UserCog} title="No users yet" description="Invite school leaders and gate operators to get started." />
        ) : (
          <ul className="divide-y divide-border">
            {users.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{item.full_name || item.email}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {item.email} · platform role {item.role}
                    {item.student_id ? ' · linked to a student record' : ''}
                  </p>
                </div>
                <StatusBadge tone={item.staff_role ? 'blue' : 'gray'} dot={false}>
                  {item.staff_role ? ROLE_LABEL[item.staff_role] : 'No SchoolGate role'}
                </StatusBadge>
                <Select value={item.staff_role || ''} onValueChange={(value) => setRole(item, value)}>
                  <SelectTrigger className="h-9 w-40"><SelectValue placeholder="Set role" /></SelectTrigger>
                  <SelectContent>
                    {ASSIGNABLE_ROLES.map((role) => (
                      <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {item.staff_role === 'student' && (
                  <Button size="sm" variant="outline" onClick={() => setLinkFor(item)}>
                    <Link2 className="mr-1 h-3.5 w-3.5" /> Link student
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="rounded-xl bg-muted/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        Administrators are also given the platform administrator role so they can manage users. School leaders and gate operators
        keep the standard role and reach student data only through the screens their role allows.
      </p>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite a user</DialogTitle>
            <DialogDescription>They receive an invitation email and join with the role you choose.</DialogDescription>
          </DialogHeader>
          <form onSubmit={sendInvite} className="space-y-4">
            <div>
              <Label htmlFor="invite_email">Email address</Label>
              <Input id="invite_email" type="email" value={invite.email} onChange={(event) => setInvite((prev) => ({ ...prev, email: event.target.value }))} placeholder="leader@school.edu" />
            </div>
            <div>
              <Label>Role</Label>
              <Select value={invite.role} onValueChange={(value) => setInvite((prev) => ({ ...prev, role: value }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ASSIGNABLE_ROLES.map((role) => (
                    <SelectItem key={role.value} value={role.value}>{role.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Sending…' : 'Send invitation'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <StudentPickerDialog
        open={Boolean(linkFor)}
        onOpenChange={(value) => !value && setLinkFor(null)}
        title="Link this account to a student"
        description="Choose the student whose permissions, movements and notices this account may see."
        onSelect={linkStudent}
      />
    </div>
  );
}