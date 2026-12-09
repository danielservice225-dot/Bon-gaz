import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import supabase from '../lib/supabase';
import { api } from '../lib/api';
import type { Profile, Role } from '../lib/types';

interface AuthCtx {
  user: User | null;
  profile: Profile | null;
  role: Role | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  ensureProfile: (data?: { full_name?: string; phone?: string; role?: Role; city?: string; depot_name?: string; depot_commune?: string; depot_quartier?: string; depot_address?: string; depot_opening_hours?: string; supplier_name?: string; supplier_address?: string; supplier_contact_email?: string }) => Promise<Profile | null>;
  signIn: (email: string, password: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  signUp: (data: { email: string; password: string; full_name: string; phone: string; role: Role; city?: string; depot?: { name: string; commune?: string; quartier?: string; address?: string; opening_hours?: string }; supplier?: { name: string; address?: string; contact_email?: string } }) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  user: null, profile: null, role: null, loading: true,
  refreshProfile: async () => {},
  ensureProfile: async () => null,
  signIn: async () => {},
  resendConfirmation: async () => {},
  signUp: async () => null,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const ensureProfile = useCallback(async (data?: { full_name?: string; phone?: string; role?: Role; city?: string; depot_name?: string; depot_commune?: string; depot_quartier?: string; depot_address?: string; depot_opening_hours?: string; supplier_name?: string; supplier_address?: string; supplier_contact_email?: string }) => {
    try {
      const res = await api<{ profile: Profile }>('/profile', { method: 'POST', body: data || {} });
      if (res?.profile) { setProfile(res.profile); return res.profile; }
      return null;
    } catch {
      return null;
    }
  }, []);

  const loadSession = useCallback(async (u: User | null) => {
    setUser(u);
    const googleQuestionnairePending = typeof window !== 'undefined'
      && window.location.pathname.endsWith('/inscription')
      && new URLSearchParams(window.location.search).get('oauth') === 'google';
    if (u && googleQuestionnairePending) {
      // Ne pas provisionner de profil tant que l'utilisateur n'a pas validé le questionnaire.
      setProfile(null);
    } else if (u) {
      const metadata = u.user_metadata || {};
      const allowedRoles: Role[] = ['client', 'depot', 'fournisseur', 'chauffeur'];
      const role = allowedRoles.includes(metadata.role as Role) ? metadata.role as Role : undefined;
      await ensureProfile(role ? {
        full_name: metadata.full_name || metadata.name || '',
        phone: metadata.phone || '',
        role,
        city: metadata.city || '',
        depot_name: metadata.depot_name || '',
        depot_commune: metadata.depot_commune || '',
        depot_quartier: metadata.depot_quartier || '',
        depot_address: metadata.depot_address || '',
        depot_opening_hours: metadata.depot_opening_hours || '',
        supplier_name: metadata.supplier_name || '',
        supplier_address: metadata.supplier_address || '',
        supplier_contact_email: metadata.supplier_contact_email || '',
      } : undefined);
    } else {
      setProfile(null);
    }
    setLoading(false);
  }, [ensureProfile]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => loadSession(data.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      loadSession(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadSession]);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await api<{ profile: Profile }>('/profile');
      if (res?.profile) setProfile(res.profile);
    } catch { /* silencieux */ }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(
      error.message === 'Invalid login credentials'
        ? 'Identifiants incorrects.'
        : error.message === 'Email not confirmed'
          ? 'EMAIL_NOT_CONFIRMED'
          : error.status === 429 ? 'Trop de tentatives. Réessayez dans un instant.' : error.message
    );
  }, []);

  const resendConfirmation = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
    if (!error) return;
    const detail = `${error.message || ''} ${error.status || ''}`;
    if (error.status === 429 || /rate limit|too many requests/i.test(detail)) {
      throw new Error('Trop de demandes de confirmation. Attendez quelques minutes avant de réessayer.');
    }
    if (/535|525|authentication failed|unauthorized ip|smtp/i.test(detail)) {
      throw new Error('Le serveur e-mail refuse l’authentification SMTP. La confirmation n’a pas été envoyée. Vérifiez la clé SMTP Brevo enregistrée dans Supabase (clé SMTP, pas clé API) et ses autorisations.');
    }
    throw new Error('Impossible d’envoyer l’e-mail de confirmation. Réessayez plus tard ou contactez le support.');
  }, []);

  const signUp = useCallback(async (d: { email: string; password: string; full_name: string; phone: string; role: Role; city?: string; depot?: { name: string; commune?: string; quartier?: string; address?: string; opening_hours?: string }; supplier?: { name: string; address?: string; contact_email?: string } }) => {
    const normalizedEmail = d.email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: d.password,
      options: {
        emailRedirectTo: new URL('/connexion?confirmed=1', window.location.origin).toString(),
        data: {
          full_name: d.full_name.trim(),
          phone: d.phone.trim(),
          role: d.role,
          city: d.city || '',
          ...(d.depot ? { depot_name: d.depot.name.trim(), depot_commune: d.depot.commune || '', depot_quartier: d.depot.quartier || '', depot_address: d.depot.address || '', depot_opening_hours: d.depot.opening_hours || '' } : {}),
          ...(d.supplier ? { supplier_name: d.supplier.name.trim(), supplier_address: d.supplier.address || '', supplier_contact_email: d.supplier.contact_email?.trim() || '' } : {}),
        },
      },
    });
    if (error) throw new Error(
      error.message.includes('already registered') ? 'Un compte existe déjà avec cet email.'
        : /email_address_invalid|invalid email/i.test(error.message) ? 'Supabase refuse cette adresse e-mail. Vérifiez son orthographe et utilisez une adresse réelle accessible.'
        : /rate limit|too many requests|429/i.test(error.message) ? 'Trop de demandes d’inscription. Attendez quelques minutes avant de réessayer.'
        : error.message
    );
    // Le serveur provisionne le profil et, pour un compte dépôt, sa fiche.
    // Sans session (confirmation email), les métadonnées sauvegardées permettront
    // de terminer ce provisionnement lors de la première connexion.
    if (data.session) {
      try {
        await api('/profile', { method: 'POST', body: { full_name: d.full_name.trim(), phone: d.phone.trim(), role: d.role, city: d.city, ...(d.depot ? { depot_name: d.depot.name.trim(), depot_commune: d.depot.commune, depot_quartier: d.depot.quartier, depot_address: d.depot.address, depot_opening_hours: d.depot.opening_hours } : {}), ...(d.supplier ? { supplier_name: d.supplier.name.trim(), supplier_address: d.supplier.address, supplier_contact_email: d.supplier.contact_email?.trim() } : {}) } });
      } catch (profileError) {
        console.error('[BON GAZ] Compte Auth créé, mais provisionnement du profil différé.', profileError);
        return 'Votre compte est créé. La préparation de votre espace sera terminée après votre première connexion. Vous pouvez vous connecter dès maintenant.';
      }
    }
    return data.session ? null : 'Compte créé. Consultez votre boîte de réception et confirmez votre adresse e-mail avant de vous connecter.';
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <Ctx.Provider value={{ user, profile, role: profile?.role ?? null, loading, refreshProfile, ensureProfile, signIn, resendConfirmation, signUp, signOut }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
