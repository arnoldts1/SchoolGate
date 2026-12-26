import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import StudentSearch from '@/components/students/StudentSearch';

export default function StudentPickerDialog({ open, onOpenChange, title = 'Find a student', description, onSelect }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description || 'Search by full or partial name, student ID, or tap the student card on a reader and search by UID.'}
          </DialogDescription>
        </DialogHeader>
        <StudentSearch
          autoFocus
          onSelect={(student) => {
            onSelect(student);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}