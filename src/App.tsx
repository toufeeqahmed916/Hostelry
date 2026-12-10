import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Login from './pages/auth/Login';
import Pending from './pages/auth/Pending';
import Welcome from './pages/auth/Welcome';
import Dashboard from './pages/Dashboard';
import RoomsPage from './pages/rooms/RoomsPage';
import RoomDetailPage from './pages/rooms/RoomDetailPage';
import StudentsPage from './pages/students/StudentsPage';
import StudentDetailPage from './pages/students/StudentDetailPage';
import FinancePage from './pages/finance/FinancePage';
import StaffPage from './pages/staff/StaffPage';
import StaffDetailPage from './pages/staff/StaffDetailPage';
import GuestsPage from './pages/guests/GuestsPage';
import GuestDetailPage from './pages/guests/GuestDetailPage';
import ReportsPage from './pages/reports/ReportsPage';
import HistoryPage from './pages/history/HistoryPage';
import NotificationsPage from './pages/NotificationsPage';
import MorePage from './pages/MorePage';
import ProfilePage from './pages/ProfilePage';
import SupportPage from './pages/SupportPage';
import FAQsPage from './pages/FAQsPage';


function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="font-headline-sm text-headline-sm text-on-surface-variant animate-pulse">Loading…</p>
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
    <Routes>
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
  );
}
