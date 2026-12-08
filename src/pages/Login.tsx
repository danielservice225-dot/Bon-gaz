import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, Info } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { validEmail, cx } from '../lib/utils';
import { TextInput } from '../components/Field';
import { signInWithGoogle } from '../lib/googleAuth';

const DEMO_ACCOUNTS = [
  { role: 'Client', email: 'demo@bongaz.ci', desc: 'panier, commandes, suivi' },
  { role: 'Dépôt', email: 'depot@bongaz.ci', desc: 'tableau de bord Angré' },
  { role: 'Dépôt 2', email: 'depot2@bongaz.ci', desc: 'tableau de bord Yopougon' },
  { role: 'Fournisseur', email: 'fournisseur@bongaz.ci', desc: 'logistique & flotte' },
  { role: 'Chauffeur', email: 'chauffeur@bongaz.ci', desc: 'missions GPS' },
  { role: 'Admin', email: 'admin@bongaz.ci', desc: 'supervision nationale' },
];

const roleHome: Record<string, string> = {
  depot: '/depot', fournisseur: '/fournisseur', chauffeur: '/chauffeur', admin: '/admin', client: '/profil',
};

export default function Login() {
  const { user, profile, loading: authLoading, signIn, resendConfirmation } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { next?: string } };
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      navigate(roleHome[profile?.role || 'client'] || '/profil', { replace: true });
    }
  }, [authLoading, user, profile, navigate]);

  const submitGoogle = async () => {
    setGoogleLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError((err as Error).message);
      setGoogleLoading(false);
    }
  };

  const submit = async (e: React.FormEvent, overrideEmail?: string, overridePassword?: string) => {
    e.preventDefault();
    const em = overrideEmail ?? email;
    const pw = overridePassword ?? password;
    if (!validEmail(em)) { setError('Adresse email invalide.'); return; }
    if (!pw) { setError('Mot de passe requis.'); return; }
    setLoading(true);
    setError(null);
    setConfirmationNotice(null);
    try {
      await signIn(em, pw);
      toast('Connexion réussie', 'success');
      const queryNext = searchParams.get('next');
      // On n'accepte que des chemins internes (évite les redirections vers un autre site).
      const next = location.state?.next || (queryNext && queryNext.startsWith('/') && !queryNext.startsWith('//') ? queryNext : undefined);
      navigate(next || '/profil');
    } catch (err) {
      const message = (err as Error).message;
      setError(message === 'EMAIL_NOT_CONFIRMED' ? 'Ton adresse e-mail n’est pas encore confirmée. Renvoie le lien de confirmation ci-dessous, puis clique dessus dans ta boîte mail.' : message);
    } finally {
      setLoading(false);
    }
  };

  const resendEmail = async () => {
    if (!validEmail(email)) { setError('Saisis d’abord une adresse e-mail valide.'); return; }
    setResending(true);
    setConfirmationNotice(null);
    try {
      await resendConfirmation(email);
      setConfirmationNotice('Un nouveau lien de confirmation vient d’être envoyé. Vérifie aussi les dossiers Spam et Promotions.');
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-6 px-4 py-6 sm:py-10 md:grid-cols-[1fr_320px] md:gap-8">
      <div className="card p-6 sm:p-8">
        <span className="mb-3 inline-flex rounded-xl bg-forest-50 p-3 text-forest-700"><LogIn size={26} /></span>
        <h1 className="font-display text-2xl font-extrabold">Connexion</h1>
        <p className="mt-1 text-sm text-muted">Accédez à vos commandes ou à votre espace professionnel.</p>

        <form onSubmit={(e) => submit(e)} className="mt-6 space-y-4" noValidate>
          <TextInput label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.ci" autoComplete="email" />
          <TextInput label="Mot de passe" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          {error && <p className="err" role="alert">{error}</p>}
          {error?.includes('pas encore confirmée') && (
            <button type="button" onClick={resendEmail} disabled={resending || loading} className="w-full text-left text-sm font-semibold text-forest-700 underline disabled:opacity-50">
              {resending ? 'Envoi du lien…' : 'Renvoyer l’e-mail de confirmation'}
            </button>
          )}
          {confirmationNotice && <p className="rounded-xl bg-leaf-50 px-4 py-3 text-sm text-forest-800" role="status">{confirmationNotice}</p>}
          <button className="btn btn-primary btn-lg w-full" disabled={loading}>{loading ? 'Connexion…' : 'Se connecter'}</button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" /> ou <span className="h-px flex-1 bg-line" /></div>
        <button type="button" onClick={submitGoogle} disabled={googleLoading || loading} className="btn btn-ghost w-full disabled:opacity-60">
          <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
          {googleLoading ? 'Redirection vers Google…' : 'Continuer avec Google'}
        </button>

        <p className="mt-6 text-center text-sm text-muted">
          Pas encore de compte ? <Link to="/inscription" className="font-semibold text-forest-700 hover:underline">Créer un compte</Link>
        </p>
      </div>

      <aside className="card h-fit border-forest-950 bg-forest-950 p-5 text-white">
        <p className="flex items-center gap-2 font-display font-bold"><Info size={16} className="text-leaf-300" /> Comptes de démonstration</p>
        <p className="mt-1 text-xs text-leaf-200/80">Un clic pour remplir et se connecter — données marquées DEMO.</p>
        <div className="mt-3 space-y-2">
          {DEMO_ACCOUNTS.map((a) => (
            <button key={a.email} onClick={(e) => submit(e, a.email, 'password123')} disabled={loading}
              className={cx('w-full rounded-xl bg-white/5 px-3.5 py-3 text-left transition-colors hover:bg-white/10')}>
              <p className="text-sm font-bold">{a.role}</p>
              <p className="break-all text-xs text-leaf-100/75">{a.desc} · {a.email}</p>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-leaf-100/75">Mot de passe commun : password123</p>
      </aside>
    </div>
  );
}
