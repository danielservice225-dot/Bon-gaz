import { useEffect, useState } from 'react';
import { Crosshair, BadgeCheck, Upload, Save, Crown, Clock, Store } from 'lucide-react';
import { api } from '../../lib/api';
import type { Depot, Plan, Subscription } from '../../lib/types';
import { formatXOF, cx } from '../../lib/utils';
import { TextInput, TextArea } from '../../components/Field';
import { FullLoader, ErrorBox } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';

export default function DepotInfo() {
  const { refreshProfile } = useAuth();
  const { toast } = useToast();
  const [depot, setDepot] = useState<Depot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [sub, setSub] = useState<Subscription | null>(null);
  const [subBusy, setSubBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const prof = await api<{ depot: Depot | null }>('/profile');
      if (!prof.depot) throw new Error('Aucun dépôt associé à votre compte.');
      setDepot(prof.depot);
      setForm({
        name: prof.depot.name || '', city: prof.depot.city || '', commune: prof.depot.commune || '',
        quartier: prof.depot.quartier || '', address: prof.depot.address || '', phone: prof.depot.phone || '',
        opening_hours: prof.depot.opening_hours || '', description: prof.depot.description || '',
      });
      setCoords({ lat: prof.depot.lat, lng: prof.depot.lng });
      const subRes = await api<{ plans: Plan[]; subscription: Subscription | null }>('/subscriptions');
      setPlans(subRes.plans || []);
      setSub(subRes.subscription);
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
      await api('/depots', { method: 'PATCH', body: { ...form, ...(coords ? { lat: coords.lat, lng: coords.lng } : {}) } });
      toast('Informations du dépôt mises à jour', 'success');
      refreshProfile();
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const grabPosition = () => {
    if (!('geolocation' in navigator)) { toast('Géolocalisation indisponible', 'error'); return; }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }); setGeoLoading(false); toast('Position GPS capturée — pensez à enregistrer', 'success'); },
      () => { setGeoLoading(false); toast('Position refusée ou indisponible', 'error'); },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  const uploadPhoto = async (file: File) => {
    if (!file.type.startsWith('image/')) { toast('Choisissez une image', 'error'); return; }
    if (file.size > 4 * 1024 * 1024) { toast('La photo doit peser 4 Mo maximum.', 'error'); return; }
    setUploading(true);
    try {
      const base64 = await new Promise<string>((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result).split(',')[1]);
        fr.onerror = () => rej(new Error('Lecture impossible'));
        fr.readAsDataURL(file);
      });
      const res = await api<{ url: string }>('/upload', { method: 'POST', body: { fileName: file.name, fileBase64: base64, contentType: file.type } });
      await api('/depots', { method: 'PATCH', body: { photo_url: res.url } });
      toast('Photo mise à jour', 'success');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const subscribe = async (plan: Plan) => {
    setSubBusy(true);
    try {
      const res = await api<{ notice: string }>('/subscriptions', { method: 'POST', body: { plan_id: plan.id } });
      toast(res.notice, 'info');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSubBusy(false);
    }
  };

  if (loading) return <FullLoader label="Chargement du dépôt…" />;
  if (error || !depot) return <ErrorBox message={error || 'Dépôt introuvable.'} onRetry={load} />;

  return (
    <div className="max-w-3xl">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Mon dépôt</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Gérez les informations visibles par les clients, votre localisation et votre abonnement.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {depot.is_verified ? <span className="badge badge-green"><BadgeCheck size={12} /> Vérifié par BON GAZ</span> : <span className="badge badge-orange">En attente de vérification</span>}
        {depot.is_demo && <span className="badge badge-gray">Données DEMO</span>}
        </div>
      </div>

      <div className="card mt-5 p-5">
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-mist/60 p-3 sm:flex-row sm:items-center sm:p-4">
          {depot.photo_url ? (
            <img src={depot.photo_url} alt={`Photo du dépôt ${depot.name}`} className="h-36 w-full rounded-lg object-cover sm:h-24 sm:w-36" />
          ) : (
            <div className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-white text-muted sm:h-24 sm:w-36">
              <Store size={24} />
              <span className="text-xs font-medium">Aucune photo</span>
            </div>
          )}
          <div className="min-w-0">
            <label className="btn btn-ghost btn-sm w-full cursor-pointer sm:w-auto">
              <Upload size={15} /> {uploading ? 'Envoi…' : 'Changer la photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} onChange={(e) => { const file = e.target.files?.[0]; e.currentTarget.value = ''; if (file) void uploadPhoto(file); }} />
            </label>
            <p className="mt-2 text-xs text-muted">Formats JPEG, PNG ou WebP · 4 Mo maximum.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <TextInput label="Nom du dépôt" required value={form.name} onChange={(e) => set('name', e.target.value)} />
          <TextInput label="Téléphone" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          <TextInput label="Ville" required value={form.city} onChange={(e) => set('city', e.target.value)} />
          <TextInput label="Commune" value={form.commune} onChange={(e) => set('commune', e.target.value)} />
          <TextInput label="Quartier" value={form.quartier} onChange={(e) => set('quartier', e.target.value)} />
          <TextInput label="Adresse" value={form.address} onChange={(e) => set('address', e.target.value)} />
          <TextInput label="Horaires d'ouverture" value={form.opening_hours} onChange={(e) => set('opening_hours', e.target.value)} placeholder="Lun–Sam : 8h–19h" />
          <div className="sm:col-span-2"><TextArea label="Description" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Spécialités, zone de livraison…" /></div>
        </div>
        <div className="mt-4 rounded-xl bg-mist p-4">
          <p className="text-sm font-semibold">Coordonnées GPS du dépôt</p>
          <p className="mt-0.5 text-xs text-muted">Utilisées pour la carte et le calcul des distances clients. {coords && <strong>({coords.lat.toFixed(5)}, {coords.lng.toFixed(5)})</strong>}</p>
          <button onClick={grabPosition} disabled={geoLoading} className="btn btn-ghost btn-sm mt-2">
            <Crosshair size={15} className={geoLoading ? 'animate-pulse' : ''} /> {geoLoading ? 'Capture…' : 'Capturer ma position actuelle'}
          </button>
        </div>
        <button onClick={save} disabled={saving} className="btn btn-primary mt-5 w-full sm:w-auto"><Save size={16} /> {saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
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
              <ul className="mt-2 space-y-1 text-xs text-muted">
                {(p.features || []).map((f, i) => <li key={i}>· {f}</li>)}
              </ul>
              <button onClick={() => subscribe(p)} disabled={subBusy} className={cx('btn btn-sm mt-3 w-full', sub?.plan === p.name ? 'btn-ghost' : 'btn-primary')}>
                {sub?.plan === p.name ? 'Formule actuelle' : 'Souscrire'}
              </button>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">La facturation réelle des abonnements nécessite un connecteur de paiement — souscription enregistrée en démonstration.</p>
      </div>
    </div>
  );
}
