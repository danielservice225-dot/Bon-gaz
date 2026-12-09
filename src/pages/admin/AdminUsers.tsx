import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Profile } from '../../lib/types';
import { dateFr, cx } from '../../lib/utils';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';
import UserAvatar from '../../components/UserAvatar';

export default function AdminUsers() {
  const [users, setUsers] = useState<Profile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const { toast } = useToast();

  const load = async () => {
    try { setUsers(await api<Profile[]>('/admin?view=users')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const toggle = async (u: Profile) => {
    try {
      await api('/admin', { method: 'PATCH', body: { action: 'toggle_user', id: u.id } });
      toast(u.is_active ? 'Utilisateur désactivé' : 'Utilisateur réactivé', 'info');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const filtered = (users || []).filter((u) => {
    if (!q) return true;
    const s = q.toLowerCase();
    return [u.full_name, u.email, u.role, u.city].filter(Boolean).join(' ').toLowerCase().includes(s);
  });

  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Utilisateurs</h1>
          <p className="mt-1 text-sm text-muted">{(users || []).length} compte(s) inscrit(s).</p>
        </div>
        <input className="input max-w-xs" placeholder="Rechercher nom, email, rôle, ville…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="card mt-5 overflow-hidden">
        {!users ? <TableSkeleton rows={6} /> : filtered.length === 0 ? (
          <div className="p-6"><EmptyState title="Aucun utilisateur" /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Utilisateur</th><th>Rôle</th><th>Ville</th><th>Inscription</th><th>Statut</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="flex min-w-[220px] items-center gap-3">
                        <UserAvatar name={u.full_name} role={u.role} size="md" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{u.full_name}</p>
                          <p className="truncate text-xs text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ''}</p>
                        </div>
                      </div>
                    </td>
                    <td><span className="badge badge-green capitalize">{u.role}</span></td>
                    <td className="text-muted">{u.city || '—'}</td>
                    <td className="text-muted">{dateFr(u.created_at)}</td>
                    <td>
                      <span className={cx('badge', u.is_active !== false ? 'badge-green' : 'badge-red')}>
                        {u.is_active !== false ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end">
                        <button onClick={() => toggle(u)} className={cx('btn btn-sm', u.is_active !== false ? 'btn-danger' : 'btn-ghost')}>
                          {u.is_active !== false ? 'Désactiver' : 'Réactiver'}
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
