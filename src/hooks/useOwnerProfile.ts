import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { getOwner } from '../lib/settings';

// The greeting name and hostel name shown around the app come from
// `app_settings` (shared with the mobile app), not the `hostels`
// table — editing your profile on one app shows up on the other.
// Falls back to the hostels record if app_settings isn't set yet.
export const useOwnerProfile = () => {
  const { hostel } = useAuth();
  const hostelId = hostel?.id;
  const query = useQuery({
    queryKey: ['owner-profile', hostelId],
    queryFn: () => getOwner(hostelId!),
    enabled: !!hostelId,
  });

  const owner = query.data ?? null;
  return {
    ...query,
    ownerName: owner?.name || hostel?.ownerName || '',
    hostelName: owner?.hostelName || hostel?.name || '',
    phone: owner?.phone || hostel?.phone || '',
  };
};
