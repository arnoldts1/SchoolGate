import { supabase } from '@/api/supabase';
import { db, list } from '@/lib/db';

export const ALERT_EVENTS = [
  { value: 'unauthorized_attempt', label: 'Unauthorised departure attempt', severity: 'high' },
  { value: 'unknown_card', label: 'Unknown RFID card scanned', severity: 'high' },
  { value: 'lost_card', label: 'Reported-lost card used', severity: 'high' },
  { value: 'disabled_card', label: 'Disabled or revoked card used', severity: 'high' },
  { value: 'revoked_permission_attempt', label: 'Revoked permission presented', severity: 'high' },
  { value: 'expired_permission_attempt', label: 'Expired permission presented', severity: 'medium' },
  { value: 'overdue_return', label: 'Overdue return', severity: 'medium' },
  { value: 'movement_discrepancy', label: 'Movement discrepancy', severity: 'medium' },
  { value: 'suspect_movement', label: 'Suspected unauthorised movement', severity: 'high' },
  { value: 'duplicate_exit', label: 'Duplicate exit attempt', severity: 'low' },
];

export async function getSettings() {
  const rows = await list(db.AppSetting, {}, { limit: 1 });
  return rows[0] || null;
}

export async function getNotificationRules() {
  return list(db.NotificationSetting, {});
}

export async function sendStaffEmail({ subject, body, extraRecipients = [], alertEmails = [] }) {
  const recipients = Array.from(
    new Set([...alertEmails, ...extraRecipients].filter((value) => !!value && String(value).includes('@'))),
  ).slice(0, 5);
  if (!recipients.length) return { status: 'no_recipients', detail: 'No school alert recipients configured.' };
  const outcomes = [];
  for (const to of recipients) {
    try {
      await base44SendEmail(to, subject, body);
      outcomes.push({ to, ok: true });
    } catch (error) {
      outcomes.push({ to, ok: false, detail: error?.message || 'Send failed' });
    }
  }
  const failed = outcomes.filter((item) => !item.ok);
  const status = failed.length === 0 ? 'sent' : failed.length === outcomes.length ? 'failed' : 'partially_sent';
  return { status, detail: failed.map((item) => `${item.to}: ${item.detail}`).join(' · '), outcomes };
}

async function base44SendEmail(to, subject, body) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.functions.invoke('send-email', {
    body: { to, subject, body, category: 'transactional' },
  });
  if (error) throw error;
  return data;
}

export async function notifyStudent(student, { type, title, message, link, relatedId }) {
  if (!student?.user_id) return false;
  try {
    await db.Notification.create({
      recipient_id: student.user_id,
      notification_type: type || 'permission',
      title,
      message: message || '',
      link: link || '/portal',
      related_entity_id: relatedId || '',
    });
    return true;
  } catch (error) {
    console.error('Student notification failed:', error?.message || error);
    return false;
  }
}

// Creates the alert record, notifies the staff inbox (the Security alerts
// screen) and attempts the school email. The real delivery result is stored on
// the alert so nobody can claim an email went out when it did not.
export async function raiseAlert(input) {
  const [settings, rules] = await Promise.all([getSettings().catch(() => null), getNotificationRules().catch(() => [])]);
  const rule = rules.find((item) => item.event_type === input.alert_type);
  const definition = ALERT_EVENTS.find((item) => item.value === input.alert_type);

  let alert;
  try {
    alert = await db.SecurityAlert.create({
      alert_type: input.alert_type,
      title: input.title,
      description: input.description || '',
      severity: input.severity || rule?.severity || definition?.severity || 'medium',
      category: input.category || 'confirmed_attempt',
      student_id: input.student?.id || '',
      student_name: input.student?.full_name || '',
      student_number: input.student?.student_number || '',
      checkpoint_id: input.checkpoint?.id || '',
      checkpoint_name: input.checkpoint?.name || '',
      operator_id: input.operator?.id || '',
      operator_name: input.operator?.name || '',
      permission_id: input.permission_id || '',
      movement_id: input.movement_id || '',
      status: 'open',
      email_status: 'pending',
    });
  } catch (error) {
    console.error('Alert creation failed:', error?.message || error);
    return null;
  }

  const emailEnabled = rule ? rule.email_enabled !== false : true;
  if (emailEnabled) {
    const lines = [
      input.description || '',
      input.student ? `Student: ${input.student.full_name} (${input.student.student_number})` : '',
      input.checkpoint ? `Checkpoint: ${input.checkpoint.name}` : '',
      input.operator ? `Operator: ${input.operator.name}` : '',
      `Recorded: ${new Date().toISOString()}`,
      '',
      'Open SchoolGate → Security alerts to review this event.',
    ].filter(Boolean);
    const result = await sendStaffEmail({
      subject: `[SchoolGate] ${input.title}`,
      body: lines.join('\n'),
      extraRecipients: rule?.recipients || [],
      alertEmails: settings?.alert_emails || [],
    });
    try {
      await db.SecurityAlert.update(alert.id, {
        email_status: result.status === 'sent' ? 'sent' : result.status,
      });
    } catch (error) {
      console.error('Could not store email status:', error?.message || error);
    }
    return { ...alert, email_status: result.status, email_detail: result.detail };
  }

  try {
    await db.SecurityAlert.update(alert.id, { email_status: 'disabled' });
  } catch {
    /* status already recorded */
  }
  return { ...alert, email_status: 'disabled' };
}