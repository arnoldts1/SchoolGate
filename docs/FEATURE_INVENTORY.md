# Feature inventory

Derived from the actual source in this archive. Evidence links are files, not descriptions.

| Item | Value |
| --- | --- |
| Features fully implemented | 23 |
| Partially implemented | 0 |
| Not implemented / not used | 0 |

| Area | Feature | Status | Runs on | Evidence |
| --- | --- | --- | --- | --- |
| Access | Authentication (email/password, OTP, Google, MFA, password reset) | Fully implemented | Base44 Auth | `src/pages/Login.jsx`<br>`src/pages/Register.jsx`<br>`src/pages/ResetPassword.jsx`<br>`src/lib/authMfa.js` |
| Access | Role-based access control (administrator, leader, gate security, student) | Fully implemented | Base44 RLS + client guards | `src/lib/navigation.js`<br>`src/components/RequireRole.jsx`<br>`src/lib/AuthContext.jsx` |
| Students | Student registry with profiles, guardian contacts and search | Fully implemented | Base44 data | `src/pages/Students.jsx`<br>`src/components/students/StudentFormDialog.jsx`<br>`src/lib/queries.js` |
| Students | Search by name, school ID and RFID UID | Fully implemented | Base44 data | `src/components/students/StudentSearch.jsx`<br>`src/lib/queries.js` |
| Students | Student ID generation from a configurable prefix | Fully implemented | None (client logic) | `src/lib/studentId.js` |
| Students | Bulk CSV student import with column mapping and preview | Fully implemented | Base44 data | `src/components/students/BulkImportDialog.jsx`<br>`src/lib/studentImport.js`<br>`src/lib/csvParse.js` |
| RFID | RFID card assignment, replacement and status control | Fully implemented | Base44 data | `src/pages/Cards.jsx`<br>`src/components/cards/CardDialog.jsx` |
| RFID | Gate scanning with keyboard-wedge readers (USB and Android POS) | Fully implemented | Base44 data | `src/pages/GateMode.jsx`<br>`src/lib/gateEngine.js`<br>`src/components/gate/ScanResult.jsx` |
| RFID | Duplicate scan suppression and duplicate-exit detection | Fully implemented | None (client + data) | `src/pages/GateMode.jsx`<br>`src/lib/gateEngine.js` |
| RFID | Attendance recording with exit and entry history | Fully implemented | Base44 data | `src/pages/Logs.jsx`<br>`src/lib/gateEngine.js`<br>`src/lib/queries.js` |
| Permissions | Permission issuing, extension, revocation and lifecycle | Fully implemented | Base44 data | `src/pages/Permissions.jsx`<br>`src/components/permissions/PermissionDialog.jsx`<br>`src/components/permissions/RevokeDialog.jsx` |
| Gate | Permission verification and verdict for gate staff | Fully implemented | Base44 data | `src/pages/Verify.jsx`<br>`src/lib/domain.js` |
| Gate | Live movement monitor with outside list and overdue highlighting | Fully implemented | Base44 data | `src/pages/Monitor.jsx`<br>`src/lib/queries.js` |
| Security | Security alerts for denials, escape attempts and overdue returns | Fully implemented | Base44 data | `src/pages/Alerts.jsx`<br>`src/lib/alerts.js`<br>`src/lib/gateEngine.js` |
| Notifications | School email notifications for security events | Fully implemented | Base44 SendEmail | `src/lib/alerts.js` |
| Notifications | In-app notifications for students and staff | Fully implemented | Base44 data | `src/lib/alerts.js`<br>`src/pages/StudentPortal.jsx` |
| Governance | Append-only audit log of sensitive operations | Fully implemented | Base44 data | `src/pages/Audit.jsx`<br>`src/lib/audit.js` |
| Governance | User management, invitations and student account linking | Fully implemented | Base44 Auth | `src/pages/Users.jsx` |
| Governance | Checkpoint (gate terminal) configuration | Fully implemented | Base44 data | `src/pages/Checkpoints.jsx` |
| Governance | School settings, permission defaults and alert rules | Fully implemented | Base44 data | `src/pages/Settings.jsx`<br>`src/hooks/useSettings.js` |
| Governance | Reports and statistics | Fully implemented | Base44 data | `src/pages/Reports.jsx` |
| Student | Student self-service portal | Fully implemented | Base44 data | `src/pages/StudentPortal.jsx` |
| Administration | Project export and migration centre | Fully implemented | Base44 private storage | `src/pages/ProjectExport.jsx`<br>`src/lib/exportArchive.js`<br>`src/lib/zipWriter.js` |
| Platform | Live push updates (realtime subscriptions) | Not implemented | Not used: dashboards poll | — |
| Storage | Student photo file uploads | Not implemented | Not used: photo URLs are stored as text | — |
| Platform | Scheduled jobs and background automation | Not implemented | None defined (no backend functions or workflows) | — |
| Platform | Server-side backend functions | Not implemented | None defined (business logic runs in the browser; RLS guards the data) | — |

## Pages and routes

| Route | Page file |
| --- | --- |
| `/login` | `Login` |
| `/register` | `Register` |
| `/forgot-password` | `ForgotPassword` |
| `/reset-password` | `ResetPassword` |
| `/` | `HomeRoute` |
| `/students` | `RequireRole` |
| `/cards` | `RequireRole` |
| `/permissions` | `RequireRole` |
| `/monitor` | `RequireRole` |
| `/verify` | `RequireRole` |
| `/alerts` | `RequireRole` |
| `/logs` | `RequireRole` |
| `/audit` | `RequireRole` |
| `/users` | `RequireRole` |
| `/checkpoints` | `RequireRole` |
| `/reports` | `RequireRole` |
| `/settings` | `RequireRole` |
| `/admin/project-snapshot` | `RequireRole` |
| `/admin/project-export` | `RequireRole` |
| `/gate` | `RequireRole` |
| `/portal` | `RequireRole` |
| `*` | `PageNotFound` |

## Page files

- `src/pages/Alerts.jsx`
- `src/pages/Audit.jsx`
- `src/pages/Cards.jsx`
- `src/pages/Checkpoints.jsx`
- `src/pages/Dashboard.jsx`
- `src/pages/ForgotPassword.jsx`
- `src/pages/GateMode.jsx`
- `src/pages/Login.jsx`
- `src/pages/Logs.jsx`
- `src/pages/Mfa.jsx`
- `src/pages/Monitor.jsx`
- `src/pages/NoAccess.jsx`
- `src/pages/OAuthConsent.jsx`
- `src/pages/Permissions.jsx`
- `src/pages/ProjectExport.jsx`
- `src/pages/ProjectSnapshot.jsx`
- `src/pages/Register.jsx`
- `src/pages/Reports.jsx`
- `src/pages/ResetPassword.jsx`
- `src/pages/Settings.jsx`
- `src/pages/StudentPortal.jsx`
- `src/pages/Students.jsx`
- `src/pages/Users.jsx`
- `src/pages/Verify.jsx`

## Component groups

| Group | Files |
| --- | --- |
| `src/components/root` | 16 |
| `src/components/CardDialog.jsx` | 1 |
| `src/components/AdminDashboard.jsx` | 1 |
| `src/components/LeaderDashboard.jsx` | 1 |
| `src/components/ExportResult.jsx` | 1 |
| `src/components/OptionPicker.jsx` | 1 |
| `src/components/OverviewGrid.jsx` | 1 |
| `src/components/ProgressList.jsx` | 1 |
| `src/components/ScanResult.jsx` | 1 |
| `src/components/PermissionDialog.jsx` | 1 |
| `src/components/RevokeDialog.jsx` | 1 |
| `src/components/DataExportCard.jsx` | 1 |
| `src/components/FactsGrid.jsx` | 1 |
| `src/components/SectionCards.jsx` | 1 |
| `src/components/SnapshotDialogs.jsx` | 1 |
| `src/components/SnapshotHistory.jsx` | 1 |
| `src/components/SnapshotProgress.jsx` | 1 |
| `src/components/SnapshotResult.jsx` | 1 |
| `src/components/BulkImportDialog.jsx` | 1 |
| `src/components/StudentDrawer.jsx` | 1 |
| `src/components/StudentFormDialog.jsx` | 1 |
| `src/components/StudentPickerDialog.jsx` | 1 |
| `src/components/StudentSearch.jsx` | 1 |
| `src/components/import` | 3 |
| `src/components/accordion.jsx` | 1 |
| `src/components/alert-dialog.jsx` | 1 |
| `src/components/alert.jsx` | 1 |
| `src/components/aspect-ratio.jsx` | 1 |
| `src/components/avatar.jsx` | 1 |
| `src/components/badge.jsx` | 1 |
| `src/components/breadcrumb.jsx` | 1 |
| `src/components/button.jsx` | 1 |
| `src/components/calendar.jsx` | 1 |
| `src/components/card.jsx` | 1 |
| `src/components/carousel.jsx` | 1 |
| `src/components/chart.jsx` | 1 |
| `src/components/checkbox.jsx` | 1 |
| `src/components/collapsible.jsx` | 1 |
| `src/components/command.jsx` | 1 |
| `src/components/context-menu.jsx` | 1 |
| `src/components/dialog.jsx` | 1 |
| `src/components/drawer.jsx` | 1 |
| `src/components/dropdown-menu.jsx` | 1 |
| `src/components/form.jsx` | 1 |
| `src/components/hover-card.jsx` | 1 |
| `src/components/image.jsx` | 1 |
| `src/components/input-otp.jsx` | 1 |
| `src/components/input.jsx` | 1 |
| `src/components/label.jsx` | 1 |
| `src/components/menubar.jsx` | 1 |
| `src/components/navigation-menu.jsx` | 1 |
| `src/components/pagination.jsx` | 1 |
| `src/components/popover.jsx` | 1 |
| `src/components/progress.jsx` | 1 |
| `src/components/radio-group.jsx` | 1 |
| `src/components/resizable.jsx` | 1 |
| `src/components/responsive-image.jsx` | 1 |
| `src/components/scroll-area.jsx` | 1 |
| `src/components/select.jsx` | 1 |
| `src/components/separator.jsx` | 1 |
| `src/components/sheet.jsx` | 1 |
| `src/components/sidebar.jsx` | 1 |
| `src/components/skeleton.jsx` | 1 |
| `src/components/slider.jsx` | 1 |
| `src/components/sonner.jsx` | 1 |
| `src/components/switch.jsx` | 1 |
| `src/components/table.jsx` | 1 |
| `src/components/tabs.jsx` | 1 |
| `src/components/textarea.jsx` | 1 |
| `src/components/toast.jsx` | 1 |
| `src/components/toaster.jsx` | 1 |
| `src/components/toggle-group.jsx` | 1 |
| `src/components/toggle.jsx` | 1 |
| `src/components/tooltip.jsx` | 1 |
| `src/components/use-responsive-image.jsx` | 1 |
| `src/components/use-toast.jsx` | 1 |

## Domain modules

- `src/lib/AuthContext.jsx`
- `src/lib/PageNotFound.jsx`
- `src/lib/alerts.js`
- `src/lib/app-params.js`
- `src/lib/audit.js`
- `src/lib/authMfa.js`
- `src/lib/authMfaFlow.js`
- `src/lib/authReturnTo.js`
- `src/lib/csv.js`
- `src/lib/csvParse.js`
- `src/lib/db.js`
- `src/lib/domain.js`
- `src/lib/exportArchive.js`
- `src/lib/format.js`
- `src/lib/gateEngine.js`
- `src/lib/navigation.js`
- `src/lib/queries.js`
- `src/lib/query-client.js`
- `src/lib/snapshot/assemble.js`
- `src/lib/snapshot/docs.js`
- `src/lib/snapshot/facts.js`
- `src/lib/snapshot/runSnapshot.js`
- `src/lib/snapshot/supabase.js`
- `src/lib/status.js`
- `src/lib/studentId.js`
- `src/lib/studentImport.js`
- `src/lib/utils.js`
- `src/lib/zipWriter.js`

## Hooks

- `src/hooks/use-mobile.jsx`
- `src/hooks/use-size.jsx`
- `src/hooks/useIdleLogout.js`
- `src/hooks/useSettings.js`
