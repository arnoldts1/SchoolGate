import { useEffect, useState } from 'react';
import { Plus, Download, Upload, Search, Eye, Pencil, CreditCard, ClipboardList, Archive, Loader2, GraduationCap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { db } from '@/lib/db';
import { searchStudents } from '@/lib/queries';
import { writeAudit } from '@/lib/audit';
import { exportCsv } from '@/lib/csv';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import StatusBadge from '@/components/StatusBadge';
import StudentFormDialog from '@/components/students/StudentFormDialog';
import BulkImportDialog from '@/components/students/BulkImportDialog';
import StudentDrawer from '@/components/students/StudentDrawer';
import PermissionDialog from '@/components/permissions/PermissionDialog';
import CardDialog from '@/components/cards/CardDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { STUDENT_STATUS_TONE } from '@/lib/status';

export default function Students() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [term, setTerm] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [drawerId, setDrawerId] = useState(null);
  const [permissionFor, setPermissionFor] = useState(null);
  const [cardFor, setCardFor] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);

  const load = async (query) => {
    setLoading(true);
    setError(null);
    try {
      setItems(await searchStudents(query, { limit: 50 }));
    } catch (err) {
      setError(err?.message || 'Could not load students');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => load(term), 300);
    return () => clearTimeout(timer);
  }, [term]);

  const archive = async () => {
    if (!archiveTarget) return;
    await db.Student.update(archiveTarget.id, { status: 'archived' });
    await writeAudit(user, {
      action: 'student.archived',
      entity_type: 'Student',
      entity_id: archiveTarget.id,
      entity_label: archiveTarget.full_name,
      previous_values: { status: archiveTarget.status },
      new_values: { status: 'archived' },
    });
    toast({ title: 'Student archived', description: 'Movement history is preserved.' });
    setArchiveTarget(null);
    load(term);
  };

  const exportList = () => {
    exportCsv(
      `schoolgate-students-${new Date().toISOString().slice(0, 10)}`,
      [
        { key: 'student_number', label: 'Student ID' },
        { key: 'full_name', label: 'Full name' },
        { key: 'class_name', label: 'Class' },
        { key: 'department', label: 'Department' },
        { key: 'status', label: 'Status' },
        { key: 'state', label: 'Movement state', value: (row) => (row.movement ? 'outside' : 'inside') },
        { key: 'card', label: 'RFID UID', value: (row) => row.card?.uid || '' },
        { key: 'guardian_name', label: 'Guardian' },
        { key: 'guardian_phone', label: 'Guardian phone' },
      ],
      items,
    );
    writeAudit(user, { action: 'report.exported', entity_type: 'Student', entity_label: 'Student registry export' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Students"
        description="Search by name, student ID or RFID UID. Records are archived rather than deleted so movement history stays trustworthy."
      >
        <Button variant="outline" onClick={() => setImportOpen(true)}>
          <Upload className="mr-1.5 h-4 w-4" /> Bulk upload
        </Button>
        <Button variant="outline" onClick={exportList} disabled={!items.length}>
          <Download className="mr-1.5 h-4 w-4" /> Export
        </Button>
        <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus className="mr-1.5 h-4 w-4" /> Add student
        </Button>
      </PageHeader>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Search students…" className="h-11 pl-9" />
      </div>

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 px-5 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading students…
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No students found"
            description="Add your first student, or try a different search term."
            action={<Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus className="mr-1.5 h-4 w-4" /> Add student</Button>}
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((student) => (
              <li key={student.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  {student.photo_url ? (
                    <img src={student.photo_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (student.full_name || '?').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{student.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {student.student_number} · {student.class_name || 'No class'} · {student.card ? student.card.uid : 'No card'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone={student.movement ? 'amber' : 'green'}>{student.movement ? 'Outside' : 'Inside'}</StatusBadge>
                  <StatusBadge tone={STUDENT_STATUS_TONE[student.status] || 'gray'} dot={false}>{student.status}</StatusBadge>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" onClick={() => setDrawerId(student.id)} title="View profile">
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => { setEditing(student); setFormOpen(true); }} title="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setCardFor(student)} title="RFID card">
                    <CreditCard className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setPermissionFor(student)} title="Grant permission">
                    <ClipboardList className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setArchiveTarget(student)} title="Archive">
                    <Archive className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <StudentFormDialog open={formOpen} onOpenChange={setFormOpen} student={editing} onSaved={() => load(term)} />
      <BulkImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={() => load(term)} />
      <StudentDrawer
        open={Boolean(drawerId)}
        onOpenChange={(value) => !value && setDrawerId(null)}
        studentId={drawerId}
        onEdit={(student) => { setDrawerId(null); setEditing(student); setFormOpen(true); }}
        onGrant={(student) => { setDrawerId(null); setPermissionFor(student); }}
        onCard={(student) => { setDrawerId(null); setCardFor(student); }}
      />
      <PermissionDialog open={Boolean(permissionFor)} onOpenChange={(value) => !value && setPermissionFor(null)} student={permissionFor} onSaved={() => load(term)} />
      <CardDialog open={Boolean(cardFor)} onOpenChange={(value) => !value && setCardFor(null)} student={cardFor} onSaved={() => load(term)} />
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(value) => !value && setArchiveTarget(null)}
        title="Archive this student?"
        description={`${archiveTarget?.full_name || ''} keeps all movement and permission history. They will no longer be able to scan through the gate.`}
        confirmLabel="Archive student"
        destructive
        onConfirm={archive}
      />
    </div>
  );
}