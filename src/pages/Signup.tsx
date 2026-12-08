import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserRound, Store, Building2, Truck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { validEmail, validPhoneCI, cx } from '../lib/utils';
import { TextInput, SelectInput } from '../components/Field';
import type { Role } from '../lib/types';

const ROLES: { id: Role; icon: ReactNode; title: string; desc: string }[] = [
  { id: 'client', icon: <UserRound size={20} />, title: 'Client', desc: 'Commander du gaz et suivre mes livraisons' },
  { id: 'depot', icon: <Store size={20} />, title: 'Dépôt de gaz', desc: 'Vendre, gérer stock et commandes' },
  { id: 'fournisseur', icon: <Building2 size={20} />, title: 'Fournisseur', desc: 'Approvisionner les dépôts, gérer la flotte' },
  { id: 'chauffeur', icon: <Truck size={20} />, title: 'Chauffeur', desc: 'Exécuter les missions de transport' },
];

const CITIES = ['Abidjan', 'Bouaké', 'Yamoussoukro', 'San-Pédro', 'Daloa', 'Korhogo', 'Man', 'Gagnoa', 'Abengourou', 'Autre'];

export default function Signup() {
  const { signUp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState<Role>(() => { const candidate = params.get('role'); return ['client', 'depot', 'fournisseur', 'chauffeur'].includes(candidate || '') ? candidate as Role : 'client'; });
  const [form, setForm] = useState({ full_name: '', phone: '', city: 'Abidjan', depot_name: '', commune: '', quartier: '', address: '', opening_hours: '', supplier_name: '', supplier_address: '', supplier_contact_email: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.full_name.trim().length < 3) errs.full_name = 'Nom complet requis (3 caractères minimum).';
    if (role === 'depot' && form.depot_name.trim().length < 3) errs.depot_name = 'Le nom du dépôt doit contenir au moins 3 caractères.';
    if (role === 'fournisseur' && form.supplier_name.trim().length < 3) errs.supplier_name = 'La raison sociale doit contenir au moins 3 caractères.';
    if (role === 'fournisseur' && form.supplier_contact_email && !validEmail(form.supplier_contact_email)) errs.supplier_contact_email = 'Email de contact invalide.';
    if (!validPhoneCI(form.phone)) errs.phone = 'Numéro ivoirien invalide (ex : 07 07 12 34 56, 10 chiffres).';
    if (!validEmail(form.email)) errs.email = 'Adresse email invalide.';
    if (form.password.length < 8) errs.password = '8 caractères minimum.';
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
          <TextInput label="Nom complet" required value={form.full_name} error={errors.full_name} onChange={(e) => set('full_name', e.target.value)} placeholder="Ex : Aya Konan" />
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
                  <TextInput label="Nom commercial du dépôt" required value={form.depot_name} error={errors.depot_name} onChange={(e) => set('depot_name', e.target.value)} placeholder="Ex. Dépôt BON GAZ Angré" />
                </div>
                <TextInput label="Commune" value={form.commune} onChange={(e) => set('commune', e.target.value)} placeholder="Ex. Cocody" />
                <TextInput label="Quartier" value={form.quartier} onChange={(e) => set('quartier', e.target.value)} placeholder="Ex. Angré 8e tranche" />
                <div className="sm:col-span-2">
                  <TextInput label="Adresse précise" value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Rue, repère ou indication pour trouver le dépôt" />
                </div>
                <div className="sm:col-span-2">
                  <TextInput label="Horaires d'ouverture" value={form.opening_hours} onChange={(e) => set('opening_hours', e.target.value)} placeholder="Ex. Lun–Sam : 8h–19h" />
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
                  <TextInput label="Raison sociale" required value={form.supplier_name} error={errors.supplier_name} onChange={(e) => set('supplier_name', e.target.value)} placeholder="Ex. Société Ivoirienne de Gaz" />
                </div>
                <div className="sm:col-span-2">
                  <TextInput label="Adresse de l'entreprise" value={form.supplier_address} onChange={(e) => set('supplier_address', e.target.value)} placeholder="Adresse du siège ou dépôt" />
                </div>
                <div className="sm:col-span-2">
                  <TextInput label="Email de contact" type="email" value={form.supplier_contact_email} error={errors.supplier_contact_email} onChange={(e) => set('supplier_contact_email', e.target.value)} placeholder="contact@entreprise.ci" />
                </div>
              </div>
            </section>
          )}
          <TextInput label="Email" type="email" required value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} placeholder="vous@exemple.ci" />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Mot de passe" type="password" required value={form.password} error={errors.password} onChange={(e) => set('password', e.target.value)} placeholder="8 caractères minimum" />
            <TextInput label="Confirmation" type="password" required value={form.confirm} error={errors.confirm} onChange={(e) => set('confirm', e.target.value)} placeholder="Répétez le mot de passe" />
          </div>
          {notice && <p className="rounded-xl bg-leaf-50 px-4 py-3 text-sm text-forest-800">{notice}</p>}
          <button className="btn btn-primary btn-lg w-full" disabled={loading}>{loading ? 'Création…' : 'Créer mon compte'}</button>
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
