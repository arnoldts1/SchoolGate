import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { db } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { notifyStudent } from '@/lib/alerts';
import { permissionCode } from '@/lib/domain';
import { fromInputValue, toInputValue } from '@/lib/format';
import useSettings from '@/hooks/useSettings';

const pad = (value) => String(value).padStart(2, '0');

const roundNow = () => {
  const date = new Date();
  date.setSeconds(0, 0);
  date.setMinutes(Math.ceil(date.getMinutes() / 5) * 5);
  return date;
};

const addHours = (date, hours) => new Date(date.getTime() + Number(hours || 0) * 3600 * 1000);

export default function PermissionDialog({ open, onOpenChange, student, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: settings } = useSettings();
  const types = settings?.permission_types?.length ? settings.permission_types : [];
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const start = roundNow();
    const firstType = types[0] || { value: 'short', label: 'Short permission', default_hours: 2 };
    setForm({
      permission_type: firstType.value,
      custom_type: '',
      reason: '',
      destination: '',
      departure: toInputValue(start),
      expected_return: toInputValue(addHours(start, firstType.default_hours || settings?.default_short_hours || 2)),
      notes: '',
    });
  }, [open, settings]);

  if (!form) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent><DialogTitle>Preparing form…</DialogTitle></DialogContent>
      </Dialog>
    );
  }

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const changeType = (value) => {
    const type = types.find((item) => item.value === value);
    const start = form.departure ? new Date(form.departure) : roundNow();
    setForm((prev) => ({
      ...prev,
      permission_type: value,
      expected_return: toInputValue(addHours(start, type?.default_hours || settings?.default_short_hours || 2)),
    }));
  };

  const changeDeparture = (value) => {
    const type = types.find((item) => item.value === form.permission_type);
    const start = value ? new Date(value) : roundNow();
    setForm((prev) => ({
      ...prev,
      departure: value,
      expected_return: toInputValue(addHours(start, type?.default_hours || settings?.default_short_hours || 2)),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!student) return;
    if (!form.reason.trim() || !form.destination.trim()) {
      toast({ title: 'Reason and destination are required', variant: 'destructive' });
      return;
    }
    const departureIso = fromInputValue(form.departure);
    const returnIso = fromInputValue(form.expected_return);
    if (!departureIso || !returnIso) {
      toast({ title: 'Set the departure and return times', variant: 'destructive' });
      return;
    }
    if (new Date(returnIso) <= new Date(departureIso)) {
      toast({ title: 'Expected return must be after departure', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const typeLabel = form.custom_type.trim() || types.find((item) => item.value === form.permission_type)?.label || 'Permission';
      const payload = {
        permission_code: permissionCode(),
        student_id: student.id,
        student_user_id: student.user_id || '',
        student_name: student.full_name,
        student_number: student.student_number,
        class_name: student.class_name || '',
        photo_url: student.photo_url || '',
        permission_type: form.permission_type,
        custom_type: form.custom_type.trim(),
        reason: form.reason.trim(),
        destination: form.destination.trim(),
        departure_at: departureIso,
        expected_return_at: returnIso,
        notes: form.notes.trim(),
        status: 'approved',
        approved_by: user.id,
        approved_by_name: user.full_name || user.email,
        approved_at: new Date().toISOString(),
      };
      const created = await db.StudentPermission.create(payload);
      await writeAudit(user, {
        action: 'permission.granted',
        entity_type: 'StudentPermission',
        entity_id: created.id,
        entity_label: `${student.full_name} · ${typeLabel}`,
        new_values: payload,
      });
      await notifyStudent(student, {
        type: 'permission',
        title: 'Permission granted',
        message: `${typeLabel} — ${payload.destination}. Valid from ${new Date(payload.departure_at).toLocaleString()} until ${new Date(payload.expected_return_at).toLocaleString()}.`,
        link: '/portal',
        relatedId: created.id,
      });
      toast({ title: 'Permission awarded', description: `${student.full_name} can be released from ${new Date(payload.departure_at).toLocaleString()}.` });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: 'Could not award permission', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Grant permission</DialogTitle>
          <DialogDescription>
            {student ? `${student.full_name} · ${student.student_number} · ${student.class_name || 'No class'}` : 'Select a student first.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Permission type</Label>
              <Select value={form.permission_type} onValueChange={changeType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {types.map((type) => (
                    <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="custom_type">Custom label (optional)</Label>
              <Input id="custom_type" value={form.custom_type} onChange={(event) => setField('custom_type', event.target.value)} placeholder="Sports fixture" />
            </div>
            <div>
              <Label htmlFor="departure">Authorised departure</Label>
              <Input id="departure" type="datetime-local" value={form.departure} onChange={(event) => changeDeparture(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="expected_return">Expected return</Label>
              <Input id="expected_return" type="datetime-local" value={form.expected_return} onChange={(event) => setField('expected_return', event.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="destination">Destination</Label>
            <Input id="destination" value={form.destination} onChange={(event) => setField('destination', event.target.value)} placeholder="City clinic" />
          </div>
          <div>
            <Label htmlFor="reason">Reason</Label>
            <Textarea id="reason" rows={2} value={form.reason} onChange={(event) => setField('reason', event.target.value)} placeholder="Medical appointment" />
          </div>
          <div>
            <Label htmlFor="permission_notes">Notes</Label>
            <Textarea id="permission_notes" rows={2} value={form.notes} onChange={(event) => setField('notes', event.target.value)} />
          </div>
          <p className="rounded-xl bg-muted/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            Awarded by {user?.full_name || user?.email}. The permission becomes valid at the authorised departure time and the gate
            will refuse the card before then, after the return time, or if it is revoked.
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || !student}>{saving ? 'Awarding…' : 'Award permission'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}