import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        realtime: {
          params: { eventsPerSecond: 20 },
        },
      })
    : null;

export function shouldUseSupabaseRealtime(): boolean {
  if (!supabase) return false;
  if (import.meta.env.VITE_REALTIME_TRANSPORT === 'supabase') return true;
  if (import.meta.env.VITE_REALTIME_TRANSPORT === 'socket') return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.endsWith('.vercel.app') || (import.meta.env.PROD && !['localhost', '127.0.0.1', '0.0.0.0'].includes(host));
}
