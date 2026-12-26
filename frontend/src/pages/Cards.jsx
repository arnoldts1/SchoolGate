import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, CreditCard, AlertTriangle, Ban, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { db, list } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { roleOf } from '@/lib/navigation';
import { fmtShort } from '@/lib/format';
import { CARD_STATUS_LABEL, CARD_STATUS_TONE } from '@/lib/status';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import StatusBadge from '@/components/StatusBadge';
import StudentPickerDialog from '@/components/students/StudentPickerDialog';
import CardDialog from '@/components/cards/CardDialog';
import ConfirmDialog from '@/components/ConfirmDialog';

export default function Cards() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = roleOf(user) === 'administrator';
  const [cards, setCards] = useState([]);
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('');
  const [tab, setTab] = useState('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cardFor, setCardFor] = useState(null);
  const [action, setAction] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [cardRows, scanRows] = await Promise.all([
        list(db.RfidCard, {}, { sort: '-created_date', limit: 300 }),
        list(db.ScanEvent, {}, { sort: '-created_date', limit: 200 }),
      ]);
      setCards(cardRows);
      setScans(scanRows);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const lastScanByUid = useMemo(() => {
    const map = {};
    scans.forEach((scan) => {
      if (scan.uid && !map[scan.uid]) map[scan.uid] = scan.created_date;
    });
    return map;
  }, [scans]);

  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    return cards.filter((card) => {
      const tabOk = tab === 'all' ? true : tab === 'inactive' ? ['lost', 'disabled', 'revoked', 'replaced'].includes(card.status) : card.status === tab;
      if (!tabOk) return false;
      if (!q) return true;
      return [card.uid, card.student_name, card.student_number].filter(Boolean).some((value) => String(value).toLowerCase().includes(q));
    });
  }, [cards, tab, term]);

  const runAction = async () => {
    if (!action) return;
    const { card, type } = action;
    const updates =
      type === 'lost'
        ? { status: 'lost', status_reason: 'Reported lost by the school' }
        : type === 'disable'
          ? { status: 'disabled', status_reason: 'Disabled by school administration' }
          : { status: 'active', status_reason: 'Reactivated' };
    await db.RfidCard.update(card.id, updates);
    await writeAudit(user, {
      action: `rfid.${type}`,
      entity_type: 'RfidCard',
      entity_id: card.id,
      entity_label: `${card.student_name || 'Unassigned'} · ${card.uid}`,
      previous_values: { status: card.status },
      new_values: updates,
    });
    toast({
      title: type === 'lost' ? 'Card reported lost' : type === 'disable' ? 'Card disabled' : 'Card reactivated',
      description: 'The gate refuses any card that is not active.',
    });
    setAction(null);
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="RFID card registry"
        description="One active card per student. A UID is never transferred between students, and replaced cards keep their history."
      >
        <Button onClick={() => setPickerOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Register card
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-4 sm:w-auto">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="lost">Lost</TabsTrigger>
            <TabsTrigger value="inactive">Other</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Search UID or student" className="h-10 pl-9" />
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 px-5 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading card registry…
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No cards here"
            description="Register a card by searching for the student, then tapping the card on the reader."
            action={<Button onClick={() => setPickerOpen(true)}><Plus className="mr-1.5 h-4 w-4" /> Register card</Button>}
          />
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((card) => (
              <li key={card.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-semibold tracking-wide text-foreground">{card.uid}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {card.student_name || 'Unassigned'} {card.student_number ? `· ${card.student_number}` : ''}
                    {card.assigned_at ? ` · assigned ${fmtShort(card.assigned_at)}` : ''}
                    {lastScanByUid[card.uid] ? ` · last scan ${fmtShort(lastScanByUid[card.uid])}` : ''}
                  </p>
                </div>
                <StatusBadge tone={CARD_STATUS_TONE[card.status] || 'gray'}>{CARD_STATUS_LABEL[card.status] || card.status}</StatusBadge>
                <div className="flex items-center gap-1">
                  {card.status === 'active' && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setAction({ card, type: 'lost' })}>
                        <AlertTriangle className="mr-1 h-3.5 w-3.5" /> Lost
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setAction({ card, type: 'disable' })}>
                        <Ban className="mr-1 h-3.5 w-3.5" /> Disable
                      </Button>
                    </>
                  )}
                  {card.status !== 'active' && isAdmin && (
                    <Button size="sm" variant="ghost" onClick={() => setAction({ card, type: 'reactivate' })}>
                      <RefreshCw className="mr-1 h-3.5 w-3.5" /> Reactivate
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <StudentPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Which student is this card for?"
        onSelect={(student) => setCardFor(student)}
      />
      <CardDialog open={Boolean(cardFor)} onOpenChange={(value) => !value && setCardFor(null)} student={cardFor} onSaved={load} />
      <ConfirmDialog
        open={Boolean(action)}
        onOpenChange={(value) => !value && setAction(null)}
        title={action?.type === 'lost' ? 'Report this card as lost?' : action?.type === 'disable' ? 'Disable this card?' : 'Reactivate this card?'}
        description={
          action?.type === 'reactivate'
            ? `Card ${action?.card?.uid} will be usable at the gate again.`
            : `Card ${action?.card?.uid} will be refused at every checkpoint immediately.`
        }
        confirmLabel={action?.type === 'lost' ? 'Report lost' : action?.type === 'disable' ? 'Disable card' : 'Reactivate'}
        destructive={action?.type !== 'reactivate'}
        onConfirm={runAction}
      />
    </div>
  );
}