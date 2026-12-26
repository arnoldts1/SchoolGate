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
import useSettings from '@/hooks/useSettings';
import { formatStudentId, nextStudentId, normalizePrefix } from '@/lib/studentId';

const EMPTY = {
  student_number: '',
  full_name: '',
  class_name: '',
  department: '',
  academic_year: '',
  boarding_status: 'boarder',
  gender: 'male',
  status: 'active',
  photo_url: '',
  guardian_name: '',
  guardian_phone: '',
  emergency_contact: '',
  enrollment_date: '',
  notes: '',
};

export default function StudentFormDialog({ open, onOpenChange, student, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const { data: settings } = useSettings();
  const prefix = normalizePrefix(settings?.student_id_prefix);
  const digits = settings?.student_id_digits ?? 5;

  useEffect(() => {
    if (!open) return;
    setForm(student ? { ...EMPTY, ...student } : EMPTY);
  }, [open, student]);

  // Fill the ID keyword's next number, but never overwrite something typed by hand.
  useEffect(() => {
    if (!open || student || !prefix) return undefined;
    let active = true;
    nextStudentId(prefix, digits)
      .then((generated) => {
        if (active && generated) {
          setForm((prev) => (prev.student_number ? prev : { ...prev, student_number: generated }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, student, prefix, digits]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.student_number.trim() || !form.full_name.trim()) {
      toast({ title: 'Student ID and full name are required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        student_number: form.student_number.trim(),
        full_name: form.full_name.trim(),
      };
      if (student) {
        await db.Student.update(student.id, payload);
        await writeAudit(user, {
          action: 'student.updated',
          entity_type: 'Student',
          entity_id: student.id,
          entity_label: payload.full_name,
          previous_values: { full_name: student.full_name, class_name: student.class_name, status: student.status },
          new_values: { full_name: payload.full_name, class_name: payload.class_name, status: payload.status },
        });
      } else {
        const created = await db.Student.create(payload);
        await writeAudit(user, {
          action: 'student.created',
          entity_type: 'Student',
          entity_id: created.id,
          entity_label: payload.full_name,
          new_values: payload,
        });
      }
      toast({ title: student ? 'Student updated' : 'Student added' });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: 'Could not save student', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{student ? 'Edit student' : 'Add student'}</DialogTitle>
          <DialogDescription>
            Student records are archived, never deleted, so movement history stays intact.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="student_number">Student ID</Label>
              <Input
                id="student_number"
                value={form.student_number}
                onChange={set('student_number')}
                placeholder={prefix ? formatStudentId(prefix, digits, 1) : 'SG-1042'}
                className={prefix ? 'font-mono' : undefined}
              />
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {prefix
                  ? `Generated from the “${prefix}” keyword — you can overwrite it.`
                  : 'Set an ID keyword in Settings to generate student IDs automatically.'}
              </p>
            </div>
            <div>
              <Label htmlFor="full_name">Full name</Label>
              <Input id="full_name" value={form.full_name} onChange={set('full_name')} placeholder="Amara Osei" />
            </div>
            <div>
              <Label htmlFor="class_name">Class</Label>
              <Input id="class_name" value={form.class_name} onChange={set('class_name')} placeholder="Form 3B" />
            </div>
            <div>
              <Label htmlFor="department">Department</Label>
              <Input id="department" value={form.department} onChange={set('department')} placeholder="Science" />
            </div>
            <div>
              <Label htmlFor="academic_year">Academic year</Label>
              <Input id="academic_year" value={form.academic_year} onChange={set('academic_year')} placeholder="2026 / 2027" />
            </div>
            <div>
              <Label htmlFor="enrollment_date">Enrollment date</Label>
              <Input id="enrollment_date" type="date" value={(form.enrollment_date || '').slice(0, 10)} onChange={set('enrollment_date')} />
            </div>
            <div>
              <Label>Boarding status</Label>
              <Select value={form.boarding_status} onValueChange={(value) => setForm((prev) => ({ ...prev, boarding_status: value }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="boarder">Boarder</SelectItem>
                  <SelectItem value="day">Day student</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(value) => setForm((prev) => ({ ...prev, status: value }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                  <SelectItem value="graduated">Graduated</SelectItem>
                  <SelectItem value="transferred">Transferred</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="guardian_name">Parent / guardian</Label>
              <Input id="guardian_name" value={form.guardian_name} onChange={set('guardian_name')} />
            </div>
            <div>
              <Label htmlFor="guardian_phone">Guardian phone</Label>
              <Input id="guardian_phone" value={form.guardian_phone} onChange={set('guardian_phone')} />
            </div>
            <div>
              <Label htmlFor="emergency_contact">Emergency contact</Label>
              <Input id="emergency_contact" value={form.emergency_contact} onChange={set('emergency_contact')} />
            </div>
            <div>
              <Label htmlFor="photo_url">Photograph URL</Label>
              <Input id="photo_url" value={form.photo_url} onChange={set('photo_url')} placeholder="https://…" />
            </div>
          </div>
          <div>
            <Label htmlFor="notes">School notes</Label>
            <Textarea id="notes" value={form.notes} onChange={set('notes')} rows={2} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : student ? 'Save changes' : 'Add student'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}