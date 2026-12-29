import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import RequireRole from '@/components/RequireRole';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Dashboard from '@/pages/Dashboard';
import Students from '@/pages/Students';
import Cards from '@/pages/Cards';
import Permissions from '@/pages/Permissions';
import Monitor from '@/pages/Monitor';
import GateMode from '@/pages/GateMode';
import Verify from '@/pages/Verify';
import Alerts from '@/pages/Alerts';
import Logs from '@/pages/Logs';
import Audit from '@/pages/Audit';
import UsersPage from '@/pages/Users';
import Checkpoints from '@/pages/Checkpoints';
import Reports from '@/pages/Reports';
import SettingsPage from '@/pages/Settings';
import ProjectExport from '@/pages/ProjectExport';
import ProjectSnapshot from '@/pages/ProjectSnapshot';
import StudentPortal from '@/pages/StudentPortal';
import NoAccess from '@/pages/NoAccess';
import { roleOf } from '@/lib/navigation';

const HomeRoute = () => {
  const { user } = useAuth();
  const role = roleOf(user);
  if (role === 'gate_operator') return <Navigate to="/gate" replace />;
  if (role === 'student') return <Navigate to="/portal" replace />;
  if (role === 'none') return <NoAccess />;
  return <Dashboard />;
};

const STAFF = ['administrator', 'leader'];
const ALL_STAFF = ['administrator', 'leader', 'gate_operator'];

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, checkUserAuth } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    }
    if (authError.type === 'profile_error' || authError.type === 'profile_missing') {
      return (
        <div className="fixed inset-0 flex items-center justify-center p-6">
          <div className="max-w-md space-y-4 text-center">
            <h1 className="text-xl font-semibold">SchoolGate profile unavailable</h1>
            <p className="text-sm text-muted-foreground">{authError.message}</p>
            <button className="text-primary underline" onClick={checkUserAuth}>Retry</button>
          </div>
        </div>
      );
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<Layout />}>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/students" element={<RequireRole allow={STAFF}><Students /></RequireRole>} />
          <Route path="/cards" element={<RequireRole allow={STAFF}><Cards /></RequireRole>} />
          <Route path="/permissions" element={<RequireRole allow={STAFF}><Permissions /></RequireRole>} />
          <Route path="/monitor" element={<RequireRole allow={STAFF}><Monitor /></RequireRole>} />
          <Route path="/verify" element={<RequireRole allow={ALL_STAFF}><Verify /></RequireRole>} />
          <Route path="/alerts" element={<RequireRole allow={ALL_STAFF}><Alerts /></RequireRole>} />
          <Route path="/logs" element={<RequireRole allow={STAFF}><Logs /></RequireRole>} />
          <Route path="/audit" element={<RequireRole allow={['administrator']}><Audit /></RequireRole>} />
          <Route path="/users" element={<RequireRole allow={['administrator']}><UsersPage /></RequireRole>} />
          <Route path="/checkpoints" element={<RequireRole allow={['administrator']}><Checkpoints /></RequireRole>} />
          <Route path="/reports" element={<RequireRole allow={STAFF}><Reports /></RequireRole>} />
          <Route path="/settings" element={<RequireRole allow={['administrator']}><SettingsPage /></RequireRole>} />
          <Route path="/admin/project-snapshot" element={<RequireRole allow={['administrator']}><ProjectSnapshot /></RequireRole>} />
          <Route path="/admin/project-export" element={<RequireRole allow={['administrator']}><ProjectExport /></RequireRole>} />
        </Route>

        <Route path="/gate" element={<RequireRole allow={ALL_STAFF}><GateMode /></RequireRole>} />
        <Route path="/portal" element={<RequireRole allow={['student']}><StudentPortal /></RequireRole>} />
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App