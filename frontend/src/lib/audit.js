import { entities } from '@/api/supabase';
import { roleOf } from '@/lib/navigation';

// Append-only from the app's point of view: no screen edits or deletes audit
// entries, and the entity refuses deletions at the database level.
export async function writeAudit(user, entry) {
  if (!user) return;
  try {
    await entities.AuditLog.create({
      actor_id: user.id,
      actor_name: user.full_name || user.email || 'Unknown',
      actor_role: roleOf(user),
      action: entry.action,
      entity_type: entry.entity_type,
      entity_id: entry.entity_id || '',
      entity_label: entry.entity_label || '',
      previous_values: entry.previous_values || {},
      new_values: entry.new_values || {},
      reason: entry.reason || '',
    });
  } catch (error) {
    console.error('Audit write failed:', error?.message || error);
  }
}