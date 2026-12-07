import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { LineChart, Donut, Bars, KpiCard } from '../../components/Charts';
import { FullLoader, ErrorBox } from '../../components/Feedback';
import { PackageCheck, Truck, Boxes, Clock } from 'lucide-react';

interface Stats {
  supplies_count: number;
  supplies_by_status: Record<string, number>;
  bottles_delivered: number;
  qty_by_day: { label: string; value: number }[];
  top_depots: { label: string; value: number }[];
  trucks_by_status: Record<string, number>;
  deliveries_done: number;
}

const LABELS: Record<string, string> = { envoyee: 'Envoyées', acceptee: 'Acceptées', refusee: 'Refusées', planifiee: 'Planifiées', en_transport: 'En transport', livree: 'Livrées', recue: 'Réceptionnées' };
const COLORS: Record<string, string> = { envoyee: '#8A8F8C', acceptee: '#34BC63', refusee: '#B42318', planifiee: '#E9720F', en_transport: '#0B5D3B', livree: '#1F8040', recue: '#259E4E', disponible: '#34BC63', en_mission: '#E9720F', maintenance: '#B42318' };
const TRUCK_LABELS: Record<string, string> = { disponible: 'Disponibles', en_mission: 'En mission', maintenance: 'Maintenance' };

export default function SupplierStats() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try { setStats(await api<Stats>('/stats?scope=fournisseur')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!stats) return <FullLoader label="Calcul des statistiques…" />;

  const supDonut = Object.entries(stats.supplies_by_status).map(([k, v]) => ({ label: LABELS[k] || k, value: v, color: COLORS[k] || '#999' }));
  const truckDonut = Object.entries(stats.trucks_by_status).map(([k, v]) => ({ label: TRUCK_LABELS[k] || k, value: v, color: COLORS[k] || '#999' }));

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Statistiques commerciales</h1>
      <p className="mt-1 text-sm text-muted">Volumes transportés, clients et flotte.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Bouteilles livrées" value={stats.bottles_delivered} icon={<PackageCheck size={17} />} />
        <KpiCard label="Demandes totales" value={stats.supplies_count} icon={<Clock size={17} />} tone="orange" />
        <KpiCard label="Livraisons terminées" value={stats.deliveries_done} icon={<Truck size={17} />} tone="dark" />
        <KpiCard label="Camions en flotte" value={Object.values(stats.trucks_by_status).reduce((a, b) => a + b, 0)} icon={<Boxes size={17} />} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <p className="font-display font-bold">Volume livré par jour (14 jours)</p>
          <div className="mt-4"><LineChart data={stats.qty_by_day} height={170} /></div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Approvisionnements par statut</p>
          <div className="mt-4 flex justify-center">{supDonut.length ? <Donut data={supDonut} /> : <p className="py-8 text-sm text-muted">Aucune donnée.</p>}</div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Top dépôts clients (bouteilles livrées)</p>
          <div className="mt-4">{stats.top_depots.length ? <Bars data={stats.top_depots} height={150} /> : <p className="py-8 text-sm text-muted">Aucune livraison enregistrée.</p>}</div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Disponibilité de la flotte</p>
          <div className="mt-4 flex justify-center">{truckDonut.length ? <Donut data={truckDonut} /> : <p className="py-8 text-sm text-muted">Aucun camion.</p>}</div>
        </div>
      </div>
    </div>
  );
}
