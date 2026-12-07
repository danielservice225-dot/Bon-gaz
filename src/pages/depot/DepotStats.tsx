import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { formatXOF } from '../../lib/utils';
import { LineChart, Donut, Bars, KpiCard } from '../../components/Charts';
import { FullLoader, ErrorBox } from '../../components/Feedback';
import { Wallet, ShoppingBag, Boxes, TrendingUp } from 'lucide-react';

interface Stats {
  ca_total: number; ca_day: number; orders_count: number; pending: number;
  revenue_by_day: { label: string; value: number }[];
  orders_by_status: Record<string, number>;
  top_products: { label: string; value: number }[];
  stock_alerts: { label: string; stock: number }[];
  supplies_by_status: Record<string, number>;
}

const STATUS_COLORS: Record<string, string> = {
  en_attente: '#E9720F', confirmee: '#34BC63', en_preparation: '#358A5C', prete: '#8ADFAC',
  en_livraison: '#0B5D3B', livree: '#1F8040', annulee: '#B42318', envoyee: '#8A8F8C', acceptee: '#34BC63',
  planifiee: '#E9720F', en_transport: '#0B5D3B', livree2: '#1F8040', recue: '#259E4E', refusee: '#B42318',
};

const STATUS_LABELS: Record<string, string> = {
  en_attente: 'En attente', confirmee: 'Confirmée', en_preparation: 'Préparation', prete: 'Prête',
  en_livraison: 'En livraison', livree: 'Livrée', annulee: 'Annulée',
};

export default function DepotStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      setStats(await api<Stats>('/stats?scope=depot'));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!stats) return <FullLoader label="Calcul des statistiques…" />;

  const donut = Object.entries(stats.orders_by_status).map(([k, v]) => ({ label: STATUS_LABELS[k] || k, value: v, color: STATUS_COLORS[k] || '#999' }));
  const supDonut = Object.entries(stats.supplies_by_status).map(([k, v]) => ({ label: k, value: v, color: STATUS_COLORS[k] || '#999' }));

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Statistiques du dépôt</h1>
      <p className="mt-1 text-sm text-muted">Analyse de l'activité : ventes, produits, approvisionnements.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="CA 14 jours" value={formatXOF(stats.ca_total)} icon={<Wallet size={17} />} />
        <KpiCard label="Commandes" value={stats.orders_count} icon={<ShoppingBag size={17} />} tone="dark" sub={`${stats.pending} en attente`} />
        <KpiCard label="Produits distincts vendus" value={stats.top_products.length} icon={<Boxes size={17} />} tone="orange" />
        <KpiCard label="Alertes stock" value={stats.stock_alerts.length} icon={<TrendingUp size={17} />} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <p className="font-display font-bold">Évolution du chiffre d'affaires (14 jours)</p>
          <div className="mt-4"><LineChart data={stats.revenue_by_day} money height={170} /></div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Répartition des commandes</p>
          <div className="mt-4 flex justify-center"><Donut data={donut} /></div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Top produits vendus (quantités)</p>
          <div className="mt-4"><Bars data={stats.top_products.length ? stats.top_products : [{ label: 'Aucune vente', value: 0 }]} height={150} /></div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Approvisionnements par statut</p>
          <div className="mt-4 flex justify-center">{supDonut.length ? <Donut data={supDonut} /> : <p className="py-8 text-sm text-muted">Aucun approvisionnement.</p>}</div>
        </div>
      </div>
    </div>
  );
}
