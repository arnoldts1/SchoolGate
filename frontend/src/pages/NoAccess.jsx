import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { ROLE_LABEL, roleOf } from '@/lib/navigation';

export default function NoAccess({ required }) {
  const { user } = useAuth();
  const role = roleOf(user);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md">
        <div className="card-surface p-8 text-center">
          <div className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-heading text-xl font-semibold text-foreground">Access restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {role === 'none'
              ? 'Your account has not been assigned a SchoolGate role yet. Ask your administrator to grant access.'
              : `Your role (${ROLE_LABEL[role]}) cannot open this area of SchoolGate.`}
          </p>
          {required?.length > 0 && (
            <p className="mt-4 text-xs text-muted-foreground">
              Requires: {required.map((r) => ROLE_LABEL[r]).join(' · ')}
            </p>
          )}
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to my portal
          </Link>
        </div>
      </div>
    </div>
  );
}