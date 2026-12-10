import { useAuth } from '../../contexts/AuthContext';

export default function Pending() {
  const { hostel, signOut } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-sm">
      <div className="w-full max-w-sm text-center bg-surface-card rounded-xl p-lg custom-shadow">
        <span className="material-symbols-outlined text-primary" style={{ fontSize: 48 }}>
          hourglass_top
        </span>
        <h2 className="font-headline-sm text-headline-sm mt-3">Account pending activation</h2>
        <p className="text-body-sm text-on-surface-variant mt-2">
          Hi{hostel?.ownerName ? ` ${hostel.ownerName}` : ''}! Your account for
          {' '}<span className="font-semibold text-on-surface">{hostel?.name}</span> hasn't been activated yet.
          Please contact support on WhatsApp so we can confirm your access.
        </p>
        <button
          onClick={signOut}
          className="mt-lg px-6 py-3 bg-surface-container rounded-full font-label-md text-label-md text-on-surface"
        >
          Log out
        </button>
      </div>
    </div>
  );
}
