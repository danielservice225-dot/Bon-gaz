import { useEffect, useState } from 'react';
import { Truck, UserRound, MapPin, Timer, RefreshCw, Info } from 'lucide-react';
import { api } from '../../lib/api';
import type { Delivery, Depot, Supplier } from '../../lib/types';
import { timeAgo } from '../../lib/utils';
import MapView from '../../components/MapView';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';

export default function AdminLogistics() {
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);
  const [depots, setDepots] = useState<Depot[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [deliveryRows, depotRows, supplierRows] = await Promise.all([
        api<Delivery[]>('/admin?view=logistics'), api<Depot[]>('/depots'), api<Supplier[]>('/suppliers'),
      ]);
      setDeliveries(deliveryRows || []);
      setDepots((depotRows || []).filter((d) => d.is_verified && !d.is_demo && d.location_source === 'device_geolocation' && d.location_accuracy_m != null && d.lat != null && d.lng != null));
      setSuppliers((supplierRows || []).filter((s) => s.is_verified && !s.is_demo && s.location_source === 'device_geolocation' && s.location_accuracy_m != null && s.lat != null && s.lng != null));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!deliveries) return <FullLoader label="Chargement du plan logistique national…" />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Logistique & camions</h1>
          <p className="mt-1 text-sm text-muted">Transports actifs sur le territoire — actualisation toutes les 10 s.</p>
        </div>
        <button onClick={load} className="btn btn-ghost btn-sm"><RefreshCw size={15} /> Actualiser</button>
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-xl border border-dashed border-forest-300 bg-leaf-50/60 p-3.5 text-xs text-muted">
        <Info size={14} className="mt-0.5 shrink-0 text-forest-600" />
        Les positions affichées proviennent exclusivement des appareils GPS des chauffeurs autorisés ayant activé le partage.
        Aucune position n'est simulée. Un camion sans partage actif apparaît sans position temps réel.
      </p>

      {deliveries.length === 0 && depots.length === 0 && suppliers.length === 0 ? (
        <div className="mt-5"><EmptyState icon={<Truck size={32} />} title="Aucun transport actif" hint="Les missions apparaîtront dès qu'un transport sera planifié." /></div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_460px]">
          <div className="space-y-3">
            {depots.length > 0 && <p className="text-xs font-bold uppercase tracking-wide text-forest-700">Dépôts GPS : {depots.length}</p>}
            {suppliers.length > 0 && <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Fournisseurs GPS : {suppliers.length}</p>}
            {deliveries.map((d) => (
              <div key={d.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold">{d.ref} <StatusBadge status={d.status} kind="delivery" className="ml-2" /></p>
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-muted"><MapPin size={13} /> {d.origin_name} → {d.dest_name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="flex items-center gap-1"><Truck size={12} /> {d.truck?.plate || 'Camion non affecté'}</span>
                      <span className="flex items-center gap-1"><UserRound size={12} /> {d.driver?.full_name || 'Chauffeur non affecté'}</span>
                      {d.eta_minutes != null && <span className="flex items-center gap-1"><Timer size={12} /> ETA ~{d.eta_minutes} min</span>}
                      <span>maj {timeAgo(d.updated_at)}</span>
                    </p>
                  </div>
                  <span className={d.current_lat != null ? 'badge badge-green' : 'badge badge-gray'}>
                    {d.current_lat != null && d.gps_last_at && Date.now() - new Date(d.gps_last_at).getTime() <= 120000 ? 'GPS récent' : d.current_lat != null && d.gps_last_at ? 'Dernière position connue' : 'Sans position GPS'}
                  </span>
                </div>
                {d.current_lat != null && d.current_lng != null && (
                  <p className="mt-2 text-xs font-semibold text-forest-700">Dernière position GPS connue : ({d.current_lat.toFixed(5)}, {d.current_lng.toFixed(5)}){d.gps_accuracy_m != null ? ` · précision annoncée ±${Math.round(d.gps_accuracy_m)} m` : ''}{d.gps_last_at ? ` · relevé ${new Date(d.gps_last_at).toLocaleString('fr-FR')}` : ' · date GPS inconnue'}</p>
                )}
              </div>
            ))}
          </div>
          <div>
            <MapView
              height={480}
              markers={[
                ...depots.map((d) => ({ lat: d.lat!, lng: d.lng!, color: '#0B5D3B', label: `Dépôt : ${d.name} · GPS ±${Math.round(d.location_accuracy_m!)} m` })),
                ...suppliers.map((s) => ({ lat: s.lat!, lng: s.lng!, color: '#2C6FB5', label: `Fournisseur : ${s.name} · GPS ±${Math.round(s.location_accuracy_m!)} m` })),
                ...deliveries.flatMap((d) => {
                  const pts: { lat: number; lng: number; color?: string; label?: string }[] = [];
                  if (d.current_lat != null && d.current_lng != null) pts.push({ lat: d.current_lat, lng: d.current_lng, color: d.type === 'approvisionnement' ? '#2C6FB5' : '#E9720F', label: `${d.truck?.plate || d.ref} — ${d.gps_last_at && Date.now() - new Date(d.gps_last_at).getTime() <= 120000 ? 'GPS récent' : 'dernière position connue'} — ${d.dest_name}` });
                  else if (d.dest_lat != null && d.dest_lng != null) pts.push({ lat: d.dest_lat, lng: d.dest_lng, color: '#B42318', label: `${d.ref} — destination client GPS` });
                  return pts;
                }),
              ]}
            />
            <p className="mt-2 text-xs text-muted">Vert : dépôts GPS · Bleu : fournisseurs GPS / approvisionnements · Orange : chauffeurs en livraison · Rouge : destination GPS client. Seules les coordonnées capturées par GPS sont affichées. Carte © OpenStreetMap (MapLibre).</p>
          </div>
        </div>
      )}
    </div>
  );
}
