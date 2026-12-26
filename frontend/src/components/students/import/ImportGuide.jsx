import { Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportCsv } from '@/lib/csv';
import { IMPORT_FIELDS } from '@/lib/studentImport';

const SAMPLE = [
  {
    student_number: '',
    full_name: 'Amara Osei',
    class_name: 'Form 3B',
    department: 'Science',
    academic_year: '2026 / 2027',
    boarding_status: 'boarder',
    gender: 'female',
    status: 'active',
    guardian_name: 'K. Osei',
    guardian_phone: '+000 000 0000',
    emergency_contact: '+000 000 0001',
    enrollment_date: '2026-09-01',
    photo_url: '',
    notes: '',
  },
  {
    student_number: '',
    full_name: 'Daniel Mensah',
    class_name: 'Form 2A',
    department: 'Arts',
    academic_year: '2026 / 2027',
    boarding_status: 'day',
    gender: 'male',
    status: 'active',
    guardian_name: 'A. Mensah',
    guardian_phone: '+000 000 0002',
    emergency_contact: '',
    enrollment_date: '2026-09-01',
    photo_url: '',
    notes: '',
  },
];

export default function ImportGuide({ prefix, onChoose }) {
  const downloadTemplate = () =>
    exportCsv(
      'schoolgate-student-import-template',
      IMPORT_FIELDS.map((field) => ({ key: field.key, label: field.label })),
      SAMPLE,
    );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-muted/40 p-3">
        <p className="font-heading text-sm font-semibold">What your sheet needs</p>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
          <li>
            <span className="font-semibold text-foreground">One row per student</span>, with the column titles in the first row.
          </li>
          <li>
            <span className="font-semibold text-foreground">Full name is the only required column.</span> Every other column is optional.
          </li>
          <li>
            <span className="font-semibold text-foreground">Student ID</span> may be left blank: blank cells get the next number from your keyword
            {prefix ? ` (${prefix}00001, ${prefix}00002, …)` : ' — set a keyword in Settings first'}. IDs you supply are kept exactly as written.
          </li>
          <li>
            Optional columns: Student ID, Class, Department, Academic year, Boarding status, Gender, Status, Parent / guardian, Guardian phone,
            Emergency contact, Enrollment date, Photograph URL, School notes.
          </li>
          <li>
            <span className="font-semibold text-foreground">Boarding status</span>: boarder or day · <span className="font-semibold text-foreground">Gender</span>:
            male, female or other · <span className="font-semibold text-foreground">Status</span>: active, suspended, archived, graduated, transferred.
          </li>
          <li>
            <span className="font-semibold text-foreground">Dates</span> as YYYY-MM-DD (anything Excel writes is also read).
          </li>
          <li>
            Column titles do not have to match this form — you match them on the next step. Rows with an ID that already exists in the register are
            skipped, not duplicated.
          </li>
          <li>Save the sheet as CSV (Excel or Google Sheets → Save as / Download → CSV). Up to 1,000 rows per upload.</li>
        </ul>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={downloadTemplate}>
          <Download className="mr-1.5 h-4 w-4" /> Download template
        </Button>
        <Button type="button" onClick={onChoose}>
          <Upload className="mr-1.5 h-4 w-4" /> Choose spreadsheet
        </Button>
      </div>
    </div>
  );
}