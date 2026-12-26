import { useAuth } from '@/lib/AuthContext';
import { roleOf } from '@/lib/navigation';
import AdminDashboard from '@/components/dashboard/AdminDashboard';
import LeaderDashboard from '@/components/dashboard/LeaderDashboard';

export default function Dashboard() {
  const { user } = useAuth();
  return roleOf(user) === 'leader' ? <LeaderDashboard /> : <AdminDashboard />;
}