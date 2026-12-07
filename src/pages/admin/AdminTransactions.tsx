import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Transaction } from '../../lib/types';
import { formatXOF, dateFr, PAYMENT_METHOD_LABEL, TX_STATUS_META } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';

export default function AdminTransactions() {
  const [tx, setTx] = useState<Transaction[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try { setTx(await api<Transaction[]>('/admin?view=transactions')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;

  const paid = (tx || []).filter((t) => t.type === 'paiement' && t.status === 'paye').reduce((s, t) => s + t.amount, 0);
  const pending = (tx || []).filter((t) => t.status === 'en_attente').reduce((s, t) => s + t.amount, 0);
  const commissions = (tx || []).filter((t) => t.type === 'commission').reduce((s, t) => s + t.amount, 0);

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Transactions</h1>
      <p className="mt-1 text-sm text-muted">Paiements, commissions et abonnements. Les paiements mobile money réels restent à configurer : les entrées correspondantes sont marquées DEMO.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="card p-4"><p className="text-xs font-semibold uppercase text-muted">Encaissé (payé)</p><p className="mt-1 font-display text-xl font-extrabold text-forest-700">{formatXOF(paid)}</p></div>
        <div className="card p-4"><p className="text-xs font-semibold uppercase text-muted">En attente</p><p className="mt-1 font-display text-xl font-extrabold text-flame-600">{formatXOF(pending)}</p></div>
        <div className="card p-4"><p className="text-xs font-semibold uppercase text-muted">Commissions estimées</p><p className="mt-1 font-display text-xl font-extrabold">{formatXOF(commissions)}</p></div>
      </div>

      <div className="card mt-5 overflow-hidden">
        {!tx ? <TableSkeleton rows={8} /> : tx.length === 0 ? (
          <div className="p-6"><EmptyState title="Aucune transaction" /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Réf.</th><th>Type</th><th>Moyen</th><th>Montant</th><th>Statut</th><th>Date</th><th>DEMO</th></tr></thead>
              <tbody>
                {tx.map((t) => (
                  <tr key={t.id}>
                    <td className="font-semibold">{t.reference || `TX-${t.id}`}</td>
                    <td className="capitalize">{t.type}</td>
                    <td className="text-muted">{t.method ? PAYMENT_METHOD_LABEL[t.method] || t.method : '—'}</td>
                    <td className="font-semibold">{formatXOF(t.amount)}</td>
                    <td><StatusBadge status={t.status} kind="tx" /> {t.status === 'en_attente' && <span className="ml-1.5 text-[10px] text-muted">{TX_STATUS_META[t.status]?.label}</span>}</td>
                    <td className="text-muted">{dateFr(t.created_at, true)}</td>
                    <td>{t.is_demo && <span className="badge badge-gray">DEMO</span>}</td>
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
