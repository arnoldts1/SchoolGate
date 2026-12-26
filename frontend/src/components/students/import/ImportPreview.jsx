import { IMPORT_FIELDS } from '@/lib/studentImport';

const LABELS = Object.fromEntries(IMPORT_FIELDS.map((field) => [field.key, field.label]));

export default function ImportPreview({ records, skipped }) {
  const columns = IMPORT_FIELDS.filter((field) => records.some((record) => record[field.key])).slice(0, 6);
  const shown = records.slice(0, 4);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">{records.length} ready to import</span>
        {skipped.length > 0 && (
          <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">{skipped.length} will be skipped</span>
        )}
      </div>

      {columns.length > 0 && shown.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className="whitespace-nowrap px-2.5 py-2 font-medium">{LABELS[column.key]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((record, index) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td key={column.key} className="max-w-[160px] truncate px-2.5 py-1.5 text-foreground">
                      {record[column.key] || '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {skipped.length > 0 && (
        <ul className="space-y-1 text-xs text-amber-700">
          {skipped.slice(0, 3).map((item) => (
            <li key={item.line}>Line {item.line}: {item.reason}</li>
          ))}
          {skipped.length > 3 && <li>…and {skipped.length - 3} more</li>}
        </ul>
      )}
    </div>
  );
}