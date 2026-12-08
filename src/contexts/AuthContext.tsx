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
  ensureProfile: (data?: { full_name?: string; phone?: string; role?: Role; city?: string }) => Promise<Profile | null>;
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

  const ensureProfile = useCallback(async (data?: { full_name?: string; phone?: string; role?: Role; city?: string }) => {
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
    if (u) {
      await ensureProfile();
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
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    if (error) throw new Error(error.status === 429 ? 'Trop de demandes. Réessayez dans quelques minutes.' : error.message);
  }, []);

  const signUp = useCallback(async (d: { email: string; password: string; full_name: string; phone: string; role: Role; city?: string; depot?: { name: string; commune?: string; quartier?: string; address?: string; opening_hours?: string }; supplier?: { name: string; address?: string; contact_email?: string } }) => {
    const normalizedEmail = d.email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: d.password,
      options: { data: { full_name: d.full_name, phone: d.phone, role: d.role, city: d.city || '', ...(d.depot ? { depot_name: d.depot.name, depot_commune: d.depot.commune || '', depot_quartier: d.depot.quartier || '', depot_address: d.depot.address || '', depot_opening_hours: d.depot.opening_hours || '' } : {}), ...(d.supplier ? { supplier_name: d.supplier.name, supplier_address: d.supplier.address || '', supplier_contact_email: d.supplier.contact_email || '' } : {}) } },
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
      await api('/profile', { method: 'POST', body: { full_name: d.full_name, phone: d.phone, role: d.role, city: d.city, ...(d.depot ? { depot_name: d.depot.name, depot_commune: d.depot.commune, depot_quartier: d.depot.quartier, depot_address: d.depot.address, depot_opening_hours: d.depot.opening_hours } : {}), ...(d.supplier ? { supplier_name: d.supplier.name, supplier_address: d.supplier.address, supplier_contact_email: d.supplier.contact_email } : {}) } });
    }
    return data.session ? null : 'Compte créé. Confirmez votre adresse email, puis connectez-vous pour finaliser la configuration de votre espace BON GAZ.';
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
