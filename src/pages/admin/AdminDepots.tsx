import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, MapPin } from 'lucide-react';
import { api } from '../../lib/api';
import type { Depot } from '../../lib/types';
import Stars from '../../components/Stars';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

type AdminDepot = Depot & { offers_count?: number };

export default function AdminDepots() {
  const [depots, setDepots] = useState<AdminDepot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const load = async () => {
    try { setDepots(await api<AdminDepot[]>('/admin?view=depots')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const verify = async (d: AdminDepot, value: boolean) => {
    try {
      await api('/admin', { method: 'PATCH', body: { action: 'verify_depot', id: d.id, value } });
      toast(value ? `${d.name} vérifié` : 'Vérification retirée', 'success');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Dépôts</h1>
      <p className="mt-1 text-sm text-muted">Vérification des dépôts partenaires et suivi du référencement.</p>

      <div className="card mt-5 overflow-hidden">
        {!depots ? <TableSkeleton rows={6} /> : depots.length === 0 ? (
          <div className="p-6"><EmptyState title="Aucun dépôt" /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Dépôt</th><th>Localisation</th><th>Responsable</th><th>Offres</th><th>Note</th><th>Statut</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {depots.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link to={`/depot/${d.id}`} className="font-semibold text-forest-700 hover:underline">{d.name}</Link>
                      {d.is_demo && <span className="badge badge-gray ml-2">DEMO</span>}
                    </td>
                    <td className="text-muted"><span className="flex items-center gap-1"><MapPin size={12} /> {[d.commune, d.quartier, d.city].filter(Boolean).join(', ')}</span></td>
                    <td className="text-muted">{d.owner_email || '—'}</td>
                    <td className="font-semibold">{d.offers_count ?? '—'}</td>
                    <td><Stars value={d.rating ? Number(d.rating) : 0} count={d.rating_count} /></td>
                    <td>
                      <span className={d.is_verified ? 'badge badge-green' : 'badge badge-orange'}>
                        {d.is_verified ? <><BadgeCheck size={12} /> Vérifié</> : 'À vérifier'}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end">
                        <button onClick={() => verify(d, !d.is_verified)} className={d.is_verified ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm'}>
                          {d.is_verified ? 'Retirer la vérification' : 'Vérifier'}
                        </button>
                      </div>
                    </td>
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
