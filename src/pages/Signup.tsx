import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserRound, Store, Building2, Truck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import supabase from '../lib/supabase';
import { api } from '../lib/api';
import { signInWithGoogle } from '../lib/googleAuth';
import { useToast } from '../contexts/ToastContext';
import { validEmail, validPhoneCI, cx } from '../lib/utils';
import { TextInput, SelectInput } from '../components/Field';
import type { Role } from '../lib/types';

const ROLES: { id: Role; icon: ReactNode; title: string; desc: string }[] = [
  { id: 'client', icon: <UserRound size={20} />, title: 'Client', desc: 'Commander du gaz et suivre mes livraisons' },
  { id: 'depot', icon: <Store size={20} />, title: 'Dépôt de gaz', desc: 'Vendre, gérer stock et commandes' },
  { id: 'fournisseur', icon: <Building2 size={20} />, title: 'Fournisseur', desc: 'Approvisionner les dépôts, gérer la flotte' },
  { id: 'chauffeur', icon: <Truck size={20} />, title: 'Livreur', desc: 'Exécuter les missions de livraison et transport' },
];

const CITIES = ['Abidjan', 'Bouaké', 'Yamoussoukro', 'San-Pédro', 'Daloa', 'Korhogo', 'Man', 'Gagnoa', 'Abengourou', 'Autre'];

export default function Signup() {
  const { signUp, resendConfirmation, user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState<Role>(() => { const candidate = params.get('role'); return ['client', 'depot', 'fournisseur', 'chauffeur'].includes(candidate || '') ? candidate as Role : 'client'; });
  const [form, setForm] = useState({ full_name: '', phone: '', city: 'Abidjan', depot_name: '', commune: '', quartier: '', address: '', opening_hours: '', supplier_name: '', supplier_address: '', supplier_contact_email: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [oauthProcessing, setOauthProcessing] = useState(false);
  const [oauthRetryCount, setOauthRetryCount] = useState(0);
  const oauthAttempted = useRef(false);
  const isGoogleCallback = params.get('oauth') === 'google';
  const callbackRole = params.get('role');

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const resendSignupConfirmation = async () => {
    const targetEmail = form.email.trim().toLowerCase();
    if (!validEmail(targetEmail) || resendCooldown > 0 || resendingConfirmation) return;
    setResendingConfirmation(true);
    try {
      await resendConfirmation(targetEmail);
      setNotice('Lien de confirmation renvoyé. Vérifiez votre boîte de réception, ainsi que les dossiers Spam et Promotions.');
      setResendCooldown(60);
    } catch (err) {
      const message = (err as Error).message || '';
      const seconds = message.match(/after (\\d+) seconds?/i);
      const wait = seconds ? Number(seconds[1]) : /429|trop de demandes|rate limit/i.test(message) ? 60 : 0;
      if (wait) setResendCooldown(wait);
      setNotice(wait ? `Trop de demandes de renvoi. Patientez ${wait} secondes avant de réessayer.` : `Impossible de renvoyer le lien : ${message}`);
    } finally { setResendingConfirmation(false); }
  };
  useEffect(() => {
    if (!user || !isGoogleCallback || oauthAttempted.current) return;
    oauthAttempted.current = true;
    setOauthProcessing(true);
    const allowedRoles: Role[] = ['client', 'depot', 'fournisseur', 'chauffeur'];
    const selectedRole = allowedRoles.includes(callbackRole as Role) ? callbackRole as Role : 'client';

    const finishGoogleSignup = async () => {
      let pending: Record<string, string> = {};
      try {
        const raw = sessionStorage.getItem('bon-gaz-google-signup');
        if (raw) pending = JSON.parse(raw) as Record<string, string>;
      } catch {
        pending = {};
      }
      const metadata = {
        ...pending,
        role: selectedRole,
        full_name: pending.full_name || user.user_metadata?.full_name || user.user_metadata?.name || '',
      };
      const { error } = await supabase.auth.updateUser({ data: metadata });
      if (error) throw error;
      await api('/profile', { method: 'POST', body: metadata });
      sessionStorage.removeItem('bon-gaz-google-signup');
      toast('Compte Google créé avec succès', 'success');
      navigate(selectedRole === 'client' ? '/profil' : selectedRole === 'depot' ? '/depot' : selectedRole === 'fournisseur' ? '/fournisseur' : '/chauffeur', { replace: true });
    };

    finishGoogleSignup().catch((err) => {
      const message = (err as Error).message || '';
      setNotice(/rate limit|429|too many requests/i.test(message)
        ? 'Google a temporairement limité les demandes. Attendez quelques minutes, puis cliquez sur « Réessayer la finalisation ».'
        : `La connexion Google est établie, mais la création du profil a échoué : ${message}`);
      setOauthProcessing(false);
    });
  }, [user, isGoogleCallback, callbackRole, oauthRetryCount, navigate, toast]);

  const startGoogleSignup = async () => {
    const errs: Record<string, string> = {};
    if (role === 'depot' && form.depot_name.trim().length < 3) errs.depot_name = 'Le nom du dépôt doit contenir au moins 3 caractères.';
    if (role === 'fournisseur' && form.supplier_name.trim().length < 3) errs.supplier_name = 'La raison sociale doit contenir au moins 3 caractères.';
    if (role === 'fournisseur' && form.supplier_contact_email && !validEmail(form.supplier_contact_email)) errs.supplier_contact_email = 'Email de contact invalide.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const metadata: Record<string, string> = {
      role,
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      city: form.city,
      ...(role === 'depot' ? {
        depot_name: form.depot_name.trim(), depot_commune: form.commune.trim(),
        depot_quartier: form.quartier.trim(), depot_address: form.address.trim(),
        depot_opening_hours: form.opening_hours.trim(),
      } : {}),
      ...(role === 'fournisseur' ? {
        supplier_name: form.supplier_name.trim(), supplier_address: form.supplier_address.trim(),
        supplier_contact_email: form.supplier_contact_email.trim(),
      } : {}),
    };
    sessionStorage.setItem('bon-gaz-google-signup', JSON.stringify(metadata));
    setGoogleLoading(true);
    setNotice(null);
    try {
      const redirectTo = new URL(`/inscription?oauth=google&role=${encodeURIComponent(role)}`, window.location.origin).toString();
      await signInWithGoogle(redirectTo);
    } catch (err) {
      sessionStorage.removeItem('bon-gaz-google-signup');
      setNotice((err as Error).message);
      setGoogleLoading(false);
    }
  };


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.full_name.trim().length < 3) errs.full_name = 'Nom complet requis (3 caractères minimum).';
    if (role === 'depot' && form.depot_name.trim().length < 3) errs.depot_name = 'Le nom du dépôt doit contenir au moins 3 caractères.';
    if (role === 'fournisseur' && form.supplier_name.trim().length < 3) errs.supplier_name = 'La raison sociale doit contenir au moins 3 caractères.';
    if (role === 'fournisseur' && form.supplier_contact_email && !validEmail(form.supplier_contact_email)) errs.supplier_contact_email = 'Email de contact invalide.';
    if (!validPhoneCI(form.phone)) errs.phone = 'Numéro ivoirien invalide (ex : 07 07 12 34 56, 10 chiffres).';
    if (!validEmail(form.email)) errs.email = 'Adresse email invalide.';
    if (form.password.length < 8) errs.password = 'Créez un mot de passe.';
    if (form.password !== form.confirm) errs.confirm = 'Les mots de passe ne correspondent pas.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setLoading(true);
    try {
      const msg = await signUp({ email: form.email, password: form.password, full_name: form.full_name, phone: form.phone, role, city: form.city, ...(role === 'depot' ? { depot: { name: form.depot_name.trim(), commune: form.commune.trim(), quartier: form.quartier.trim(), address: form.address.trim(), opening_hours: form.opening_hours.trim() } } : {}), ...(role === 'fournisseur' ? { supplier: { name: form.supplier_name.trim(), address: form.supplier_address.trim(), contact_email: form.supplier_contact_email.trim() } } : {}) });
      toast('Compte créé', 'success');
      if (msg) setNotice(msg);
      else navigate(role === 'client' ? '/profil' : role === 'depot' ? '/depot' : role === 'fournisseur' ? '/fournisseur' : '/chauffeur');
    } catch (err) {
      setErrors({ email: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-3 py-6 sm:px-4 sm:py-10">
      <div className="card p-4 sm:p-8">
        <span className="mb-3 inline-flex rounded-xl bg-forest-50 p-3 text-forest-700"><ShieldCheck size={26} /></span>
        <h1 className="font-display text-2xl font-extrabold">Créer un compte</h1>
        <p className="mt-1 text-sm text-muted">Rejoignez la marketplace nationale du gaz butane.</p>

        <p className="label mt-6">Je suis…</p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ROLES.map((r) => (
            <button key={r.id} type="button" onClick={() => setRole(r.id)}
              className={cx('flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-colors', role === r.id ? 'border-forest-600 bg-leaf-50' : 'border-line hover:border-forest-300')}>
              <span className={cx('rounded-lg p-1.5', role === r.id ? 'bg-forest-700 text-white' : 'bg-mist text-muted')}>{r.icon}</span>
              <span>
                <span className="block text-sm font-bold">{r.title}</span>
                <span className="block text-[11px] text-muted">{r.desc}</span>
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <TextInput label="Nom complet" required value={form.full_name} error={errors.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="Votre nom complet" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Téléphone" required value={form.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} placeholder="07 07 12 34 56" inputMode="tel" />
            <SelectInput label="Ville" value={form.city} onChange={(e) => set('city', e.target.value)}>
              {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </SelectInput>
          </div>

          {role === 'depot' && (
            <section className="rounded-2xl border border-forest-200 bg-forest-50/60 p-4 sm:p-5" aria-labelledby="depot-details-title">
              <div className="mb-4">
                <h2 id="depot-details-title" className="font-display text-base font-bold text-forest-900">Informations du dépôt</h2>
                <p className="mt-1 text-sm text-muted">Ces informations créeront votre fiche visible par les clients. Vous pourrez les modifier ensuite.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextInput label="Nom commercial du dépôt" required value={form.depot_name} error={errors.depot_name} onChange={(e) => set('depot_name', e.target.value)} placeholder="Nom commercial du dépôt" />
                </div>
                <TextInput label="Commune" value={form.commune} onChange={(e) => set('commune', e.target.value)} placeholder="Votre commune" />
                <TextInput label="Quartier" value={form.quartier} onChange={(e) => set('quartier', e.target.value)} placeholder="Votre quartier" />
                <div className="sm:col-span-2">
                  <TextInput label="Adresse précise" value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Rue, repère ou indication pour trouver le dépôt" />
                </div>
                <div className="sm:col-span-2">
                  <TextInput label="Horaires d'ouverture" value={form.opening_hours} onChange={(e) => set('opening_hours', e.target.value)} placeholder="Vos horaires d'ouverture" />
                </div>
              </div>
            </section>
          )}

          {role === 'fournisseur' && (
            <section className="rounded-2xl border border-forest-200 bg-forest-50/60 p-4 sm:p-5" aria-labelledby="supplier-details-title">
              <div className="mb-4">
                <h2 id="supplier-details-title" className="font-display text-base font-bold text-forest-900">Informations de l'entreprise</h2>
                <p className="mt-1 text-sm text-muted">Votre fiche fournisseur sera créée avec ces informations. La vérification sera effectuée par BON GAZ.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextInput label="Raison sociale" required value={form.supplier_name} error={errors.supplier_name} onChange={(e) => set('supplier_name', e.target.value)} placeholder="Raison sociale de l'entreprise" />
                </div>
                <div className="sm:col-span-2">
                  <TextInput label="Adresse de l'entreprise" value={form.supplier_address} onChange={(e) => set('supplier_address', e.target.value)} placeholder="Adresse du siège ou dépôt" />
                </div>
                <div className="sm:col-span-2">
                  <TextInput label="Email de contact" type="email" value={form.supplier_contact_email} error={errors.supplier_contact_email} onChange={(e) => set('supplier_contact_email', e.target.value)} placeholder="contact@votreentreprise.ci" />
                </div>
              </div>
            </section>
          )}
          <TextInput label="Email" type="email" required value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} placeholder="Votre adresse e-mail" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Mot de passe" type="password" required value={form.password} error={errors.password} onChange={(e) => set('password', e.target.value)} placeholder="Créez un mot de passe" />
            <TextInput label="Confirmation" type="password" required value={form.confirm} error={errors.confirm} onChange={(e) => set('confirm', e.target.value)} placeholder="Confirmez votre mot de passe" />
          </div>
          {notice && <div className="rounded-xl bg-leaf-50 px-4 py-3 text-sm text-forest-800" role="status"><p>{notice}</p>{/Compte créé|confirmation|confirmation/i.test(notice) && validEmail(form.email) && <button type="button" onClick={resendSignupConfirmation} disabled={resendingConfirmation || resendCooldown > 0} className="mt-2 font-semibold underline disabled:opacity-50">{resendingConfirmation ? 'Renvoi en cours…' : resendCooldown > 0 ? `Réessayer dans ${resendCooldown} s` : 'Renvoyer le lien de confirmation'}</button>}</div>}
          <button className="btn btn-primary btn-lg w-full" disabled={loading}>{loading ? 'Création…' : 'Créer mon compte'}</button>

          <button type="button" onClick={startGoogleSignup} disabled={googleLoading || loading || oauthProcessing} className="btn btn-ghost w-full disabled:opacity-60">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
            {googleLoading ? 'Redirection vers Google…' : 'Continuer avec Google'}
          </button>
          {oauthProcessing && <p className="text-center text-sm text-muted" role="status">Finalisation de votre compte Google…</p>}
          {isGoogleCallback && user && !oauthProcessing && notice && <button type="button" className="btn btn-secondary w-full" onClick={() => { oauthAttempted.current = false; setNotice(null); setOauthProcessing(true); setOauthRetryCount((count) => count + 1); }}>Réessayer la finalisation</button>}

          <p className="text-center text-xs text-muted">
            En créant un compte vous acceptez les <Link to="/conditions" className="font-semibold text-forest-700 underline">conditions générales</Link> et la <Link to="/confidentialite" className="font-semibold text-forest-700 underline">politique de confidentialité</Link>.
          </p>
        </form>

        <p className="mt-4 text-center text-sm text-muted">
          Déjà inscrit ? <Link to="/connexion" className="font-semibold text-forest-700 hover:underline">Se connecter</Link>
        </p>
      </div>
    </div>
  );
}
