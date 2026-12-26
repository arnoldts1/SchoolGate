import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, ClipboardList, ShieldX, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { db, list } from '@/lib/db';
import { effectivePermissionStatus, permissionTypeLabel } from '@/lib/domain';
import { fmtShort } from '@/lib/format';
import { PERMISSION_STATUS_TONE } from '@/lib/status';
import PageHeader from '@/components/PageHeader';
import EmptyState from '@/components/EmptyState';
import StatusBadge from '@/components/StatusBadge';
import StudentPickerDialog from '@/components/students/StudentPickerDialog';
import PermissionDialog from '@/components/permissions/PermissionDialog';
import RevokeDialog from '@/components/permissions/RevokeDialog';
import StudentDrawer from '@/components/students/StudentDrawer';
import useSettings from '@/hooks/useSettings';

export default function Permissions() {
  const { data: settings } = useSettings();
  const types = settings?.permission_types || [];
  const [rows, setRows] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('all');
  const [type, setType] = useState('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [grantFor, setGrantFor] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [drawerId, setDrawerId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const permissions = await list(db.StudentPermission, {}, { sort: '-departure_at', limit: 150 });
      const ids = permissions.map((permission) => permission.id);
      const linked = ids.length ? await list(db.MovementRecord, { permission_id: { $in: ids } }) : [];
      setRows(permissions);
      setMovements(linked);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const now = new Date();
  const filtered = useMemo(() => {
    const q = term.trim().toLowerCase();
    return rows.filter((permission) => {
      const derived = effectivePermissionStatus(permission, movements, now);
      if (status !== 'all' && derived !== status) return false;
      if (type !== 'all' && permission.permission_type !== type) return false;
      if (!q) return true;
      return [permission.student_name, permission.student_number, permission.permission_code, permission.destination]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [rows, movements, status, type, term]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Permissions"
        description="Permissions are awarded by a school leader to a student in person — students never request them in the app."
      >
        <Button onClick={() => setPickerOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Grant permission
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Search student, code or destination" className="h-10 pl-9" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-10 sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="revoked">Revoked</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="h-10 sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {types.map((item) => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 px-5 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading permissions…
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No permissions match"
            description="Award a permission by finding the student who came to see you."
            action={<Button onClick={() => setPickerOpen(true)}><Plus className="mr-1.5 h-4 w-4" /> Grant permission</Button>}
          />
        ) : (
          <ul className="divide-y divide-border">
            {filtered.map((permission) => {
              const derived = effectivePermissionStatus(permission, movements, now);
              return (
                <li key={permission.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                  <button type="button" onClick={() => setDrawerId(permission.student_id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-sm font-medium text-foreground">{permission.student_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {permission.student_number} · {permissionTypeLabel(permission)} · {fmtShort(permission.departure_at)} → {fmtShort(permission.expected_return_at)}
                      {permission.destination ? ` · ${permission.destination}` : ''}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {permission.permission_code} {permission.approved_by_name ? `· awarded by ${permission.approved_by_name}` : ''}
                    </p>
                  </button>
                  <StatusBadge tone={PERMISSION_STATUS_TONE[derived] || 'gray'}>{derived}</StatusBadge>
                  {derived === 'approved' && (
                    <Button size="sm" variant="outline" onClick={() => setRevokeTarget(permission)}>
                      <ShieldX className="mr-1 h-3.5 w-3.5" /> Revoke
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <StudentPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Grant a permission"
        description="Find the student who is in front of you, verify their identity, then complete the permission form."
        onSelect={(student) => setGrantFor(student)}
      />
      <PermissionDialog open={Boolean(grantFor)} onOpenChange={(value) => !value && setGrantFor(null)} student={grantFor} onSaved={load} />
      <RevokeDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(value) => !value && setRevokeTarget(null)}
        permission={revokeTarget}
        onSaved={load}
      />
      <StudentDrawer open={Boolean(drawerId)} onOpenChange={(value) => !value && setDrawerId(null)} studentId={drawerId} onRevoke={setRevokeTarget} />
    </div>
  );
}