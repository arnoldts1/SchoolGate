import { useQuery } from '@tanstack/react-query';
import { db, list } from '@/lib/db';

export const DEFAULT_SETTINGS = {
  school_name: 'SchoolGate',
  academic_year: '',
  timezone: 'UTC',
  student_id_prefix: '',
  student_id_digits: 5,
  alert_emails: [],
  permission_types: [
    { value: 'short', label: 'Short permission', default_hours: 2 },
    { value: 'going_home', label: 'Going home', default_hours: 56 },
    { value: 'long_term', label: 'Long-term permission', default_hours: 168 },
    { value: 'emergency', label: 'Emergency permission', default_hours: 4 },
    { value: 'special', label: 'Special permission', default_hours: 8 },
  ],
  default_short_hours: 2,
  overdue_grace_minutes: 0,
  session_timeout_minutes: 30,
  scanner_terminator: 'enter',
  scanner_min_length: 4,
  scanner_sound: true,
};

export async function fetchSettings() {
  const rows = await list(db.AppSetting, {}, { limit: 1 });
  return rows[0] || null;
}

export default function useSettings() {
  return useQuery({
    queryKey: ['app-settings'],
    queryFn: async () => {
      const row = await fetchSettings();
      return { ...DEFAULT_SETTINGS, ...(row || {}), _row: row };
    },
    staleTime: 60_000,
  });
}