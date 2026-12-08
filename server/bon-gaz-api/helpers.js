import supabase from './db-client.js';

/** Rôles attribués automatiquement aux comptes de démonstration (bootstrap uniquement). */
const DEMO_ROLE_BY_EMAIL = {
  'demo@bongaz.ci': 'client',
  'depot@bongaz.ci': 'depot',
  'depot2@bongaz.ci': 'depot',
  'fournisseur@bongaz.ci': 'fournisseur',
  'chauffeur@bongaz.ci': 'chauffeur',
};

const ASSIGNABLE_ROLES = ['client', 'depot', 'fournisseur', 'chauffeur'];

export function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

export function bad(res, message, code = 400) {
  return res.status(code).json({ error: message });
}

export function makeRef(prefix) {
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}${rnd}`;
}

function isUuid(v) {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/** Vérifie le jeton d'authentification et charge (ou provisionne) le profil. */
export async function getAuth(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  const user = data.user;

  const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (profileError) throw profileError;
  if (profile) return { user, profile };

  // Provisionnement automatique à la première connexion.
  const role = DEMO_ROLE_BY_EMAIL[user.email] || 'client';
  const ins = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      email: user.email,
      full_name: user.user_metadata?.full_name || (user.email || 'utilisateur').split('@')[0],
      phone: user.user_metadata?.phone || null,
      role,
    })
    .select()
    .single();
  if (ins.error) {
    // Deux requêtes de première connexion peuvent tenter le provisionnement ensemble.
    if (ins.error.code === '23505') {
      const retry = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (retry.error) throw retry.error;
      if (retry.data) return { user, profile: retry.data };
    }
    throw ins.error;
  }
  return { user, profile: ins.data };
}

/** Dépôt géré par l'utilisateur courant (par owner_id ou owner_email). */
export async function getMyDepot(ctx) {
  const { user } = ctx;
  const { data } = await supabase
    .from('depots')
    .select('*')
    .or(`owner_id.eq.${user.id},owner_email.eq.${user.email}`)
    .maybeSingle();
  return data || null;
}

/** Entreprise fournisseur gérée par l'utilisateur courant. */
export async function getMySupplier(ctx) {
  const { user } = ctx;
  const { data } = await supabase
    .from('suppliers')
    .select('*')
    .or(`owner_id.eq.${user.id},owner_email.eq.${user.email}`)
    .maybeSingle();
  return data || null;
}

/** Envoie une notification applicative à un utilisateur (par id ou par email). */
export async function notifyUser({ userId, email, title, body, link = null, type = 'info' }) {
  try {
    let uid = userId && isUuid(userId) ? userId : null;
    if (!uid && email) {
      const { data: p } = await supabase.from('profiles').select('id').eq('email', email).maybeSingle();
      uid = p?.id || null;
    }
    if (!uid) return;
    await supabase.from('notifications').insert({ user_id: uid, title, body, link, type });
  } catch (e) {
    console.error('notifyUser:', e.message);
  }
}

/** Rôle assignable via l'API (jamais 'admin'). */
export function assignableRole(role) {
  return ASSIGNABLE_ROLES.includes(role) ? role : 'client';
}

export { isUuid };
export default supabase;
