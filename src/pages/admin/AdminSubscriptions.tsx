import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Plan, Subscription } from '../../lib/types';
import { formatXOF, dateFr } from '../../lib/utils';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';

export default function AdminSubscriptions() {
  const [data, setData] = useState<{ subs: Subscription[]; plans: Plan[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try { setData(await api<{ subs: Subscription[]; plans: Plan[] }>('/admin?view=subscriptions')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!data) return <FullLoader label="Chargement des abonnements…" />;

  const mrr = data.subs.filter((s) => s.status === 'actif').reduce((sum, s) => sum + s.amount, 0);

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Abonnements</h1>
      <p className="mt-1 text-sm text-muted">Formules commerciales et souscriptions actives. MRR actuel : <strong>{formatXOF(mrr)}</strong> (démonstration).</p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {data.plans.map((p) => (
          <div key={p.id} className="card p-4">
            <p className="font-display font-bold">{p.name}</p>
            <p className="mt-1 font-display text-xl font-extrabold text-forest-700">{p.price === 0 ? 'Gratuit' : formatXOF(p.price)}{p.price ? <span className="text-xs font-normal text-muted"> /mois</span> : null}</p>
            <ul className="mt-2 space-y-1 text-xs text-muted">{(p.features || []).map((f, i) => <li key={i}>· {f}</li>)}</ul>
          </div>
        ))}
      </div>

      <div className="card mt-6 overflow-hidden">
        <p className="border-b border-line bg-mist/60 px-4 py-3 font-display font-bold">Souscriptions ({data.subs.length})</p>
        {data.subs.length === 0 ? <div className="p-6"><EmptyState title="Aucune souscription" /></div> : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Compte</th><th>Formule</th><th>Montant</th><th>Début</th><th>Fin</th><th>Statut</th></tr></thead>
              <tbody>
                {data.subs.map((s) => (
                  <tr key={s.id}>
                    <td className="text-muted">{s.owner_email || s.owner_id.slice(0, 8) + '…'}</td>
                    <td className="font-semibold">{s.plan}</td>
                    <td className="font-semibold">{formatXOF(s.amount)}</td>
                    <td className="text-muted">{dateFr(s.started_at)}</td>
                    <td className="text-muted">{dateFr(s.ends_at)}</td>
                    <td><span className="badge badge-green">{s.status}</span></td>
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
