import { useEffect, useState } from 'react';
import { Crosshair, BadgeCheck, Save } from 'lucide-react';
import { api } from '../../lib/api';
import type { Supplier } from '../../lib/types';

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
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy: number; capturedAt: string } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const me = await api<{ supplier: Supplier | null }>('/suppliers?me=1');
      if (!me.supplier) throw new Error('Aucune entreprise associée à votre compte.');
      setSupplier(me.supplier);
      setForm({
        name: me.supplier.name || '', city: me.supplier.city || '', address: me.supplier.address || '',
        phone: me.supplier.phone || '', contact_email: me.supplier.contact_email || '',
      });
      setCoords(me.supplier.lat != null && me.supplier.lng != null && me.supplier.location_accuracy_m != null && me.supplier.location_captured_at ? { lat: me.supplier.lat, lng: me.supplier.lng, accuracy: me.supplier.location_accuracy_m, capturedAt: me.supplier.location_captured_at } : null);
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
      await api('/suppliers', { method: 'PATCH', body: { ...form, ...(coords ? { lat: coords.lat, lng: coords.lng, location_accuracy_m: coords.accuracy, location_source: 'device_geolocation', location_captured_at: coords.capturedAt } : {}) } });
      toast('Entreprise mise à jour — utilisée comme point de départ des transports', 'success');
      load();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setSaving(false); }
  };

  const grabPosition = () => {
    if (!('geolocation' in navigator)) { toast('Géolocalisation indisponible', 'error'); return; }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { latitude: lat, longitude: lng, accuracy } = p.coords;
        const capturedAt = new Date(p.timestamp).toISOString();
        const age = Date.now() - p.timestamp;
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || (lat === 0 && lng === 0) || !Number.isFinite(accuracy) || accuracy <= 0 || !Number.isFinite(age) || age < 0 || age > 60000) {
          setGeoLoading(false);
          toast('Le GPS a fourni une position invalide ou trop ancienne. Réessayez.', 'error');
          return;
        }
        setCoords({ lat, lng, accuracy, capturedAt });
        setGeoLoading(false);
        toast('Position de cet appareil capturée — vérifiez la précision puis enregistrez', 'success');
      },
      (e) => { setGeoLoading(false); toast(e.code === 1 ? 'Autorisation GPS refusée. Vous pouvez conserver votre adresse sans GPS.' : 'Position GPS indisponible. Vérifiez les réglages de localisation.', 'error'); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
  };

  if (loading) return <FullLoader label="Chargement de l'entreprise…" />;
  if (error || !supplier) return <ErrorBox message={error || 'Entreprise introuvable.'} onRetry={load} />;

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-2xl font-extrabold">Mon entreprise</h1>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {supplier.is_verified ? <span className="badge badge-green"><BadgeCheck size={12} /> Vérifié par BON GAZ</span> : <span className="badge badge-orange">En attente de vérification</span>}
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
          <p className="mt-0.5 text-xs text-muted">Point de départ des missions de transport. {coords ? <strong>GPS appareil ±{Math.round(coords.accuracy)} m · relevé {new Date(coords.capturedAt).toLocaleString('fr-FR')}</strong> : <strong className="text-flame-700">Aucune position GPS vérifiée enregistrée</strong>}</p>
          <button onClick={grabPosition} disabled={geoLoading} className="btn btn-ghost btn-sm mt-2"><Crosshair size={15} /> {geoLoading ? "Capture GPS…" : "Capturer ma position actuelle"}</button>
        </div>
        <button onClick={save} disabled={saving} className="btn btn-primary mt-5"><Save size={16} /> {saving ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>

      <div className="card mt-6 p-5">
        <p className="font-display font-bold">Services professionnels</p>
        <p className="mt-1 text-sm text-muted">Les conditions commerciales et les éventuels abonnements seront publiés après validation des tarifs et des moyens de règlement.</p>
      </div>
    </div>
  );
}
