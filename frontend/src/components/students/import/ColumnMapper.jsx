import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { IMPORT_FIELDS } from '@/lib/studentImport';

const NONE = 'none';

export default function ColumnMapper({ headers, mapping, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {IMPORT_FIELDS.map((field) => (
        <div key={field.key} className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2">
          <p className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
            {field.label}
            {field.required && <span className="ml-1 text-rose-600">required</span>}
          </p>
          <Select
            value={mapping[field.key] === '' || mapping[field.key] === undefined ? NONE : mapping[field.key]}
            onValueChange={(value) => onChange(field.key, value === NONE ? '' : value)}
          >
            <SelectTrigger className="h-8 w-36 text-xs">
              <SelectValue placeholder="Not imported" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Not imported</SelectItem>
              {headers.map((header, index) => (
                <SelectItem key={`${header}-${index}`} value={String(index)}>
                  {header || `Column ${index + 1}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
    </div>
  );
}