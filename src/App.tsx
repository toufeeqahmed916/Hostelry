import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { useAuth } from './contexts/AuthContext';
import { currentSlug } from './lib/branding';
import BrandMark from './components/brand/BrandMark';
import GlobalSearch from './components/GlobalSearch';
import Login from './pages/auth/Login';
import Pending from './pages/auth/Pending';
import Welcome from './pages/auth/Welcome';
import SetPassword from './pages/auth/SetPassword';
const GetAccess = lazy(() => import('./pages/access/GetAccess'));
const RenewPage = lazy(() => import('./pages/access/RenewPage'));
const SetupWizard = lazy(() => import('./pages/setup/SetupWizard'));
const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const RoomsPage = lazy(() => import('./pages/rooms/RoomsPage'));
const RoomDetailPage = lazy(() => import('./pages/rooms/RoomDetailPage'));
const StudentsPage = lazy(() => import('./pages/students/StudentsPage'));
const StudentDetailPage = lazy(() => import('./pages/students/StudentDetailPage'));
const FinancePage = lazy(() => import('./pages/finance/FinancePage'));
const StaffPage = lazy(() => import('./pages/staff/StaffPage'));
const StaffDetailPage = lazy(() => import('./pages/staff/StaffDetailPage'));
const GuestsPage = lazy(() => import('./pages/guests/GuestsPage'));
const GuestDetailPage = lazy(() => import('./pages/guests/GuestDetailPage'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));
const HisaabPage = lazy(() => import('./pages/reports/hisaab/HisaabPage'));
const VacancyPage = lazy(() => import('./pages/growth/VacancyPage'));
const HealthPage = lazy(() => import('./pages/growth/HealthPage'));
const RegisterPage = lazy(() => import('./pages/register/RegisterPage'));
const HistoryPage = lazy(() => import('./pages/history/HistoryPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const MorePage = lazy(() => import('./pages/MorePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const FAQsPage = lazy(() => import('./pages/FAQsPage'));
const PublicReceiptPage = lazy(() => import('./pages/receipts/PublicReceiptPage'));


function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <BrandMark className="w-16 h-16 text-on-surface-variant animate-pulse" />
    </div>
  );
}

// /h/alhamd: remember this hostel's look on this phone, then open the app.
function HostelLink() {
  const { session } = useAuth();
  currentSlug(); // saves the slug from the address before we leave it
  return <Navigate to={session ? '/' : '/login'} replace />;
}

// First login after approval: temporary password must be replaced, then
// the setup wizard (both flags are set on the login by approve-access).
const mustChangePassword = (s: Session | null) => s?.user.user_metadata?.must_change_password === true;
const setupPending = (s: Session | null) => s?.user.user_metadata?.setup_pending === true;

// Gate order: logged in -> own password -> hostel account active -> onboarded
// (one-time profile setup, shared with the mobile app via app_settings) ->
// setup wizard -> app. Hostelry admins without a hostel go to /admin.
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, account: hostel, onboarded, loading, isAdmin } = useAuth();

  if (loading) return <FullScreenLoader />;
  if (!session) return <Navigate to="/login" replace />;
  if (mustChangePassword(session)) return <Navigate to="/set-password" replace />;
  if (!hostel || hostel.status !== 'active') return <Navigate to={isAdmin ? '/admin' : '/pending'} replace />;
  if (onboarded === null) return <FullScreenLoader />; // still resolving
  if (!onboarded) return <Navigate to="/welcome" replace />;
  if (setupPending(session)) return <Navigate to="/setup" replace />;

  return <>{children}</>;
}

export default function App() {
  const { session, account: hostel, onboarded, loading, isAdmin } = useAuth();

  return (
    <Suspense fallback={<FullScreenLoader />}>
    {session && hostel?.status === 'active' && <GlobalSearch />}
    <Routes>
      {/* Public, no login: receipt links sent on WhatsApp */}
      <Route path="/r/:token" element={<PublicReceiptPage />} />
      <Route path="/h/:slug" element={<HostelLink />} />
      <Route path="/login" element={!session ? <Login /> : <Navigate to="/" replace />} />
      <Route path="/get-access" element={!session ? <GetAccess /> : <Navigate to="/" replace />} />
      <Route
        path="/set-password"
        element={loading ? <FullScreenLoader /> : session && mustChangePassword(session) ? <SetPassword /> : <Navigate to="/" replace />}
      />
      <Route
        path="/setup"
        element={
          loading ? <FullScreenLoader /> : session && hostel?.status === 'active' && setupPending(session) && !mustChangePassword(session) ? <SetupWizard /> : <Navigate to="/" replace />
        }
      />
      <Route path="/renew" element={loading ? <FullScreenLoader /> : session && hostel ? <RenewPage /> : <Navigate to="/login" replace />} />
      <Route
        path="/admin"
        element={loading ? <FullScreenLoader /> : !session ? <Navigate to="/login" replace /> : isAdmin ? <AdminPage /> : <Navigate to="/" replace />}
      />
      <Route
        path="/pending"
        element={
          loading ? <FullScreenLoader /> : session && (!hostel || hostel.status !== 'active') ? <Pending /> : <Navigate to="/" replace />
        }
      />
      <Route
        path="/welcome"
        element={
          loading || (session && hostel?.status === 'active' && onboarded === null) ? (
            <FullScreenLoader />
          ) : session && hostel?.status === 'active' && !onboarded ? (
            <Welcome />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/rooms" element={<ProtectedRoute><RoomsPage /></ProtectedRoute>} />
      <Route path="/rooms/:roomId" element={<ProtectedRoute><RoomDetailPage /></ProtectedRoute>} />
      <Route path="/students" element={<ProtectedRoute><StudentsPage /></ProtectedRoute>} />
<Route path="/students/:studentId" element={<ProtectedRoute><StudentDetailPage /></ProtectedRoute>} />
      <Route path="/finance" element={<ProtectedRoute><FinancePage /></ProtectedRoute>} />
      <Route path="/staff" element={<ProtectedRoute><StaffPage /></ProtectedRoute>} />
      <Route path="/staff/:staffId" element={<ProtectedRoute><StaffDetailPage /></ProtectedRoute>} />
      <Route path="/guests" element={<ProtectedRoute><GuestsPage /></ProtectedRoute>} />
      <Route path="/guests/:guestId" element={<ProtectedRoute><GuestDetailPage /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
      <Route path="/reports/hisaab" element={<ProtectedRoute><HisaabPage /></ProtectedRoute>} />
      <Route path="/register" element={<ProtectedRoute><RegisterPage /></ProtectedRoute>} />
      <Route path="/vacancy" element={<ProtectedRoute><VacancyPage /></ProtectedRoute>} />
      <Route path="/reports/health" element={<ProtectedRoute><HealthPage /></ProtectedRoute>} />
<Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
<Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
<Route path="/more" element={<ProtectedRoute><MorePage /></ProtectedRoute>} />
<Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
<Route path="/profile/:section" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
<Route path="/support" element={<ProtectedRoute><SupportPage /></ProtectedRoute>} />
<Route path="/faqs" element={<ProtectedRoute><FAQsPage /></ProtectedRoute>} />
<Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
