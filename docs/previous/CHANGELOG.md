# Changelog

All notable changes to this project. The exported snapshot below records the state of the
application at the time the archive was generated.

## [1.0.0] — current export

### Application
- Role-based portals for administrator, school leader, gate security and student.
- Gate Mode terminal with keyboard-wedge RFID scanning, sound feedback and result screen.
- Permission engine: short, going-home, long-term, emergency and special permissions with
  validity windows, revocation and expiry.
- Movement records: automatic open/close on exit and entry, overdue detection with grace period.
- Security alerts with acknowledgement, resolution and email notification rules.
- Student registry, bulk CSV import with column mapping, RFID card assignment and replacement.
- Audit log of sensitive operations (append-only).
- Reports, movement log, checkpoints and settings administration.
- Full Project Export centre (administrator only) that produces this archive.

### Export package
- Independent project layout, `.env.example`, Node.js scripts and documentation.
- PostgreSQL-compatible schema and ordered migration files generated from the live entity schema.
- `npm test` and `npm run verify-export` structural checks.
