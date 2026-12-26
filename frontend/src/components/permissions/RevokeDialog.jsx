import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { db, list } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { notifyStudent, raiseAlert } from '@/lib/alerts';
import { permissionTypeLabel } from '@/lib/domain';

export default function RevokeDialog({ open, onOpenChange, permission, student, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    if (!permission) return;
    if (!reason.trim()) {
      toast({ title: 'A revocation reason is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const movements = await list(db.MovementRecord, { permission_id: permission.id });
      const openMovement = movements.find((movement) => movement.open !== false);

      await db.StudentPermission.update(permission.id, {
        status: 'revoked',
        revoked_by: user.id,
        revoked_by_name: user.full_name || user.email,
        revoked_at: new Date().toISOString(),
        revocation_reason: reason.trim(),
      });
      await writeAudit(user, {
        action: 'permission.revoked',
        entity_type: 'StudentPermission',
        entity_id: permission.id,
        entity_label: `${permission.student_name} · ${permissionTypeLabel(permission)}`,
        previous_values: { status: permission.status },
        new_values: { status: 'revoked', revocation_reason: reason.trim() },
        reason: reason.trim(),
      });

      if (permission.student_user_id) {
        await notifyStudent(
          { user_id: permission.student_user_id },
          {
            type: 'permission',
            title: 'Permission revoked',
            message: `${permissionTypeLabel(permission)} was revoked: ${reason.trim()}`,
            link: '/portal',
            relatedId: permission.id,
          },
        );
      }

      if (openMovement) {
        await raiseAlert({
          alert_type: 'suspect_movement',
          category: 'manual_review',
          title: 'Permission revoked while the student is outside',
          description: `${permission.student_name} left under ${permissionTypeLabel(permission)} and is still outside. The movement record was kept and needs review.`,
          student: student || { id: permission.student_id, full_name: permission.student_name, student_number: permission.student_number },
          operator: { id: user.id, name: user.full_name || user.email },
          permission_id: permission.id,
          movement_id: openMovement.id,
        });
      }

      toast({ title: 'Permission revoked', description: 'Any future departure will be refused at the gate.' });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: 'Could not revoke permission', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Revoke permission</DialogTitle>
          <DialogDescription>
            {permission
              ? `${permission.student_name} · ${permissionTypeLabel(permission)} · returns ${new Date(permission.expected_return_at).toLocaleString()}`
              : 'Select a permission first.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="revocation_reason">Reason for revocation</Label>
            <Textarea
              id="revocation_reason"
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Returned early / permission withdrawn by the school"
            />
          </div>
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
            Revocation takes effect immediately. Movement history is never erased, and if the student is already outside a
            review alert is raised for the school leaders.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={saving}>{saving ? 'Revoking…' : 'Revoke permission'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}