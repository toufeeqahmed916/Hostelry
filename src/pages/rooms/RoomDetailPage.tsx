import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AppLayout from '../../components/layout/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useConfirm } from '../../components/ui/ConfirmDialog';
import { toast } from '../../components/ui/toast';
import { deleteRoom, getAllRooms } from '../../lib/rooms';
import { getAllGuests } from '../../lib/guests';
import { getAllStudents } from '../../lib/tenants';
import { allBedsForRoom } from '../../utils/beds';
import { getDaysRemaining } from '../../utils/dates';
import { formatPKR, getInitials } from '../../utils/format';

export default function RoomDetailPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { hostel } = useAuth();
  const hostelId = hostel!.id;
  const qc = useQueryClient();
  const confirm = useConfirm();

  const roomsQ = useQuery({ queryKey: ['rooms', hostelId], queryFn: () => getAllRooms(hostelId) });
  const studentsQ = useQuery({ queryKey: ['students', hostelId], queryFn: () => getAllStudents(hostelId) });
  const guestsQ = useQuery({ queryKey: ['guests', hostelId], queryFn: () => getAllGuests(hostelId) });

  const room = (roomsQ.data ?? []).find((r) => r.id === roomId);
  const occupants = (studentsQ.data ?? []).filter((s) => s.roomId === roomId && s.active);
  const guestOccupants = (guestsQ.data ?? []).filter((g) => g.roomId === roomId && g.active);

  const deleteMut = useMutation({
    mutationFn: () => deleteRoom(roomId!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rooms', hostelId] }); navigate('/rooms'); },
    meta: { successMessage: 'Room deleted' },
  });

  if (roomsQ.isLoading) {
    return (
      <AppLayout title="Room Detail">
        <p className="text-body-sm text-on-surface-variant">Loading…</p>
      </AppLayout>
    );
  }

  if (!room) {
    return (
      <AppLayout title="Room Detail">
        <div className="bg-surface-card rounded-xl p-lg text-center custom-shadow">
          <p className="text-body-sm text-on-surface-variant">This room doesn't exist (it may have been deleted).</p>
          <button onClick={() => navigate('/rooms')} className="mt-3 px-5 py-2 bg-primary text-on-primary rounded-full text-body-sm font-semibold">Back to Rooms</button>
        </div>
      </AppLayout>
    );
  }

  const totalOccupied = occupants.length + guestOccupants.length;
  const vacantBeds = room.beds - totalOccupied;

  const allBeds = allBedsForRoom(room.beds).map((label) => ({
    label,
    student: occupants.find((s) => s.bed === label) ?? null,
    guest: guestOccupants.find((g) => g.bed === label) ?? null,
  }));

  const handleDelete = async () => {
    if (totalOccupied > 0) {
      toast.error(
        `This room still has ${totalOccupied} active occupant${totalOccupied > 1 ? 's' : ''} (${occupants.length} student${occupants.length !== 1 ? 's' : ''}, ${guestOccupants.length} guest${guestOccupants.length !== 1 ? 's' : ''}). Check them out or move them to another room before deleting.`
      );
      return;
    }
    if (await confirm({ title: `Delete ${room.name}?`, message: 'This cannot be undone.', danger: true })) deleteMut.mutate();
  };

  const goAddStudent = () => navigate('/students', { state: { openAddForRoom: room.id } });
  const goAddGuest = () => navigate('/guests', { state: { openAddForRoom: room.id } });

  return (
    <AppLayout title="Room Detail">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/rooms')} className="p-2 rounded-full hover:bg-surface-container">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="font-headline-md text-headline-md flex-1">Room Detail</h1>
        <button onClick={() => navigate('/rooms')} className="p-2 rounded-full hover:bg-surface-container" title="Edit (from Rooms list)">
          <span className="material-symbols-outlined" style={{ fontSize: 20 }}>edit</span>
        </button>
        <button onClick={handleDelete} className="p-2 rounded-full hover:bg-surface-container" title="Delete room">
          <span className="material-symbols-outlined text-error" style={{ fontSize: 20 }}>delete</span>
        </button>
      </div>

      {/* Room info */}
      <div className="bg-surface-card rounded-2xl p-md custom-shadow">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-headline-md text-headline-md">{room.name}</h2>
            <p className="text-body-sm text-on-surface-variant">{room.type} · Floor {room.floor}</p>
          </div>
          <span className={`px-3 py-1.5 rounded-full text-xs font-bold ${vacantBeds > 0 ? 'bg-success-green/10 text-success-green' : 'bg-error-container text-on-error-container'}`}>
            {vacantBeds} vacant
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          <StatChip label="Total" value={room.beds} bg="#f7f3f2" color="#000000" />
          <StatChip label="Students" value={occupants.length} bg="#f0fdf4" color="#166534" />
          <StatChip label="Guests" value={guestOccupants.length} bg="#ecfeff" color="#0891b2" />
          <StatChip label="Vacant" value={vacantBeds} bg="#f7f3f2" color="#000000" />
        </div>
      </div>

      {/* Legend */}
      <div className="flex gap-4 px-1">
        <LegendDot color="#000000" label="Student" />
        <LegendDot color="#0891b2" label="Guest" />
        <LegendDot color="#f1edec" label="Empty" outline />
      </div>

      {/* Bed layout */}
      <div>
        <h3 className="font-headline-sm text-headline-sm mb-3">Bed Layout</h3>
        <div className="grid grid-cols-3 gap-2">
          {allBeds.map((b) => {
            const isEmpty = !b.student && !b.guest;
            const daysLeft = b.guest ? getDaysRemaining(b.guest.checkOutDate) : null;
            return (
              <button
                key={b.label}
                onClick={() => {
                  if (b.student) navigate('/students');
                  else if (b.guest) navigate('/guests');
                  else goAddStudent();
                }}
                className="rounded-xl p-3 flex flex-col items-center text-center"
                style={{ backgroundColor: b.guest ? '#0891b2' : b.student ? '#000000' : '#f1edec' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 20, color: isEmpty ? '#9ca3af' : '#fff' }}>bed</span>
                <span className="text-xs font-bold mt-1" style={{ color: isEmpty ? '#9ca3af' : '#fff' }}>{b.label}</span>
                <span className="text-[10px] mt-0.5 truncate w-full" style={{ color: isEmpty ? '#9ca3af' : 'rgba(255,255,255,0.85)' }}>
                  {b.student ? b.student.name.split(' ')[0] : b.guest ? b.guest.name.split(' ')[0] : 'Empty'}
                </span>
                {b.guest && daysLeft !== null && (
                  <span className="mt-1 px-1.5 py-0.5 rounded bg-white/20 text-[8px] font-bold text-white">
                    {daysLeft < 0 ? 'OVERDUE' : daysLeft === 0 ? 'LAST DAY' : `${daysLeft}d left`}
                  </span>
                )}
                {isEmpty && <span className="text-[9px] text-outline-variant mt-1">Tap to add</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Students */}
      <div>
        <h3 className="font-headline-sm text-headline-sm mb-3">Students</h3>
        {occupants.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant">No students in this room.</p>
        ) : (
          <div className="space-y-2">
            {occupants.map((s) => (
              <button key={s.id} onClick={() => navigate('/students')} className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-left">
                <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold text-sm shrink-0">{getInitials(s.name)}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-bold truncate">{s.name}</p>
                  <p className="text-xs text-on-surface-variant">{s.bed} · {formatPKR(s.rent)}/mo</p>
                </div>
                <span className="material-symbols-outlined text-outline-variant" style={{ fontSize: 18 }}>chevron_right</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Guests */}
      {guestOccupants.length > 0 && (
        <div>
          <h3 className="font-headline-sm text-headline-sm mb-3">Guests</h3>
          <div className="space-y-2">
            {guestOccupants.map((g) => {
              const daysLeft = getDaysRemaining(g.checkOutDate);
              const overdue = daysLeft < 0;
              return (
                <button key={g.id} onClick={() => navigate('/guests')} className="w-full bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0" style={{ backgroundColor: '#0891b2' }}>{getInitials(g.name)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-body-sm font-bold truncate">{g.name}</p>
                    <p className="text-xs text-on-surface-variant">{g.bed} · {g.days} day{g.days > 1 ? 's' : ''} stay</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-body-sm font-bold">{formatPKR(g.totalAmount)}</p>
                    <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[9px] font-bold ${overdue ? 'bg-error-container text-on-error-container' : 'bg-[#ecfeff] text-[#0891b2]'}`}>
                      {overdue ? `${Math.abs(daysLeft)}d overdue` : daysLeft === 0 ? 'Last day' : `${daysLeft}d left`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button onClick={goAddStudent} className="flex-1 py-3.5 bg-primary text-on-primary rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2">
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>person_add</span>
          Add Student
        </button>
        <button onClick={goAddGuest} className="flex-1 py-3.5 rounded-2xl font-label-md text-label-md flex items-center justify-center gap-2 text-white" style={{ backgroundColor: '#0891b2' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>add</span>
          Add Guest
        </button>
      </div>
    </AppLayout>
  );
}

function StatChip({ label, value, bg, color }: { label: string; value: number; bg: string; color: string }) {
  return (
    <div className="rounded-lg p-2 text-center" style={{ backgroundColor: bg }}>
      <p className="text-[8px] font-semibold tracking-wide mb-0.5" style={{ color }}>{label.toUpperCase()}</p>
      <p className="text-base font-bold" style={{ color }}>{value}</p>
    </div>
  );
}

function LegendDot({ color, label, outline }: { color: string; label: string; outline?: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-3 h-3 rounded" style={{ backgroundColor: color, border: outline ? '1px solid #c4c7c7' : 'none' }} />
      <span className="text-xs text-on-surface-variant">{label}</span>
    </div>
  );
}
