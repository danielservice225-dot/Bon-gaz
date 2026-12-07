import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Order } from '../../lib/types';
import { formatXOF, dateFr, PAYMENT_METHOD_LABEL } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';

interface AdminOrder extends Order {
  depots?: { name: string; city: string } | null;
  profiles?: { full_name: string; email: string } | null;
}

export default function AdminOrders() {
  const [orders, setOrders] = useState<AdminOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('tous');

  const load = async () => {
    try { setOrders(await api<AdminOrder[]>('/admin?view=orders')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const filtered = (orders || []).filter((o) => filter === 'tous' || o.status === filter);

  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Commandes nationales</h1>
          <p className="mt-1 text-sm text-muted">Toutes les commandes de la plateforme (lecture seule).</p>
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

      <div className="card mt-5 overflow-hidden">
        {!orders ? <TableSkeleton rows={8} /> : filtered.length === 0 ? (
          <div className="p-6"><EmptyState title="Aucune commande" /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Réf.</th><th>Date</th><th>Dépôt</th><th>Client</th><th>Livraison</th><th>Total</th><th>Paiement</th><th>Statut</th></tr></thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td className="font-semibold">{o.ref}</td>
                    <td className="text-muted">{dateFr(o.created_at, true)}</td>
                    <td className="text-muted">{o.depot?.name || '—'}</td>
                    <td className="text-muted">{o.profiles?.full_name || '—'}</td>
                    <td className="text-muted">{o.delivery_type === 'domicile' ? `${o.commune || o.city}` : 'Retrait'}</td>
                    <td className="font-semibold">{formatXOF(o.total)}</td>
                    <td>
                      <p className="text-xs text-muted">{PAYMENT_METHOD_LABEL[o.payment_method] || o.payment_method}</p>
                      <StatusBadge status={o.payment_status} kind="tx" />
                    </td>
                    <td><StatusBadge status={o.status} kind="order" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
