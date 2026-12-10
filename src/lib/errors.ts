// Supabase returns { data, error }; turn any error into a thrown Error so
// React Query (and the global error toast) can catch it.
export const throwIfError = (error: { message: string } | null | undefined): void => {
  if (error) throw new Error(error.message);
};

// Today's date as YYYY-MM-DD in local (Pakistan) time.
export { todayISO } from '../domain/validation';
