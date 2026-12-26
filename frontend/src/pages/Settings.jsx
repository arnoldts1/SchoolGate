import { useEffect, useState } from 'react';
import { Save, Plus, Trash2, Loader2, BellRing } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import PageHeader from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { db, list } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { ALERT_EVENTS } from '@/lib/alerts';
import useSettings from '@/hooks/useSettings';
import { formatStudentId, normalizePrefix } from '@/lib/studentId';

const slug = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'custom';

export default function Settings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useSettings();
  const [form, setForm] = useState(null);
  const [rules, setRules] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!settings || form) return;
    setForm({
      school_name: settings.school_name || '',
      academic_year: settings.academic_year || '',
      timezone: settings.timezone || 'UTC',
      logo_url: settings.logo_url || '',
      alert_emails: (settings.alert_emails || []).join(', '),
      permission_types: settings.permission_types || [],
      default_short_hours: settings.default_short_hours ?? 2,
      overdue_grace_minutes: settings.overdue_grace_minutes ?? 0,
      session_timeout_minutes: settings.session_timeout_minutes ?? 30,
      scanner_terminator: settings.scanner_terminator || 'enter',
      scanner_min_length: settings.scanner_min_length ?? 4,
      scanner_sound: settings.scanner_sound !== false,
      student_id_prefix: settings.student_id_prefix || '',
      student_id_digits: settings.student_id_digits ?? 5,
    });
  }, [settings, form]);

  useEffect(() => {
    list(db.NotificationSetting, {}, { sort: 'label' }).then((rows) => {
      if (rows.length) {
        setRules(
          rows.map((row) => ({
            id: row.id,
            event_type: row.event_type,
            label: row.label || row.event_type,
            email_enabled: row.email_enabled !== false,
            in_app_enabled: row.in_app_enabled !== false,
            severity: row.severity || 'medium',
            recipients: (row.recipients || []).join(', '),
          })),
        );
      }
    });
  }, []);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const payload = {
        school_name: form.school_name.trim(),
        academic_year: form.academic_year.trim(),
        timezone: form.timezone.trim(),
        logo_url: form.logo_url.trim(),
        alert_emails: form.alert_emails
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        permission_types: form.permission_types.map((item) => ({
          value: item.value || slug(item.label),
          label: item.label,
          default_hours: Number(item.default_hours) || 2,
        })),
        default_short_hours: Number(form.default_short_hours) || 2,
        overdue_grace_minutes: Number(form.overdue_grace_minutes) || 0,
        session_timeout_minutes: Number(form.session_timeout_minutes) || 30,
        scanner_terminator: form.scanner_terminator,
        scanner_min_length: Number(form.scanner_min_length) || 4,
        scanner_sound: !!form.scanner_sound,
        student_id_prefix: normalizePrefix(form.student_id_prefix),
        student_id_digits: Number(form.student_id_digits) || 5,
      };
      const row = settings?._row;
      if (row?.id) await db.AppSetting.update(row.id, payload);
      else await db.AppSetting.create(payload);
      await queryClient.invalidateQueries({ queryKey: ['app-settings'] });
      await writeAudit(user, {
        action: 'settings.updated',
        entity_type: 'AppSetting',
        entity_label: 'System settings',
        new_values: { school_name: payload.school_name, timezone: payload.timezone },
      });
      toast({ title: 'Settings saved' });
    } catch (error) {
      toast({ title: 'Could not save settings', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const saveRules = async () => {
    setSaving(true);
    try {
      for (const rule of rules) {
        const payload = {
          event_type: rule.event_type,
          label: rule.label,
          email_enabled: rule.email_enabled,
          in_app_enabled: rule.in_app_enabled,
          severity: rule.severity,
          recipients: rule.recipients
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean),
        };
        if (rule.id) await db.NotificationSetting.update(rule.id, payload);
        else await db.NotificationSetting.create(payload);
      }
      await writeAudit(user, { action: 'settings.notifications_updated', entity_type: 'NotificationSetting', entity_label: 'Notification rules' });
      toast({ title: 'Notification rules saved' });
      const rows = await list(db.NotificationSetting, {}, { sort: 'label' });
      setRules(
        rows.map((row) => ({
          id: row.id,
          event_type: row.event_type,
          label: row.label || row.event_type,
          email_enabled: row.email_enabled !== false,
          in_app_enabled: row.in_app_enabled !== false,
          severity: row.severity || 'medium',
          recipients: (row.recipients || []).join(', '),
        })),
      );
    } catch (error) {
      toast({ title: 'Could not save rules', description: error?.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const addDefaultRules = () => {
    setRules(
      ALERT_EVENTS.map((event) => ({
        event_type: event.value,
        label: event.label,
        email_enabled: true,
        in_app_enabled: true,
        severity: event.severity,
        recipients: '',
      })),
    );
  };

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  if (isLoading || !form) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading settings…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="School identity, permission categories, alert recipients and gate terminal behaviour.">
        <Button onClick={save} disabled={saving}>
          <Save className="mr-1.5 h-4 w-4" /> {saving ? 'Saving…' : 'Save settings'}
        </Button>
      </PageHeader>

      <Tabs defaultValue="school">
        <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:grid-cols-4">
          <TabsTrigger value="school">School</TabsTrigger>
          <TabsTrigger value="permissions">Permissions</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="terminal">Gate terminal</TabsTrigger>
        </TabsList>

        <TabsContent value="school" className="mt-4">
          <div className="card-surface grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <Label htmlFor="school_name">School name</Label>
              <Input id="school_name" value={form.school_name} onChange={(event) => setField('school_name', event.target.value)} />
            </div>
            <div>
              <Label htmlFor="academic_year">Academic year</Label>
              <Input id="academic_year" value={form.academic_year} onChange={(event) => setField('academic_year', event.target.value)} placeholder="2026 / 2027" />
            </div>
            <div>
              <Label htmlFor="timezone">School timezone</Label>
              <Input id="timezone" value={form.timezone} onChange={(event) => setField('timezone', event.target.value)} placeholder="Africa/Accra" />
            </div>
            <div>
              <Label htmlFor="logo_url">Logo URL</Label>
              <Input id="logo_url" value={form.logo_url} onChange={(event) => setField('logo_url', event.target.value)} />
            </div>
            <div className="rounded-xl border border-border p-3 sm:col-span-2">
              <p className="font-heading text-sm font-semibold">Student ID format</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                New students get the keyword followed by a running number. Existing IDs are never changed.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="id_prefix">ID keyword</Label>
                  <Input
                    id="id_prefix"
                    value={form.student_id_prefix}
                    onChange={(event) => setField('student_id_prefix', event.target.value.toUpperCase())}
                    placeholder="KH"
                    className="font-mono uppercase"
                  />
                </div>
                <div>
                  <Label htmlFor="id_digits">Number length</Label>
                  <Input
                    id="id_digits"
                    type="number"
                    min="1"
                    max="12"
                    value={form.student_id_digits}
                    onChange={(event) => setField('student_id_digits', event.target.value)}
                  />
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {normalizePrefix(form.student_id_prefix) ? (
                  <>Next IDs look like <span className="font-mono font-semibold text-foreground">{formatStudentId(form.student_id_prefix, form.student_id_digits, 1)}</span>, {formatStudentId(form.student_id_prefix, form.student_id_digits, 2)}, …</>
                ) : (
                  'Leave the keyword empty to type student IDs by hand.'
                )}
              </p>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="alert_emails">School alert recipients (comma separated)</Label>
              <Input id="alert_emails" value={form.alert_emails} onChange={(event) => setField('alert_emails', event.target.value)} placeholder="principal@school.edu, security@school.edu" />
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Alert emails are sent through the platform email service and the real delivery result is stored on each alert.
                Sending to addresses that are not registered app users requires a connected custom domain on a paid plan.
              </p>
            </div>
            <div>
              <Label htmlFor="session_timeout">Automatic sign-out after inactivity (minutes)</Label>
              <Input id="session_timeout" type="number" min="0" value={form.session_timeout_minutes} onChange={(event) => setField('session_timeout_minutes', event.target.value)} />
            </div>
            <div>
              <Label htmlFor="grace">Overdue grace period (minutes)</Label>
              <Input id="grace" type="number" min="0" value={form.overdue_grace_minutes} onChange={(event) => setField('overdue_grace_minutes', event.target.value)} />
            </div>
            <p className="rounded-xl bg-muted/70 px-3 py-2 text-xs leading-relaxed text-muted-foreground sm:col-span-2">
              Permission times are compared with the time of the device operating the gate. Records keep a server timestamp, but
              authoritative server-side time enforcement requires a trusted backend function, which this workspace's plan does not
              include.
            </p>
          </div>
        </TabsContent>

        <TabsContent value="permissions" className="mt-4">
          <div className="card-surface space-y-4 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-heading text-sm font-semibold">Permission categories</p>
                <p className="text-xs text-muted-foreground">Default duration pre-fills the return time in the leader form.</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    permission_types: [...prev.permission_types, { value: '', label: '', default_hours: 2 }],
                  }))
                }
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Add
              </Button>
            </div>
            <div className="space-y-2">
              {form.permission_types.map((item, index) => (
                <div key={index} className="flex flex-wrap items-end gap-2 rounded-xl border border-border p-2.5">
                  <div className="min-w-0 flex-1">
                    <Label className="text-[11px]">Label</Label>
                    <Input
                      value={item.label}
                      onChange={(event) =>
                        setForm((prev) => {
                          const next = [...prev.permission_types];
                          next[index] = { ...next[index], label: event.target.value };
                          return { ...prev, permission_types: next };
                        })
                      }
                    />
                  </div>
                  <div className="w-24">
                    <Label className="text-[11px]">Hours</Label>
                    <Input
                      type="number"
                      min="1"
                      value={item.default_hours}
                      onChange={(event) =>
                        setForm((prev) => {
                          const next = [...prev.permission_types];
                          next[index] = { ...next[index], default_hours: event.target.value };
                          return { ...prev, permission_types: next };
                        })
                      }
                    />
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        permission_types: prev.permission_types.filter((_, position) => position !== index),
                      }))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="max-w-xs">
              <Label htmlFor="short_hours">Default short permission (hours)</Label>
              <Input id="short_hours" type="number" min="1" value={form.default_short_hours} onChange={(event) => setField('default_short_hours', event.target.value)} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="notifications" className="mt-4">
          <div className="card-surface space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-heading text-sm font-semibold">Security alert rules</p>
                <p className="text-xs text-muted-foreground">Every event always lands in the staff alert inbox; email is optional per rule.</p>
              </div>
              <div className="flex gap-2">
                {rules.length === 0 && (
                  <Button size="sm" variant="outline" onClick={addDefaultRules}>
                    <BellRing className="mr-1 h-3.5 w-3.5" /> Add default rules
                  </Button>
                )}
                <Button size="sm" onClick={saveRules} disabled={saving || rules.length === 0}>Save rules</Button>
              </div>
            </div>
            {rules.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No rules yet. Defaults cover every security event SchoolGate can raise.
              </p>
            ) : (
              <div className="space-y-2">
                {rules.map((rule, index) => (
                  <div key={rule.event_type} className="rounded-xl border border-border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">{rule.label}</p>
                        <p className="text-[11px] text-muted-foreground">{rule.event_type}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-xs text-muted-foreground">
                          In-app
                          <Switch
                            checked={rule.in_app_enabled}
                            onCheckedChange={(value) =>
                              setRules((prev) => prev.map((item, position) => (position === index ? { ...item, in_app_enabled: value } : item)))
                            }
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-muted-foreground">
                          Email
                          <Switch
                            checked={rule.email_enabled}
                            onCheckedChange={(value) =>
                              setRules((prev) => prev.map((item, position) => (position === index ? { ...item, email_enabled: value } : item)))
                            }
                          />
                        </label>
                      </div>
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <Select
                        value={rule.severity}
                        onValueChange={(value) =>
                          setRules((prev) => prev.map((item, position) => (position === index ? { ...item, severity: value } : item)))
                        }
                      >
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="critical">Critical</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        value={rule.recipients}
                        placeholder="Extra recipients (comma separated)"
                        onChange={(event) =>
                          setRules((prev) => prev.map((item, position) => (position === index ? { ...item, recipients: event.target.value } : item)))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="terminal" className="mt-4">
          <div className="card-surface grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <Label>Scanner terminator</Label>
              <Select value={form.scanner_terminator} onValueChange={(value) => setField('scanner_terminator', value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="enter">Enter / carriage return (most USB readers)</SelectItem>
                  <SelectItem value="tab">Tab</SelectItem>
                  <SelectItem value="none">No terminator — submit automatically</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="min_length">Minimum UID length</Label>
              <Input id="min_length" type="number" min="3" value={form.scanner_min_length} onChange={(event) => setField('scanner_min_length', event.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={form.scanner_sound} onCheckedChange={(value) => setField('scanner_sound', value)} />
              Play a confirmation tone at the gate
            </label>
            <p className="text-xs leading-relaxed text-muted-foreground sm:col-span-2">
              Gate mode works with USB keyboard-emulation readers, Bluetooth readers paired as keyboards, and manual UID entry.
              USB serial and network readers need a local gateway or a trusted backend function and are not part of this build.
            </p>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}