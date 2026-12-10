// An error whose message is already written for the owner (translated).
// friendlyError() shows it as it is instead of "Something went wrong".
export class UserError extends Error {
  readonly userFacing = true;
}

// Supabase returns { data, error }; turn any error into a thrown Error so
// React Query (and the global error toast) can catch it.
export const throwIfError = (error: { message: string } | null | undefined): void => {
  if (error) throw new Error(error.message);
};

// True when a table or function doesn't exist yet — i.e. a database
// migration hasn't been run. Lets the app keep working during the switch.
//   PGRST202 = function, PGRST204 = column, PGRST205 = table not found (PostgREST)
//   42883 / 42P01 / 42703 = undefined function / table / column (Postgres)
export const isMissingInDatabase = (error: { code?: string; message?: string } | null | undefined): boolean => {
  if (!error) return false;
  if (['PGRST202', 'PGRST204', 'PGRST205', '42883', '42P01', '42703'].includes(error.code ?? '')) return true;
  return /could not find the (function|table|'[^']+' column)/i.test(error.message ?? '');
};

// Today's date as YYYY-MM-DD in local (Pakistan) time.
export { todayISO } from '../domain/validation';
