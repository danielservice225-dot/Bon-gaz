import { useEffect, useState } from 'react';
import { Crosshair, BadgeCheck, Save, Crown, Clock } from 'lucide-react';
import { api } from '../../lib/api';
import type { Plan, Subscription, Supplier } from '../../lib/types';
import { formatXOF, cx } from '../../lib/utils';
import { TextInput } from '../../components/Field';
import { FullLoader, ErrorBox } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

export default function SupplierInfo() {
  const { toast } = useToast();
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', city: '', address: '', phone: '', contact_email: '' });
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [sub, setSub] = useState<Subscription | null>(null);
  const [subBusy, setSubBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [me, subs] = await Promise.all([api<{ supplier: Supplier | null }>('/suppliers?me=1'), api<{ plans: Plan[]; subscription: Subscription | null }>('/subscriptions')]);
      if (!me.supplier) throw new Error('Aucune entreprise associée à votre compte.');
      setSupplier(me.supplier);
      setForm({
        name: me.supplier.name || '', city: me.supplier.city || '', address: me.supplier.address || '',
        phone: me.supplier.phone || '', contact_email: me.supplier.contact_email || '',
      });
      setCoords(me.supplier.lat != null && me.supplier.lng != null ? { lat: me.supplier.lat, lng: me.supplier.lng } : null);
      setPlans(subs.plans || []);
      setSub(subs.subscription);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.name || !form.city) { toast('Nom et ville obligatoires', 'error'); return; }
    setSaving(true);
    try {
      await api('/suppliers', { method: 'PATCH', body: { ...form, ...(coords ? { lat: coords.lat, lng: coords.lng } : {}) } });
      toast('Entreprise mise à jour — utilisée comme point de départ des transports', 'success');
      load();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setSaving(false); }
  };

  const grabPosition = () => {
    if (!('geolocation' in navigator)) { toast('Géolocalisation indisponible', 'error'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }); toast('Position capturée — pensez à enregistrer', 'success'); },
      () => toast('Position refusée ou indisponible', 'error'),
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const subscribe = async (plan: Plan) => {
    setSubBusy(true);
    try {
      const res = await api<{ notice: string }>('/subscriptions', { method: 'POST', body: { plan_id: plan.id } });
      toast(res.notice, 'info');
      load();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setSubBusy(false); }
  };

  if (loading) return <FullLoader label="Chargement de l'entreprise…" />;
  if (error || !supplier) return <ErrorBox message={error || 'Entreprise introuvable.'} onRetry={load} />;

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-2xl font-extrabold">Mon entreprise</h1>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {supplier.is_verified ? <span className="badge badge-green"><BadgeCheck size={12} /> Vérifié par BON GAZ</span> : <span className="badge badge-orange">En attente de vérification</span>}
        {supplier.is_demo && <span className="badge badge-gray">Données DEMO</span>}
      </div>

      <div className="card mt-5 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Raison sociale" required value={form.name} onChange={(e) => set('name', e.target.value)} />
          <TextInput label="Ville" required value={form.city} onChange={(e) => set('city', e.target.value)} />
          <TextInput label="Adresse" value={form.address} onChange={(e) => set('address', e.target.value)} />
          <TextInput label="Téléphone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          <TextInput label="Email de contact" type="email" value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} />
        </div>
        <div className="mt-4 rounded-xl bg-mist p-4">
          <p className="text-sm font-semibold">Coordonnées GPS du dépôt de départ</p>
          <p className="mt-0.5 text-xs text-muted">Point de départ des missions de transport. {coords && <strong>({coords.lat.toFixed(5)}, {coords.lng.toFixed(5)})</strong>}</p>
          <button onClick={grabPosition} className="btn btn-ghost btn-sm mt-2"><Crosshair size={15} /> Capturer ma position actuelle</button>
        </div>
        <button onClick={save} disabled={saving} className="btn btn-primary mt-5"><Save size={16} /> {saving ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>

      <div className="card mt-6 p-5">
        <p className="flex items-center gap-2 font-display font-bold"><Crown size={18} className="text-flame-600" /> Abonnement</p>
        {sub && (
          <p className="mt-2 flex items-center gap-2 rounded-xl bg-leaf-50 px-4 py-2.5 text-sm text-forest-800">
            <Clock size={15} /> Formule actuelle : <strong>{sub.plan}</strong> — {formatXOF(sub.amount)} · jusqu'au {new Date(sub.ends_at || '').toLocaleDateString('fr-FR')}
          </p>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className={cx('rounded-xl border-2 p-4', sub?.plan === p.name ? 'border-forest-600 bg-leaf-50' : 'border-line')}>
              <p className="font-display font-bold">{p.name}</p>
              <p className="mt-1 text-lg font-extrabold text-forest-700">{p.price === 0 ? 'Gratuit' : formatXOF(p.price)}<span className="text-xs font-normal text-muted">{p.price ? ' /mois' : ''}</span></p>
              <ul className="mt-2 space-y-1 text-xs text-muted">{(p.features || []).map((f, i) => <li key={i}>· {f}</li>)}</ul>
              <button onClick={() => subscribe(p)} disabled={subBusy} className={cx('btn btn-sm mt-3 w-full', sub?.plan === p.name ? 'btn-ghost' : 'btn-primary')}>
                {sub?.plan === p.name ? 'Formule actuelle' : 'Souscrire'}
              </button>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Facturation réelle : connecteur de paiement à configurer (démonstration).</p>
      </div>
    </div>
  );
}
