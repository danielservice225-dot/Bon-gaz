import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api';
import type { Delivery, Supply } from '../../lib/types';
import { dateFr } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';

export default function SupplierHistory() {
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);
  const [supplies, setSupplies] = useState<Supply[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      const [d, s] = await Promise.all([api<Delivery[]>('/deliveries'), api<Supply[]>('/supplies')]);
      setDeliveries((d || []).filter((x) => x.status === 'reception_confirmee'));
      setSupplies((s || []).filter((x) => ['recue', 'livree', 'refusee'].includes(x.status)));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!deliveries || !supplies) return <FullLoader label="Chargement de l'historique…" />;

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Historique des opérations</h1>
      <p className="mt-1 text-sm text-muted">Transports terminés et demandes traitées.</p>

      <div className="card mt-5 overflow-hidden">
        <p className="border-b border-line bg-mist/60 px-4 py-3 font-display font-bold"><CheckCircle2 size={16} className="mr-2 inline text-forest-600" /> Transports terminés ({deliveries.length})</p>
        {deliveries.length === 0 ? <div className="p-6"><EmptyState title="Aucun transport terminé" /></div> : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Réf.</th><th>Charge</th><th>Camion</th><th>Chauffeur</th><th>Terminé le</th><th>Réception</th><th>Statut</th></tr></thead>
              <tbody>
                {deliveries.map((d) => {
                  const last = (d.events || []).slice(-1)[0];
                  return (
                    <tr key={d.id}>
                      <td className="font-semibold">{d.ref}</td>
                      <td className="text-muted">{d.cargo || '—'}</td>
                      <td className="text-muted">{d.truck?.plate || '—'}</td>
                      <td className="text-muted">{d.driver?.full_name || '—'}</td>
                      <td className="text-muted">{dateFr(d.updated_at, true)}</td>
                      <td className="text-muted">{d.recipient_name || '—'}</td>
                      <td><StatusBadge status={d.status} kind="delivery" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card mt-5 overflow-hidden">
        <p className="border-b border-line bg-mist/60 px-4 py-3 font-display font-bold">Demandes traitées ({supplies.length})</p>
        {!supplies.length ? <div className="p-6"><EmptyState title="Aucune demande traitée" /></div> : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Réf.</th><th>Dépôt</th><th>Produit</th><th>Qté</th><th>Date</th><th>Statut</th></tr></thead>
              <tbody>
                {supplies.map((s) => (
                  <tr key={s.id}>
                    <td className="font-semibold">{s.ref}</td>
                    <td className="text-muted">{s.depot?.name || '—'}</td>
                    <td className="text-muted">{s.product?.brand} {s.product?.capacity_kg} kg</td>
                    <td className="font-semibold">{s.quantity}</td>
                    <td className="text-muted">{dateFr(s.updated_at)}</td>
                    <td><StatusBadge status={s.status} kind="supply" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {deliveries === null && <TableSkeleton rows={4} />}
    </div>
  );
}
