import { useEffect, useState } from 'react';
import { Check, X, PackageSearch, Truck, ArrowRight, UserRound, MapPin } from 'lucide-react';
import { api } from '../../lib/api';
import type { Order } from '../../lib/types';
import { formatXOF, dateFr, PAYMENT_METHOD_LABEL, cx } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

const NEXT_ACTIONS: Record<string, { status: string; label: string }[]> = {
  en_attente: [{ status: 'confirmee', label: 'Confirmer' }],
  confirmee: [{ status: 'en_preparation', label: 'Passer en préparation' }],
  en_preparation: [{ status: 'prete', label: 'Marquer prête' }],
  prete: [{ status: 'en_livraison', label: 'Mettre en livraison' }],
};

export default function DepotOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [detail, setDetail] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [filter, setFilter] = useState('tous');
  const [drivers, setDrivers] = useState<{ id: string; full_name: string; phone: string | null }[]>([]);
  const [selectedDriver, setSelectedDriver] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    try {
      const res = await api<Order[]>('/orders');
      setOrders(res);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => { load(); }, []);

  const update = async (order: Order, status: string) => {
    setBusy(order.id);
    try {
      const res = await api<{ order: Order; delivery: unknown }>('/orders', { method: 'PATCH', body: { id: order.id, status } });
      toast(
        status === 'en_livraison'
          ? 'Commande mise en livraison — la livraison est créée et suivie.'
          : `Commande ${order.ref} mise à jour.`,
        'success'
      );
      setDetail(null);
      setCancelTarget(null);
      await load();
      void res;
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const loadDrivers = async () => {
    setLoadingDrivers(true);
    try {
      const list = await api<{ id: string; full_name: string; phone: string | null }[]>('/deliveries?available_drivers=1');
      setDrivers(list || []);
      setSelectedDriver(list?.[0]?.id || '');
      if (!list?.length) toast('Aucun livreur disponible actuellement.', 'info');
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setLoadingDrivers(false); }
  };

  const assignDriver = async () => {
    if (!detail?.delivery || !selectedDriver) return;
    setAssigning(true);
    try {
      await api('/deliveries', { method: 'PATCH', body: { id: detail.delivery.id, action: 'assign', driver_id: selectedDriver } });
      toast('Mission envoyée au livreur. Il recevra une notification.', 'success');
      setDetail(null);
      await load();
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setAssigning(false); }
  };

  const filtered = (orders || []).filter((o) => filter === 'tous' || o.status === filter);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Commandes reçues</h1>
          <p className="mt-1 text-sm text-muted">Confirmez, préparez et livrez : chaque changement de statut est notifié au client.</p>
        </div>
        <select className="input max-w-[220px] py-2 text-sm" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="tous">Tous les statuts</option>
          <option value="en_attente">En attente</option>
          <option value="confirmee">Confirmées</option>
          <option value="en_preparation">En préparation</option>
          <option value="prete">Prêtes</option>
          <option value="en_livraison">En livraison</option>
          <option value="livree">Livrées</option>
          <option value="annulee">Annulées</option>
        </select>
      </div>

      {error && <div className="mt-4"><ErrorBox message={error} onRetry={load} /></div>}

      <div className="card mt-5 overflow-hidden">
        {!orders ? <TableSkeleton rows={6} /> : filtered.length === 0 ? (
          <div className="p-6"><EmptyState icon={<PackageSearch size={32} />} title="Aucune commande" hint="Les nouvelles commandes de vos clients apparaîtront ici." /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead>
                <tr><th>Réf.</th><th>Date</th><th>Client</th><th>Articles</th><th>Total</th><th>Paiement</th><th>Statut</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <button onClick={() => { setDetail(o); if (o.delivery && !o.delivery.driver_id) void loadDrivers(); }} className="font-semibold text-forest-700 hover:underline">{o.ref}</button>
                    </td>
                    <td className="text-muted">{dateFr(o.created_at)}</td>
                    <td>
                      <p className="font-medium">{o.client?.full_name || '—'}</p>
                      {o.client?.phone && <p className="text-xs text-muted">{o.client.phone}</p>}
                    </td>
                    <td className="text-muted">{o.items?.map((i) => `${i.quantity}× ${i.products?.brand || ''} ${i.products?.capacity_kg || ''}kg`).join(', ')}</td>
                    <td className="font-semibold">{formatXOF(o.total)}</td>
                    <td>
                      <p className="text-xs">{PAYMENT_METHOD_LABEL[o.payment_method] || o.payment_method}</p>
                      <StatusBadge status={o.payment_status} kind="tx" />
                    </td>
                    <td><StatusBadge status={o.status} kind="order" /></td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        {(NEXT_ACTIONS[o.status] || []).map((a) => (
                          <button key={a.status} onClick={() => update(o, a.status)} disabled={busy === o.id}
                            className={cx('btn btn-sm', a.status === 'confirmee' ? 'btn-primary' : 'btn-ghost')}>
                            {a.status === 'en_livraison' ? <Truck size={14} /> : <Check size={14} />} {a.label}
                          </button>
                        ))}
                        {['en_attente', 'confirmee', 'en_preparation', 'prete'].includes(o.status) && (
                          <button onClick={() => setCancelTarget(o)} className="btn btn-danger btn-sm" disabled={busy === o.id}><X size={14} /> Annuler</button>
                        )}
                        {o.delivery && <span className="badge badge-gray" title={o.delivery.ref}>LVR suivie</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Commande ${detail?.ref || ''}`} wide>
        {detail?.delivery && !drivers.length && !detail.delivery.driver_id && <button className="sr-only" onClick={loadDrivers}>Charger les livreurs</button>}
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-mist p-3.5">
                <p className="text-xs font-bold uppercase text-muted">Client</p>
                <p className="mt-1 font-semibold">{detail.client?.full_name || '—'}</p>
                {detail.client?.phone && <p className="text-muted">{detail.client.phone}</p>}
                <p className="text-muted">{detail.client?.email}</p>
              </div>
              <div className="rounded-xl bg-mist p-3.5">
                <p className="text-xs font-bold uppercase text-muted">Livraison</p>
                <p className="mt-1 font-semibold">{detail.delivery_type === 'domicile' ? 'À domicile' : 'Retrait au dépôt'}</p>
                {detail.delivery_type === 'domicile' && <p className="text-muted">{[detail.delivery_address, detail.quartier, detail.commune, detail.city].filter(Boolean).join(', ')}</p>}
                {detail.note && <p className="mt-1 text-flame-700">Note : {detail.note}</p>}
                {detail.delivery && <p className="mt-1 text-forest-700">Livraison {detail.delivery.ref} ({detail.delivery.status})</p>}
              </div>
            </div>
            <table className="table-bon">
              <thead><tr><th>Produit</th><th>Qté</th><th>Prix unitaire</th><th>Total</th></tr></thead>
              <tbody>
                {detail.items?.map((i) => (
                  <tr key={i.id}>
                    <td>{i.products?.brand} {i.products?.capacity_kg} kg {i.products?.color}</td>
                    <td>{i.quantity}</td>
                    <td>{formatXOF(i.unit_price)}</td>
                    <td className="font-semibold">{formatXOF(i.quantity * i.unit_price)}</td>
                  </tr>
                ))}
                <tr><td colSpan={3} className="text-right text-muted">Frais de livraison</td><td className="font-semibold">{detail.delivery_fee ? formatXOF(detail.delivery_fee) : 'Gratuit'}</td></tr>
                <tr><td colSpan={3} className="text-right font-bold">Total</td><td className="font-display font-extrabold text-forest-700">{formatXOF(detail.total)}</td></tr>
              </tbody>
            </table>
            {detail.delivery_type === 'domicile' && detail.delivery && detail.status === 'en_livraison' && (
              <div className="rounded-xl border border-line p-3">
                <p className="flex items-center gap-2 font-semibold"><UserRound size={16} /> Affecter un livreur BON GAZ</p>
                {detail.delivery.driver ? (
                  <p className="mt-2 text-sm text-forest-700">Livreur : {detail.delivery.driver.full_name}</p>
                ) : (
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <select className="input min-w-0 flex-1" value={selectedDriver} onChange={(e) => setSelectedDriver(e.target.value)} disabled={loadingDrivers || drivers.length === 0}>
                      {drivers.length === 0 && <option value="">Aucun livreur disponible</option>}
                      {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name}{d.phone ? ` · ${d.phone}` : ''}</option>)}
                    </select>
                    <button className="btn btn-primary" onClick={assignDriver} disabled={assigning || loadingDrivers || !selectedDriver}>{assigning ? 'Envoi…' : 'Envoyer la mission'}</button>
                    <button className="btn btn-ghost" onClick={loadDrivers} disabled={loadingDrivers}>Actualiser</button>
                  </div>
                )}
                {detail.delivery.dest_lat != null && detail.delivery.dest_lng != null
                  ? <p className="mt-2 flex items-center gap-1 text-xs text-forest-700"><MapPin size={13} /> Position GPS exacte enregistrée pour le livreur.</p>
                  : <p className="mt-2 text-xs text-muted">Le livreur utilisera l’adresse saisie par le client (position GPS non fournie).</p>}
              </div>
            )}
            <div className="flex justify-end gap-2">
              {(NEXT_ACTIONS[detail.status] || []).map((a) => (
                <button key={a.status} onClick={() => update(detail, a.status)} disabled={busy === detail.id} className="btn btn-primary btn-sm">{a.label} <ArrowRight size={14} /></button>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Annuler la commande ?">
        <p className="text-sm text-muted">La commande <strong>{cancelTarget?.ref}</strong> sera annulée et le stock réservé sera restitué. Le client sera notifié. Cette action est définitive.</p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => setCancelTarget(null)}>Retour</button>
          <button className="btn btn-danger" disabled={busy !== null} onClick={() => cancelTarget && update(cancelTarget, 'annulee')}>Confirmer l'annulation</button>
        </div>
      </Modal>
    </div>
  );
}
