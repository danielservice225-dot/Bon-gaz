import { useEffect, useState } from 'react';
import { Plus, Trash2, Save, Boxes, Search } from 'lucide-react';
import { api } from '../../lib/api';
import type { Depot, Offer, Product } from '../../lib/types';
import { formatXOF, timeAgo, photoFor, cx } from '../../lib/utils';
import Modal from '../../components/Modal';
import { SelectInput, TextInput } from '../../components/Field';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

export default function DepotStock() {
  const [depot, setDepot] = useState<Depot | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<number, { price?: number; stock?: number }>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ product_id: '', price: '', stock: '', delivery_available: true });
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const prof = await api<{ depot: Depot | null }>('/profile');
      if (!prof.depot) throw new Error('Aucun dépôt associé à votre compte.');
      setDepot(prof.depot);
      const res = await api<{ depot: Depot; offers: Offer[] }>(`/depots?id=${prof.depot.id}`);
      setOffers(res.offers || []);
      setCatalog(await api<Product[]>('/catalog'));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const editVal = (id: number, key: 'price' | 'stock') => edits[id]?.[key] ?? offers.find((o) => o.id === id)?.[key];
  const setEdit = (id: number, key: 'price' | 'stock', value: string) => {
    const n = Number(value);
    setEdits((e) => ({ ...e, [id]: { ...e[id], [key]: Number.isFinite(n) ? n : undefined } }));
  };

  const save = async (offer: Offer) => {
    const edit = edits[offer.id];
    if (!edit || (edit.price === undefined && edit.stock === undefined)) { toast('Aucune modification à enregistrer', 'info'); return; }
    setSavingId(offer.id);
    try {
      await api('/offers', { method: 'PUT', body: { id: offer.id, price: edit.price, stock: edit.stock } });
      toast('Offre mise à jour', 'success');
      setEdits((e) => { const c = { ...e }; delete c[offer.id]; return c; });
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSavingId(null);
    }
  };

  const toggleDelivery = async (offer: Offer) => {
    try {
      await api('/offers', { method: 'PUT', body: { id: offer.id, delivery_available: !offer.delivery_available } });
      load();
    } catch (err) { toast((err as Error).message, 'error'); }
  };

  const remove = async (offer: Offer) => {
    if (!window.confirm(`Retirer ${offer.product?.brand} ${offer.product?.capacity_kg} kg de votre catalogue ?`)) return;
    try {
      await api('/offers', { method: 'DELETE', body: { id: offer.id } });
      toast('Offre retirée', 'success');
      load();
    } catch (err) { toast((err as Error).message, 'error'); }
  };

  const addOffer = async () => {
    try {
      if (!form.product_id) throw new Error('Sélectionnez un produit.');
      await api('/offers', {
        method: 'POST',
        body: { product_id: Number(form.product_id), price: Number(form.price), stock: Number(form.stock), delivery_available: form.delivery_available },
      });
      toast('Produit ajouté au catalogue', 'success');
      setAddOpen(false);
      setForm({ product_id: '', price: '', stock: '', delivery_available: true });
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  if (loading) return <FullLoader label="Chargement du catalogue…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  const filtered = offers.filter((o) => {
    if (!q) return true;
    const s = q.toLowerCase();
    return `${o.product?.brand} ${o.product?.capacity_kg} ${o.product?.color}`.toLowerCase().includes(s);
  });
  const availableProducts = catalog.filter((p) => !offers.some((o) => o.product_id === p.id));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Catalogue & stocks</h1>
          <p className="mt-1 text-sm text-muted">{depot?.name} — {offers.length} référence(s). Vous gérez ici vos prix de vente, votre stock et la livraison.</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input w-52 py-2 pl-9 text-sm" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button onClick={() => setAddOpen(true)} disabled={catalog.length === 0} title={catalog.length === 0 ? 'Aucune référence validée dans le catalogue' : undefined} className="btn btn-primary btn-sm disabled:cursor-not-allowed disabled:opacity-50"><Plus size={15} /> Ajouter un produit</button>
        </div>
      </div>

      {catalog.length === 0 && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-bold">Aucune référence de gaz n'est encore disponible.</p>
          <p className="mt-1">Les fournisseurs ajoutent les marques, capacités et couleurs dans leur espace « Produits ». Après validation par BON GAZ, la référence apparaît ici. Vous pourrez alors fixer votre propre prix de vente, déclarer votre stock et activer la livraison.</p>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-6"><EmptyState icon={<Boxes size={32} />} title={offers.length ? 'Aucun résultat' : 'Aucun gaz dans votre catalogue'} hint={catalog.length === 0 ? 'Attendez qu’un fournisseur ou BON GAZ publie une référence de bouteille. Aucun prix n’est inventé : chaque dépôt fixe son propre tarif.' : 'Choisissez une référence existante, puis indiquez votre prix et votre stock.'} action={catalog.length > 0 ? <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={15} /> Ajouter un produit</button> : undefined} /></div>
      ) : (
        <div className="card mt-5 overflow-hidden">
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Produit</th><th>Prix (FCFA)</th><th>Stock</th><th>Livraison</th><th>Maj</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {filtered.map((o) => {
                  const modified = !!edits[o.id];
                  const low = o.stock <= 5;
                  return (
                    <tr key={o.id} className={cx(low && 'bg-flame-50/40')}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <img src={o.product?.image_url || photoFor(Number(o.product?.capacity_kg || 0), o.product?.color || '')} alt="" className="h-11 w-11 rounded-lg bg-forest-50 object-contain p-1" />
                          <div>
                            <p className="font-semibold">{o.product?.brand}</p>
                            <p className="text-xs text-muted">{o.product?.capacity_kg} kg · {o.product?.color} {o.product?.is_demo && <span className="badge badge-gray ml-1">DEMO</span>}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <input type="number" min={100} className="input w-28 py-1.5 text-sm" value={editVal(o.id, 'price') ?? ''} onChange={(e) => setEdit(o.id, 'price', e.target.value)} />
                      </td>
                      <td>
                        <input type="number" min={0} className={cx('input w-24 py-1.5 text-sm', low && 'border-flame-400')} value={editVal(o.id, 'stock') ?? ''} onChange={(e) => setEdit(o.id, 'stock', e.target.value)} />
                        {low && <p className="mt-1 text-[10px] font-bold text-flame-700">{o.stock === 0 ? 'RUPTURE' : 'STOCK FAIBLE'}</p>}
                      </td>
                      <td>
                        <button onClick={() => toggleDelivery(o)} className={cx('badge', o.delivery_available ? 'badge-green' : 'badge-gray')}>
                          {o.delivery_available ? 'Activée' : 'Désactivée'}
                        </button>
                      </td>
                      <td className="text-xs text-muted">{timeAgo(o.updated_at)}</td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          <button onClick={() => save(o)} disabled={!modified || savingId === o.id} className={cx('btn btn-sm', modified ? 'btn-primary' : 'btn-ghost')}>
                            <Save size={14} /> {savingId === o.id ? '…' : 'Enregistrer'}
                          </button>
                          <button onClick={() => remove(o)} className="btn btn-danger btn-sm" aria-label="Retirer"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Ajouter un produit au catalogue">
        <div className="space-y-4">
          <p className="rounded-lg bg-forest-50 p-3 text-xs leading-relaxed text-forest-800">Cette étape ne crée pas une nouvelle marque : elle ajoute à votre dépôt une référence déjà enregistrée par un fournisseur ou BON GAZ. Vous définissez ensuite votre prix de vente et votre stock local.</p>
          <SelectInput label="Produit du catalogue national" value={form.product_id} onChange={(e) => setForm((f) => ({ ...f, product_id: e.target.value }))}>
            <option value="">Choisir…</option>
            {availableProducts.map((p) => <option key={p.id} value={p.id}>{p.brand} — {p.capacity_kg} kg — {p.color}</option>)}
          </SelectInput>
          {availableProducts.length === 0 && <p className="text-xs text-muted">Tous les produits du catalogue sont déjà référencés.</p>}
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Prix de vente (FCFA)" type="number" value={form.price} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} placeholder="Ex : 7800" />
            <TextInput label="Stock disponible" type="number" value={form.stock} onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))} placeholder="Ex : 25" />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4 accent-[#0B5D3B]" checked={form.delivery_available} onChange={(e) => setForm((f) => ({ ...f, delivery_available: e.target.checked }))} />
            Proposer la livraison à domicile pour ce produit
          </label>
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setAddOpen(false)}>Annuler</button>
            <button className="btn btn-primary" onClick={addOffer}>Ajouter</button>
          </div>
          <p className="text-xs text-muted">Prix affiché : {form.price ? formatXOF(Number(form.price)) : '—'} · stock : {form.stock || '—'} unités.</p>
        </div>
      </Modal>
    </div>
  );
}
