import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import HostelryLogo from './components/brand/HostelryLogo';
import { useAuth } from './contexts/AuthContext';
import Login from './pages/auth/Login';
import Pending from './pages/auth/Pending';
import Welcome from './pages/auth/Welcome';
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
      <HostelryLogo className="w-16 h-16 text-on-surface-variant animate-pulse" />
    </div>
  );
}

// Gate order: logged in -> hostel account active -> onboarded (one-time
// profile setup, shared with the mobile app via app_settings) -> app.
// No PIN step — matches the mobile app's move to email/password only.
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, hostel, onboarded, loading } = useAuth();

  if (loading) return <FullScreenLoader />;
  if (!session) return <Navigate to="/login" replace />;
  if (!hostel || hostel.status !== 'active') return <Navigate to="/pending" replace />;
  if (onboarded === null) return <FullScreenLoader />; // still resolving
  if (!onboarded) return <Navigate to="/welcome" replace />;

  return <>{children}</>;
}

export default function App() {
  const { session, hostel, onboarded, loading } = useAuth();

  return (
    <Suspense fallback={<FullScreenLoader />}>
    <Routes>
      {/* Public, no login: receipt links sent on WhatsApp */}
      <Route path="/r/:token" element={<PublicReceiptPage />} />
      <Route path="/login" element={!session ? <Login /> : <Navigate to="/" replace />} />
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
<Route path="/history" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
<Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
<Route path="/more" element={<ProtectedRoute><MorePage /></ProtectedRoute>} />
<Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
<Route path="/support" element={<ProtectedRoute><SupportPage /></ProtectedRoute>} />
<Route path="/faqs" element={<ProtectedRoute><FAQsPage /></ProtectedRoute>} />
<Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
