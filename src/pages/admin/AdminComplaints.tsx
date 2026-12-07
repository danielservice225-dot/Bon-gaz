import { useEffect, useState } from 'react';
import { MessageSquareWarning, Send } from 'lucide-react';
import { api } from '../../lib/api';
import type { Complaint } from '../../lib/types';
import { dateFr } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { TextArea } from '../../components/Field';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

export default function AdminComplaints() {
  const [items, setItems] = useState<Complaint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<Complaint | null>(null);
  const [response, setResponse] = useState('');
  const [status, setStatus] = useState('en_cours');
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    try { setItems(await api<Complaint[]>('/admin?view=complaints')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (!target) return;
    if (response.trim().length < 5) { toast('Réponse requise (5 caractères minimum)', 'error'); return; }
    setBusy(true);
    try {
      await api('/complaints', { method: 'PATCH', body: { id: target.id, status, response } });
      toast('Réponse envoyée au client', 'success');
      setTarget(null);
      setResponse('');
      load();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };

  const quickStatus = async (c: Complaint, s: string) => {
    try {
      await api('/complaints', { method: 'PATCH', body: { id: c.id, status: s } });
      toast('Statut mis à jour', 'success');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (error) return <ErrorBox message={error} onRetry={load} />;

  const open = (items || []).filter((c) => c.status !== 'resolue').length;

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Réclamations</h1>
      <p className="mt-1 text-sm text-muted">{open} réclamation(s) à traiter sur {(items || []).length}.</p>

      <div className="card mt-5 overflow-hidden">
        {!items ? <TableSkeleton rows={4} /> : items.length === 0 ? (
          <div className="p-6"><EmptyState icon={<MessageSquareWarning size={32} />} title="Aucune réclamation" /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Objet</th><th>Message</th><th>Date</th><th>Statut</th><th>Réponse</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {items.map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.subject}</td>
                    <td className="max-w-[260px] truncate text-muted">{c.message}</td>
                    <td className="text-muted">{dateFr(c.created_at, true)}</td>
                    <td>
                      <select className="input max-w-[130px] py-1.5 text-sm" value={c.status} onChange={(e) => quickStatus(c, e.target.value)}>
                        <option value="ouverte">Ouverte</option>
                        <option value="en_cours">En cours</option>
                        <option value="resolue">Résolue</option>
                      </select>
                    </td>
                    <td className="max-w-[220px] truncate text-muted">{c.response || '—'}</td>
                    <td>
                      <div className="flex justify-end">
                        <button onClick={() => { setTarget(c); setResponse(c.response || ''); setStatus(c.status === 'ouverte' ? 'en_cours' : c.status); }} className="btn btn-primary btn-sm">
                          <Send size={14} /> Répondre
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

      <Modal open={!!target} onClose={() => setTarget(null)} title={`Répondre — ${target?.subject || ''}`}>
        <div className="space-y-4">
          <div className="rounded-xl bg-mist p-3.5 text-sm text-muted">{target?.message}</div>
          <TextArea label="Réponse au client" required value={response} onChange={(e) => setResponse(e.target.value)} placeholder="Action décidée, échange prévu, compensation…" />
          <div>
            <span className="label">Nouveau statut</span>
            <div className="flex gap-2">
              {[['ouverte', 'Ouverte'], ['en_cours', 'En cours'], ['resolue', 'Résolue']].map(([v, l]) => (
                <button key={v} onClick={() => setStatus(v)} className={`btn btn-sm ${status === v ? 'btn-primary' : 'btn-ghost'}`}>{l}</button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setTarget(null)}>Annuler</button>
            <button className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? 'Envoi…' : 'Envoyer la réponse'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
