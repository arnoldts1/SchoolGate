import { useEffect, useRef, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { db, list } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { normalizeUid } from '@/lib/domain';

export default function CardDialog({ open, onOpenChange, student, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState('assign');
  const [uid, setUid] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setUid('');
    setNotes('');
    setMode('assign');
    const timer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    if (!student) return;
    const normalized = normalizeUid(uid);
    if (normalized.length < 3) {
      toast({ title: 'Scan or type a valid card UID', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const existing = await list(db.RfidCard, { uid: normalized });
      if (existing.length > 0) {
        const owner = existing[0].student_name ? ` (assigned to ${existing[0].student_name})` : '';
        throw new Error(`Card ${normalized} is already registered${owner}. A UID is never transferred between students.`);
      }

      const activeCards = await list(db.RfidCard, { student_id: student.id, status: 'active' });
      if (mode === 'assign' && activeCards.length > 0) {
        throw new Error('This student already has an active card. Use Replace card so the old card is retired.');
      }

      if (mode === 'replace') {
        for (const card of activeCards) {
          await db.RfidCard.update(card.id, {
            status: 'replaced',
            replaced_by_uid: normalized,
            status_reason: 'Replaced with a new card',
          });
        }
      }

      const created = await db.RfidCard.create({
        uid: normalized,
        raw_uid: uid,
        student_id: student.id,
        student_name: student.full_name,
        student_number: student.student_number,
        status: 'active',
        assigned_at: new Date().toISOString(),
        assigned_by: user.id,
        assigned_by_name: user.full_name || user.email,
        replaces_uid: mode === 'replace' ? activeCards[0]?.uid || '' : '',
        notes: notes.trim(),
      });

      await writeAudit(user, {
        action: mode === 'replace' ? 'rfid.replaced' : 'rfid.assigned',
        entity_type: 'RfidCard',
        entity_id: created.id,
        entity_label: `${student.full_name} · ${normalized}`,
        previous_values: mode === 'replace' && activeCards[0] ? { retired_uid: activeCards[0].uid } : {},
        new_values: { uid: normalized },
      });

      toast({ title: mode === 'replace' ? 'Card replaced' : 'Card assigned', description: `${normalized} → ${student.full_name}` });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: 'Could not register card', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>RFID card</DialogTitle>
          <DialogDescription>
            {student ? `${student.full_name} · ${student.student_number}` : 'Select a student first.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Tabs value={mode} onValueChange={setMode}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="assign">Assign new card</TabsTrigger>
              <TabsTrigger value="replace">Replace card</TabsTrigger>
            </TabsList>
          </Tabs>
          <div>
            <Label htmlFor="card_uid">Card UID</Label>
            <div className="relative">
              <CreditCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="card_uid"
                ref={inputRef}
                value={uid}
                onChange={(event) => setUid(event.target.value)}
                placeholder="Tap the card on the reader"
                className="h-12 pl-9 font-mono text-base tracking-wider"
                autoComplete="off"
              />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Separators are stripped and the UID is stored in uppercase. UIDs are identifiers, not secure credentials.
            </p>
          </div>
          <div>
            <Label htmlFor="card_notes">Card notes</Label>
            <Textarea id="card_notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || !student}>{saving ? 'Saving…' : 'Save card'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}