import { createClient } from '@supabase/supabase-js';

// Vite n'expose au navigateur que les variables préfixées par VITE_.
// La publishable key est conçue pour le client web ; ne jamais utiliser
// SUPABASE_SECRET_KEY ou SUPABASE_SERVICE_ROLE_KEY dans ce fichier.
const configuredUrl = import.meta.env.VITE_SUPABASE_URL;
const configuredKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(configuredUrl && configuredKey);

if (!isSupabaseConfigured) {
  console.error(
    '[BON GAZ] Configuration Supabase manquante. Définissez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY dans Vercel.'
  );
}

const supabase = createClient(
  configuredUrl || 'https://placeholder.supabase.co',
  configuredKey || 'sb_publishable_placeholder'
);

export default supabase;
