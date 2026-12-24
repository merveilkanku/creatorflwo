import { createClient } from '@supabase/supabase-js';
import { config } from '../config';

if (
  !config.supabase.serviceRoleKey ||
  config.supabase.serviceRoleKey === config.supabase.anonKey ||
  config.supabase.serviceRoleKey.startsWith('sb_publishable_')
) {
  console.warn(
    '[Supabase] ATTENTION: SUPABASE_SERVICE_ROLE_KEY utilise une clé publique (anon/publishable). Les opérations serveur sur social_accounts / social_tokens échoueront avec une erreur RLS tant que la vraie clé service_role (sb_secret_...) n’est pas configurée dans apps/backend/.env.'
  );
}

export const supabase = createClient(config.supabase.url, config.supabase.serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

/**
 * Ephemeral client for user-facing auth operations (signUp / signInWithPassword)
 * so the shared service-role `supabase` singleton never gets its Authorization
 * header overwritten by an end-user JWT session.
 */
export function createAuthClient() {
  return createClient(config.supabase.url, config.supabase.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
