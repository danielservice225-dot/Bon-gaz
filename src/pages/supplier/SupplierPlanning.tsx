import { useEffect, useState } from 'react';
import { MapPin, Truck as TruckIcon, UserRound, Timer, RefreshCw, CalendarClock } from 'lucide-react';
import { api } from '../../lib/api';
import type { Delivery, Supply, Truck } from '../../lib/types';
import { dateFr, timeAgo, cx } from '../../lib/utils';
import MapView from '../../components/MapView';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { SelectInput, TextInput } from '../../components/Field';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

interface Driver { id: string; full_name: string; phone: string | null; supplier_id: number | null; }

export default function SupplierPlanning() {
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<Delivery | null>(null);
  const [form, setForm] = useState({ truck_id: '', driver_id: '' });
  const { toast } = useToast();

  const load = async () => {
    try {
      const [d, s, fleet] = await Promise.all([api<Delivery[]>('/deliveries'), api<Supply[]>('/supplies'), api<{ trucks: Truck[]; drivers: Driver[] }>('/fleet')]);
      setDeliveries((d || []).filter((x) => x.status !== 'reception_confirmee'));
      setSupplies((s || []).filter((x) => ['envoyee', 'acceptee'].includes(x.status)));
      setTrucks(fleet.trucks || []);
      setDrivers((fleet.drivers || []).filter((x) => x.supplier_id != null));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const saveAssign = async () => {
    if (!assignTarget) return;
    try {
      await api('/deliveries', {
        method: 'PATCH',
        body: { id: assignTarget.id, action: 'assign', truck_id: form.truck_id ? Number(form.truck_id) : null, driver_id: form.driver_id || null },
      });
      toast('Affectation enregistrée — le chauffeur est notifié', 'success');
      setAssignTarget(null);
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!deliveries) return <FullLoader label="Chargement du plan de transport…" />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Planification des livraisons</h1>
          <p className="mt-1 text-sm text-muted">Transports actifs et affectations camion/chauffeur. Actualisation toutes les 15 s.</p>
        </div>
        <button onClick={load} className="btn btn-ghost btn-sm"><RefreshCw size={15} /> Actualiser</button>
      </div>

      {deliveries.length === 0 ? (
        <div className="mt-6"><EmptyState icon={<CalendarClock size={32} />} title="Aucun transport actif" hint="Planifiez un approvisionnement depuis « Commandes des dépôts »." /></div>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_420px]">
          <div className="space-y-3">
            {deliveries.map((d) => (
              <div key={d.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold">{d.ref} <StatusBadge status={d.status} kind="delivery" className="ml-2" /></p>
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-muted"><MapPin size={13} /> {d.origin_name} → {d.dest_name} · {d.cargo || ''}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="flex items-center gap-1"><TruckIcon size={12} /> {d.truck?.plate || 'Non affecté'}</span>
                      <span className="flex items-center gap-1"><UserRound size={12} /> {d.driver?.full_name || 'Non affecté'}</span>
                      {d.eta_minutes != null && <span className="flex items-center gap-1"><Timer size={12} /> ETA ~{d.eta_minutes} min</span>}
                      <span>maj {timeAgo(d.updated_at)}</span>
                    </p>
                  </div>
                  <button onClick={() => { setForm({ truck_id: d.truck_id ? String(d.truck_id) : '', driver_id: d.driver_id || '' }); setAssignTarget(d); }} className="btn btn-ghost btn-sm">Affecter</button>
                </div>
                {d.current_lat != null && d.current_lng != null && (
                  <p className="mt-2 text-xs font-semibold text-forest-700">Dernière position GPS transmise : ({d.current_lat.toFixed(4)}, {d.current_lng.toFixed(4)})</p>
                )}
              </div>
            ))}
            {supplies.length > 0 && (
              <div className="card p-4">
                <p className="font-display font-bold">Demandes en attente de planification</p>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {supplies.map((s) => (
                    <li key={s.id} className="flex items-center justify-between">
                      <span className="text-muted">{s.ref} — {s.depot?.name} · {s.quantity} bouteilles</span>
                      <StatusBadge status={s.status} kind="supply" />
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted">Planifiez depuis « Commandes des dépôts » pour créer la mission de transport.</p>
              </div>
            )}
          </div>
          <div>
            <MapView
              height={420}
              markers={deliveries.flatMap((d) => {
                const pts: { lat: number; lng: number; color?: string; label?: string }[] = [];
                if (d.origin_lat && d.origin_lng) pts.push({ lat: d.origin_lat, lng: d.origin_lng, color: '#0B5D3B', label: `Départ : ${d.origin_name}` });
                if (d.dest_lat && d.dest_lng) pts.push({ lat: d.dest_lat, lng: d.dest_lng, color: '#E9720F', label: `Arrivée : ${d.dest_name}` });
                if (d.current_lat && d.current_lng) pts.push({ lat: d.current_lat, lng: d.current_lng, color: '#2C6FB5', label: `Camion ${d.truck?.plate || d.ref} — ${d.status}` });
                return pts;
              })}
            />
            <p className="mt-2 text-xs text-muted">Positions GPS réelles transmises par les appareils des chauffeurs autorisés — aucune simulation.</p>
          </div>
        </div>
      )}

      <Modal open={!!assignTarget} onClose={() => setAssignTarget(null)} title={`Affectation — ${assignTarget?.ref || ''}`}>
        <div className="space-y-4">
          <SelectInput label="Camion" value={form.truck_id} onChange={(e) => setForm((f) => ({ ...f, truck_id: e.target.value }))}>
            <option value="">Non affecté</option>
            {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate} {cx() && ''}— {t.status === 'en_mission' ? '(en mission)' : t.status}</option>)}
          </SelectInput>
          <SelectInput label="Chauffeur" value={form.driver_id} onChange={(e) => setForm((f) => ({ ...f, driver_id: e.target.value }))}>
            <option value="">Non affecté</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name}{d.phone ? ` — ${d.phone}` : ''}</option>)}
          </SelectInput>
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setAssignTarget(null)}>Annuler</button>
            <button className="btn btn-primary" onClick={saveAssign}>Enregistrer</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
