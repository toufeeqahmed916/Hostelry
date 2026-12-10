-- ============================================================
-- 0007 — Remove the email_exists function
-- ------------------------------------------------------------
-- email_exists let ANYONE on the internet check whether an email has a
-- Hostelry account (by typing it into "Forgot password"). That leaks
-- who your clients are. The website now always shows the same neutral
-- message: "If an account exists for this email, we've sent a reset link."
--
-- Safe for the Expo app: when this function is missing, the Expo app
-- simply sends the reset email anyway (see its AuthContext.tsx).
--
-- This only removes a function. No data is touched. Safe to re-run.
-- ============================================================

drop function if exists public.email_exists(text);

