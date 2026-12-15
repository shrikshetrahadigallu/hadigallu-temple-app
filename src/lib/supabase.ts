import { createClient, SupabaseClient } from '@supabase/supabase-js';

declare global {
  interface Window { APP_CONFIG?: { supabaseUrl?: string; supabaseAnonKey?: string } }
}

const cfg = window.APP_CONFIG || {};
export const configured =
  !!cfg.supabaseUrl && !!cfg.supabaseAnonKey &&
  /^https:\/\//.test(cfg.supabaseUrl) && !cfg.supabaseAnonKey.startsWith('PASTE');

export const sb: SupabaseClient = configured
  ? createClient(cfg.supabaseUrl!, cfg.supabaseAnonKey!, { auth: { persistSession: true } })
  : (null as unknown as SupabaseClient);

/** Turn a Supabase/Postgres error into a short Kannada message. */
export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message || String(e);
  if (/Invalid login credentials/i.test(m)) return 'ಇಮೇಲ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ತಪ್ಪಾಗಿದೆ.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಇಲ್ಲ — ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.';
  if (/permission denied|row-level security/i.test(m)) return 'ಈ ಕೆಲಸಕ್ಕೆ ಅನುಮತಿ ಇಲ್ಲ.';
  if (/violates foreign key/i.test(m)) return 'ಇದಕ್ಕೆ ಬುಕಿಂಗ್‌ಗಳು ಇರುವುದರಿಂದ ಅಳಿಸಲು ಆಗುವುದಿಲ್ಲ — ಮುಚ್ಚಿ ಅಥವಾ ನಿಷ್ಕ್ರಿಯ ಮಾಡಿ.';
  return m;
}
