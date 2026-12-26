import { Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { roleOf } from '@/lib/navigation';
import NoAccess from '@/pages/NoAccess';

export default function RequireRole({ allow = [], children }) {
  const { user, isLoadingAuth } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-800" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (!allow.includes(roleOf(user))) {
    return <NoAccess required={allow} />;
  }

  return children;
}