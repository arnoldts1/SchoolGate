export const STUDENT_STATUS_TONE = {
  active: 'green',
  suspended: 'amber',
  archived: 'gray',
  graduated: 'blue',
  transferred: 'gray',
};

export const CARD_STATUS_TONE = {
  active: 'green',
  lost: 'red',
  disabled: 'amber',
  revoked: 'red',
  replaced: 'gray',
  unassigned: 'gray',
};

export const PERMISSION_STATUS_TONE = {
  approved: 'green',
  pending: 'blue',
  revoked: 'red',
  expired: 'gray',
  completed: 'blue',
  cancelled: 'gray',
};

export const ALERT_SEVERITY_TONE = {
  critical: 'red',
  high: 'red',
  medium: 'amber',
  low: 'blue',
};

export const ALERT_STATUS_TONE = {
  open: 'red',
  acknowledged: 'blue',
  resolved: 'green',
};

export const CHECKPOINT_TYPE_LABEL = {
  entry: 'Entry only',
  exit: 'Exit only',
  combined: 'Entry & exit',
};

export const CARD_STATUS_LABEL = {
  active: 'Active',
  lost: 'Reported lost',
  disabled: 'Disabled',
  revoked: 'Revoked',
  replaced: 'Replaced',
  unassigned: 'Unassigned',
};

export const DENIAL_REASON_LABEL = {
  no_permission: 'No valid permission',
  permission_revoked: 'Permission revoked',
  permission_expired: 'Permission expired',
  permission_not_yet_valid: 'Permission not yet valid',
  permission_already_used: 'Permission already used',
  already_outside: 'Student already outside',
  card_lost: 'Card reported lost',
  card_disabled: 'Card disabled',
  card_revoked: 'Card revoked',
  card_unassigned: 'Card not assigned',
  student_inactive: 'Student not active',
  unknown_uid: 'Unknown RFID card',
  checkpoint_mismatch: 'Checkpoint does not allow this movement',
  no_open_movement: 'No open departure to close',
  duplicate_scan: 'Duplicate scan',
};