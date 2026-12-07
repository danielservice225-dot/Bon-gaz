import { useEffect, useState } from 'react';
import { Check, X, CalendarClock, PackageSearch } from 'lucide-react';
import { api } from '../../lib/api';
import type { Supply, Truck } from '../../lib/types';
import { formatXOF, dateFr } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { SelectInput, TextInput, TextArea } from '../../components/Field';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

interface Driver { id: string; full_name: string; phone: string | null; supplier_id: number | null; }

export default function SupplierOrders() {
  const [supplies, setSupplies] = useState<Supply[] | null>(null);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [planTarget, setPlanTarget] = useState<Supply | null>(null);
  const [form, setForm] = useState({ truck_id: '', driver_id: '', scheduled_date: '', notes: '' });
  const { toast } = useToast();

  const load = async () => {
    try {
      const [s, fleet] = await Promise.all([api<Supply[]>('/supplies'), api<{ trucks: Truck[]; drivers: Driver[] }>('/fleet')]);
      setSupplies(s);
      setTrucks(fleet.trucks || []);
      setDrivers((fleet.drivers || []).filter((d) => d.supplier_id != null));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const act = async (s: Supply, action: string) => {
    setBusy(s.id);
    try {
      await api('/supplies', { method: 'PATCH', body: { id: s.id, action } });
      toast(action === 'accept' ? 'Demande acceptée' : 'Demande refusée', action === 'accept' ? 'success' : 'info');
      load();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(null); }
  };

  const plan = async () => {
    if (!planTarget) return;
    if (!form.truck_id || !form.driver_id || !form.scheduled_date) { toast('Camion, chauffeur et date requis', 'error'); return; }
    setBusy(planTarget.id);
    try {
      await api('/supplies', {
        method: 'PATCH',
        body: { id: planTarget.id, action: 'plan', truck_id: Number(form.truck_id), driver_id: form.driver_id, scheduled_date: form.scheduled_date },
      });
      toast('Transport planifié — le chauffeur est notifié', 'success');
      setPlanTarget(null);
      load();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(null); }
  };

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Commandes des dépôts</h1>
      <p className="mt-1 text-sm text-muted">Demandes d'approvisionnement envoyées par les dépôts partenaires.</p>

      {error && <div className="mt-4"><ErrorBox message={error} onRetry={load} /></div>}

      <div className="card mt-5 overflow-hidden">
        {!supplies ? <TableSkeleton rows={6} /> : supplies.length === 0 ? (
          <div className="p-6"><EmptyState icon={<PackageSearch size={32} />} title="Aucune demande" hint="Les demandes des dépôts apparaîtront ici." /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Réf.</th><th>Dépôt</th><th>Produit</th><th>Qté</th><th>Prix prop.</th><th>Planifiée</th><th>Livraison</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {supplies.map((s) => (
                  <tr key={s.id}>
                    <td className="font-semibold">{s.ref}</td>
                    <td>
                      <p className="font-medium">{s.depot?.name || '—'}</p>
                      <p className="text-xs text-muted">{[s.depot?.commune, s.depot?.city].filter(Boolean).join(', ')} · {dateFr(s.created_at)}</p>
                    </td>
                    <td className="text-muted">{s.product?.brand} {s.product?.capacity_kg} kg</td>
                    <td className="font-semibold">{s.quantity}</td>
                    <td className="text-muted">{s.unit_price ? formatXOF(s.unit_price) : 'à convenir'}</td>
                    <td className="text-xs text-muted">{s.scheduled_date ? dateFr(s.scheduled_date, true) : '—'}</td>
                    <td className="text-xs text-muted">{s.delivery ? `${s.delivery.ref}` : '—'}</td>
                    <td><StatusBadge status={s.status} kind="supply" /></td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        {s.status === 'envoyee' && (
                          <>
                            <button onClick={() => act(s, 'accept')} disabled={busy === s.id} className="btn btn-primary btn-sm"><Check size={14} /> Accepter</button>
                            <button onClick={() => act(s, 'refuse')} disabled={busy === s.id} className="btn btn-danger btn-sm"><X size={14} /></button>
                          </>
                        )}
                        {['acceptee', 'envoyee'].includes(s.status) && (
                          <button onClick={() => setPlanTarget(s)} className="btn btn-ghost btn-sm"><CalendarClock size={14} /> Planifier</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!planTarget} onClose={() => setPlanTarget(null)} title={`Planifier ${planTarget?.ref || ''}`}>
        <div className="space-y-4">
          <p className="text-sm text-muted">{planTarget?.quantity} × {planTarget?.product?.brand} {planTarget?.product?.capacity_kg} kg vers {planTarget?.depot?.name}.</p>
          <SelectInput label="Camion" required value={form.truck_id} onChange={(e) => setForm((f) => ({ ...f, truck_id: e.target.value }))}>
            <option value="">Choisir…</option>
            {trucks.map((t) => <option key={t.id} value={t.id}>{t.plate} — {t.model || 'camion'} {t.status === 'en_mission' ? '(en mission)' : ''}</option>)}
          </SelectInput>
          <SelectInput label="Chauffeur" required value={form.driver_id} onChange={(e) => setForm((f) => ({ ...f, driver_id: e.target.value }))}>
            <option value="">Choisir…</option>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name}{d.phone ? ` — ${d.phone}` : ''}</option>)}
          </SelectInput>
          <TextInput label="Date et heure de chargement" required type="datetime-local" value={form.scheduled_date} onChange={(e) => setForm((f) => ({ ...f, scheduled_date: e.target.value }))} />
          <TextArea label="Notes de transport" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Itinéraire, accès au dépôt…" />
          {drivers.length === 0 && <p className="text-xs text-flame-700">Aucun chauffeur lié à votre entreprise : liez des chauffeurs depuis « Flotte & chauffeurs ».</p>}
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setPlanTarget(null)}>Annuler</button>
            <button className="btn btn-primary" onClick={plan} disabled={busy !== null}>Planifier le transport</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
