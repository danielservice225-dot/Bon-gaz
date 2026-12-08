import { createClient } from '@supabase/supabase-js';

// Les clés publishable Supabase sont prévues pour être utilisées dans le navigateur.
// Ne jamais placer ici une clé secret/service_role.
const configuredUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL;

const configuredKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const hasSupabaseConfig = Boolean(configuredUrl && configuredKey);

if (!hasSupabaseConfig) {
  console.warn(
    '[bongaz] Supabase non configuré : le site reste consultable, mais la connexion et les fonctions liées au compte sont désactivées.'
  );
}

const supabase = createClient(
  configuredUrl || 'https://placeholder.supabase.co',
  configuredKey || 'public-placeholder-anon-key'
);

export const isSupabaseConfigured = hasSupabaseConfig;
export default supabase;
