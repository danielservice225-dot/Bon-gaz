import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserRound, KeyRound, ShoppingBag, MessageSquareWarning, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { Complaint, Order } from '../lib/types';
import { formatXOF, dateFr, validPhoneCI } from '../lib/utils';
import { TextInput, TextArea } from '../components/Field';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import { TableSkeleton, EmptyState, ErrorBox } from '../components/Feedback';
import { useToast } from '../contexts/ToastContext';
import supabase from '../lib/supabase';
import RoleAvatar, { roleLabel } from '../components/RoleAvatar';

export default function Profile() {
  const { profile, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [complaints, setComplaints] = useState<Complaint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ full_name: profile?.full_name || '', phone: profile?.phone || '', city: profile?.city || '' });
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [modalOrder, setModalOrder] = useState<Order | null>(null);
  const [cSubject, setCSubject] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [cError, setCError] = useState<string | null>(null);

  const load = async () => {
    try {
      const [o, c] = await Promise.all([api<Order[]>('/orders'), api<Complaint[]>('/complaints')]);
      setOrders(o);
      setComplaints(c);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setForm({ full_name: profile?.full_name || '', phone: profile?.phone || '', city: profile?.city || '' });
  }, [profile?.full_name, profile?.phone, profile?.city]);

  const saveInfo = async () => {
    if (form.full_name.trim().length < 3) { toast('Nom trop court', 'error'); return; }
    if (!validPhoneCI(form.phone)) { toast('Numéro de téléphone invalide', 'error'); return; }
    setSaving(true);
    try {
      await api('/profile', { method: 'PUT', body: form });
      await refreshProfile();
      toast('Informations mises à jour', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const savePw = async () => {
    if (pw.length < 8) { toast('8 caractères minimum', 'error'); return; }
    setPwSaving(true);
    try {
      const { error: e } = await supabase.auth.updateUser({ password: pw });
      if (e) throw e;
      setPw('');
      toast('Mot de passe modifié', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setPwSaving(false);
    }
  };

  const submitComplaint = async () => {
    if (!cSubject.trim() || cMessage.trim().length < 10) { setCError('Objet requis et message de 10 caractères minimum.'); return; }
    try {
      await api('/complaints', { method: 'POST', body: { order_id: modalOrder?.id || null, subject: cSubject, message: cMessage } });
      setModalOrder(null);
      setCSubject(''); setCMessage(''); setCError(null);
      toast('Réclamation envoyée', 'success');
      load();
    } catch (e) {
      setCError((e as Error).message);
    }
  };

  const logout = async () => {
    await signOut();
    navigate('/');
  };

  const role = profile?.role || 'client';

  return (
    <main className="page py-5 sm:py-7 lg:py-9">
      <header className="card grid min-w-0 gap-4 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <RoleAvatar role={profile?.role} name={profile?.full_name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Compte BON GAZ</p>
            <h1 className="break-words font-display text-xl font-extrabold sm:text-2xl">{profile?.full_name || 'Mon profil'}</h1>
            <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted"><span className="break-all">{profile?.email}</span><span className="badge badge-green">{roleLabel(profile?.role)}</span></p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:flex md:flex-wrap md:justify-end">
          {role !== 'client' && (
            <Link to={role === 'depot' ? '/depot' : role === 'fournisseur' ? '/fournisseur' : role === 'chauffeur' ? '/chauffeur' : '/admin'} className="btn btn-primary btn-sm w-full md:w-auto">
              <LayoutDashboard size={15} /> Mon espace {role}
            </Link>
          )}
          <button onClick={logout} className="btn btn-ghost btn-sm w-full md:w-auto">Déconnexion</button>
        </div>
      </header>

      {error && <div className="mt-5"><ErrorBox message={error} onRetry={load} /></div>}

      <div className="mt-5 grid min-w-0 grid-cols-1 items-start gap-4 sm:mt-6 sm:gap-5 xl:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)] xl:gap-6">
        <section className="grid min-w-0 gap-4 sm:gap-5">
          <div className="card min-w-0 p-4 sm:p-5">
            <p className="mb-3 flex items-center gap-2 font-display font-bold"><UserRound size={17} className="text-forest-600" /> Mes informations</p>
            <div className="space-y-3">
              <TextInput label="Nom complet" value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} />
              <TextInput label="Téléphone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              <TextInput label="Ville" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
              <button onClick={saveInfo} disabled={saving} className="btn btn-primary btn-sm w-full">{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </div>
          <div className="card min-w-0 p-4 sm:p-5">
            <p className="mb-3 flex items-center gap-2 font-display font-bold"><KeyRound size={17} className="text-forest-600" /> Sécurité</p>
            <TextInput label="Nouveau mot de passe" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="8 caractères minimum" />
            <button onClick={savePw} disabled={pwSaving} className="btn btn-ghost btn-sm mt-3 w-full">{pwSaving ? 'Modification…' : 'Modifier le mot de passe'}</button>
          </div>
        </section>

        <section className="grid min-w-0 gap-4 sm:gap-5">
          <div className="card p-5">
            <p className="mb-3 flex items-center gap-2 font-display font-bold"><ShoppingBag size={17} className="text-forest-600" /> Historique des commandes</p>
            {!orders ? <TableSkeleton rows={4} /> : orders.length === 0 ? (
              <EmptyState title="Aucune commande" hint="Vos futures commandes apparaîtront ici." action={<Link to="/recherche" className="btn btn-primary btn-sm">Trouver mon gaz</Link>} />
            ) : (
              <div className="overflow-x-auto scroll-thin">
                <table className="table-bon">
                  <thead><tr><th>Référence</th><th>Date</th><th>Dépôt</th><th>Total</th><th>Statut</th><th></th></tr></thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="font-semibold">{o.ref}</td>
                        <td className="text-muted">{dateFr(o.created_at)}</td>
                        <td className="text-muted">{o.depot?.name || '—'}</td>
                        <td className="font-semibold">{formatXOF(o.total)}</td>
                        <td><StatusBadge status={o.status} kind="order" /></td>
                        <td>
                          <div className="flex justify-end gap-1.5">
                            <Link to={`/suivi/${o.ref}`} className="btn btn-ghost btn-sm">Suivre</Link>
                            {['en_attente', 'confirmee', 'prete', 'en_preparation'].includes(o.status) && (
                              <button onClick={() => setModalOrder(o)} className="btn btn-ghost btn-sm" title="Réclamation"><MessageSquareWarning size={14} /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card p-5">
            <p className="mb-3 font-display font-bold">Mes réclamations</p>
            {!complaints ? <TableSkeleton rows={2} /> : complaints.length === 0 ? (
              <p className="text-sm text-muted">Aucune réclamation enregistrée.</p>
            ) : (
              <ul className="space-y-2.5">
                {complaints.map((c) => (
                  <li key={c.id} className="rounded-xl border border-line px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold">{c.subject}</p>
                      <StatusBadge status={c.status} kind="complaint" />
                    </div>
                    <p className="mt-1 text-xs text-muted">{dateFr(c.created_at, true)}{c.response ? ` — Réponse : ${c.response}` : ''}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <Modal open={!!modalOrder} onClose={() => setModalOrder(null)} title={`Réclamation — ${modalOrder?.ref || ''}`}>
        <div className="space-y-4">
          <TextInput label="Objet" value={cSubject} onChange={(e) => setCSubject(e.target.value)} placeholder="Ex : bouteille endommagée" />
          <TextArea label="Description détaillée" value={cMessage} onChange={(e) => setCMessage(e.target.value)} placeholder="Décrivez le problème rencontré…" />
          {cError && <p className="err">{cError}</p>}
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setModalOrder(null)}>Annuler</button>
            <button className="btn btn-primary" onClick={submitComplaint}>Envoyer</button>
          </div>
        </div>
      </Modal>
    </main>
  );
}
