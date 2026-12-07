import { createClient } from '@supabase/supabase-js';

// Client côté navigateur : utilisé UNIQUEMENT pour l'authentification et
// les abonnements temps réel. Toutes les données passent par les routes API.
const url = import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.error('[bongaz] Variables d\'environnement Supabase manquantes.');
}

const supabase = createClient(url ?? '', anonKey ?? '');

export default supabase;
