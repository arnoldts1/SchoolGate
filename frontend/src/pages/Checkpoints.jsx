import { useEffect, useState } from 'react';
import { DoorOpen, Plus, Pencil } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import StatusBadge from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { db, list } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { CHECKPOINT_TYPE_LABEL } from '@/lib/status';

const EMPTY = { name: '', location: '', type: 'combined', status: 'active', device_info: '', notes: '', operators: '' };

export default function Checkpoints() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setItems(await list(db.Checkpoint, {}, { sort: 'name' }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openForm = (checkpoint) => {
    setEditing(checkpoint || null);
    setForm(
      checkpoint
        ? {
            name: checkpoint.name || '',
            location: checkpoint.location || '',
            type: checkpoint.type || 'combined',
            status: checkpoint.status || 'active',
            device_info: checkpoint.device_info || '',
            notes: checkpoint.notes || '',
            operators: (checkpoint.assigned_operators || []).join(', '),
          }
        : EMPTY,
    );
    setOpen(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast({ title: 'A checkpoint name is required', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        location: form.location.trim(),
        type: form.type,
        status: form.status,
        device_info: form.device_info.trim(),
        notes: form.notes.trim(),
        assigned_operators: form.operators
          .split(',')
          .map((value) => value.trim().toLowerCase())
          .filter(Boolean),
      };
      if (editing) {
        await db.Checkpoint.update(editing.id, payload);
        await writeAudit(user, {
          action: 'checkpoint.updated',
          entity_type: 'Checkpoint',
          entity_id: editing.id,
          entity_label: payload.name,
          previous_values: { name: editing.name, type: editing.type, status: editing.status },
          new_values: payload,
        });
      } else {
        const created = await db.Checkpoint.create(payload);
        await writeAudit(user, {
          action: 'checkpoint.created',
          entity_type: 'Checkpoint',
          entity_id: created.id,
          entity_label: payload.name,
          new_values: payload,
        });
      }
      toast({ title: editing ? 'Checkpoint updated' : 'Checkpoint created' });
      setOpen(false);
      load();
    } catch (error) {
      toast({ title: 'Could not save checkpoint', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Checkpoints"
        description="Every gate movement is stamped with the checkpoint that recorded it. Leave operators empty to allow any gate operator."
      >
        <Button onClick={() => openForm(null)}>
          <Plus className="mr-1.5 h-4 w-4" /> Add checkpoint
        </Button>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading checkpoints…</p>
        ) : items.length === 0 ? (
          <div className="card-surface sm:col-span-2 xl:col-span-3">
            <EmptyState icon={DoorOpen} title="No checkpoints configured" description="Add the main gate, secondary gate or any entry point before gate mode can be used." />
          </div>
        ) : (
          items.map((checkpoint) => (
            <div key={checkpoint.id} className="card-surface flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-heading text-sm font-semibold text-foreground">{checkpoint.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{checkpoint.location || 'No location set'}</p>
                </div>
                <StatusBadge tone={checkpoint.status === 'active' ? 'green' : 'gray'}>{checkpoint.status}</StatusBadge>
              </div>
              <p className="text-xs text-muted-foreground">
                {CHECKPOINT_TYPE_LABEL[checkpoint.type] || checkpoint.type}
                {checkpoint.assigned_operators?.length ? ` · ${checkpoint.assigned_operators.length} operator(s)` : ' · open to all gate operators'}
              </p>
              <Button size="sm" variant="outline" className="self-start" onClick={() => openForm(checkpoint)}>
                <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
              </Button>
            </div>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit checkpoint' : 'Add checkpoint'}</DialogTitle>
            <DialogDescription>Combined checkpoints decide entry or exit from the student's current movement state.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label htmlFor="cp_name">Name</Label>
              <Input id="cp_name" value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} placeholder="Main gate" />
            </div>
            <div>
              <Label htmlFor="cp_location">Location</Label>
              <Input id="cp_location" value={form.location} onChange={(event) => setForm((prev) => ({ ...prev, location: event.target.value }))} placeholder="Front entrance" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Type</Label>
                <Select value={form.type} onValueChange={(value) => setForm((prev) => ({ ...prev, type: value }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="combined">Entry & exit</SelectItem>
                    <SelectItem value="exit">Exit only</SelectItem>
                    <SelectItem value="entry">Entry only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(value) => setForm((prev) => ({ ...prev, status: value }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="cp_operators">Operator emails (comma separated)</Label>
              <Input id="cp_operators" value={form.operators} onChange={(event) => setForm((prev) => ({ ...prev, operators: event.target.value }))} placeholder="gate1@school.edu, gate2@school.edu" />
            </div>
            <div>
              <Label htmlFor="cp_device">Device information</Label>
              <Input id="cp_device" value={form.device_info} onChange={(event) => setForm((prev) => ({ ...prev, device_info: event.target.value }))} placeholder="USB keyboard-emulation reader" />
            </div>
            <div>
              <Label htmlFor="cp_notes">Notes</Label>
              <Textarea id="cp_notes" rows={2} value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save checkpoint'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}