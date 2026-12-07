import { createClient } from '@supabase/supabase-js';

// Le site public doit pouvoir afficher son interface même avant la configuration
// du backend. Ces valeurs de secours sont uniquement destinées à permettre
// l'initialisation du client : l'authentification restera indisponible tant que
// les vraies variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY ne sont pas définies.
const configuredUrl =
  import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
const configuredAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const hasSupabaseConfig = Boolean(configuredUrl && configuredAnonKey);

if (!hasSupabaseConfig) {
  console.warn(
    '[bongaz] Supabase non configuré : le site reste consultable, mais la connexion et les fonctions liées au compte sont désactivées.'
  );
}

const supabase = createClient(
  configuredUrl || 'https://placeholder.supabase.co',
  configuredAnonKey || 'public-placeholder-anon-key'
);

export const isSupabaseConfigured = hasSupabaseConfig;
export default supabase;
