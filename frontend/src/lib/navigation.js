import {
  LayoutDashboard,
  Users,
  CreditCard,
  ClipboardList,
  Radar,
  ScanLine,
  ShieldAlert,
  History,
  ScrollText,
  UserCog,
  DoorOpen,
  BarChart3,
  Settings,
  Search,
  Download,
} from 'lucide-react';

export const ROLE = {
  admin: 'administrator',
  leader: 'leader',
  gate: 'gate_operator',
  student: 'student',
  none: 'none',
};

export const ROLE_LABEL = {
  administrator: 'Administrator',
  leader: 'School leader',
  gate_operator: 'Gate security',
  student: 'Student',
  none: 'No access',
};

export const ASSIGNABLE_ROLES = [
  { value: 'administrator', label: 'Administrator' },
  { value: 'leader', label: 'School leader' },
  { value: 'gate_operator', label: 'Gate security' },
  { value: 'student', label: 'Student' },
];

// The app-level role lives on the User record as `staff_role` and is locked
// server-side, so it can only be changed by an administrator or a trusted
// backend function.
export function roleOf(user) {
  if (!user) return ROLE.none;
  if (user.staff_role) return user.staff_role;
  return user.role === 'admin' ? ROLE.admin : ROLE.none;
}

export const isAdmin = (user) => roleOf(user) === ROLE.admin;
export const isLeader = (user) => roleOf(user) === ROLE.leader;
export const canAwardPermissions = (user) => [ROLE.admin, ROLE.leader].includes(roleOf(user));

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, roles: ['administrator', 'leader'] },
  { to: '/students', label: 'Students', icon: Users, roles: ['administrator', 'leader'] },
  { to: '/cards', label: 'RFID cards', icon: CreditCard, roles: ['administrator', 'leader'] },
  { to: '/permissions', label: 'Permissions', icon: ClipboardList, roles: ['administrator', 'leader'] },
  { to: '/monitor', label: 'Movement monitor', icon: Radar, roles: ['administrator', 'leader'] },
  { to: '/gate', label: 'Gate mode', icon: ScanLine, roles: ['administrator', 'leader', 'gate_operator'] },
  { to: '/verify', label: 'Verify permission', icon: Search, roles: ['administrator', 'leader', 'gate_operator'] },
  { to: '/alerts', label: 'Security alerts', icon: ShieldAlert, roles: ['administrator', 'leader', 'gate_operator'] },
  { to: '/logs', label: 'Movement logs', icon: History, roles: ['administrator', 'leader'] },
  { to: '/audit', label: 'Audit log', icon: ScrollText, roles: ['administrator'] },
  { to: '/users', label: 'Users & roles', icon: UserCog, roles: ['administrator'] },
  { to: '/checkpoints', label: 'Checkpoints', icon: DoorOpen, roles: ['administrator'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['administrator', 'leader'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['administrator'] },
  { to: '/admin/project-snapshot', label: 'Snapshot & migration', icon: Download, roles: ['administrator'] },
];

export function navForRole(role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export const PERMISSION_TYPES = [
  { value: 'short', label: 'Short permission' },
  { value: 'going_home', label: 'Going home' },
  { value: 'long_term', label: 'Long-term permission' },
  { value: 'emergency', label: 'Emergency permission' },
  { value: 'special', label: 'Special permission' },
];

export const PERMISSION_TYPE_LABEL = PERMISSION_TYPES.reduce((acc, item) => {
  acc[item.value] = item.label;
  return acc;
}, {});