import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Save, Boxes, Search, Camera, UploadCloud, X } from 'lucide-react';
import { api } from '../../lib/api';
import type { Depot, Offer, Product } from '../../lib/types';
import { formatXOF, timeAgo, photoFor, cx } from '../../lib/utils';
import Modal from '../../components/Modal';
import { SelectInput, TextInput, TextArea } from '../../components/Field';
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
  const [addMode, setAddMode] = useState<'existing' | 'new'>('existing');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ product_id: '', price: '', stock: '', delivery_available: true });
  const [newProduct, setNewProduct] = useState({ brand: '', capacity_kg: '', color: 'rouge', description: '', image_url: '' });
  const [photoUploading, setPhotoUploading] = useState(false);
  const importPhotoRef = useRef<HTMLInputElement>(null);
  const cameraPhotoRef = useRef<HTMLInputElement>(null);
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

  const uploadProductPhoto = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast('Format non autorisé. Utilisez JPG, PNG ou WEBP.', 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast('La photo ne doit pas dépasser 4 Mo.', 'error');
      return;
    }
    setPhotoUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(new Error('Lecture de la photo impossible.'));
        reader.readAsDataURL(file);
      });
      const result = await api<{ url: string }>('/upload', {
        method: 'POST',
        body: { fileName: file.name || 'photo-produit.jpg', fileBase64: base64, contentType: file.type },
      });
      setNewProduct((p) => ({ ...p, image_url: result.url }));
      toast('Photo du produit enregistrée', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setPhotoUploading(false);
    }
  };

  const addNewProduct = async () => {
    try {
      const capacity = Number(newProduct.capacity_kg);
      const price = Number(form.price);
      const stock = Number(form.stock);
      if (newProduct.brand.trim().length < 2) throw new Error('Indiquez la marque du produit.');
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) throw new Error('La capacité doit être comprise entre 1 et 100 kg.');
      if (!Number.isFinite(price) || price < 100 || price > 1000000) throw new Error('Prix invalide (100 à 1 000 000 FCFA).');
      if (!Number.isInteger(stock) || stock < 0 || stock > 10000) throw new Error('Stock invalide.');
      await api('/catalog', { method: 'POST', body: { ...newProduct, brand: newProduct.brand.trim(), capacity_kg: capacity, price, stock, delivery_available: form.delivery_available } });
      toast('Référence créée et ajoutée à votre dépôt', 'success');
      setAddOpen(false);
      setForm({ product_id: '', price: '', stock: '', delivery_available: true });
      setNewProduct({ brand: '', capacity_kg: '', color: 'rouge', description: '', image_url: '' });
      load();
    } catch (err) { toast((err as Error).message, 'error'); }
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
        <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <div className="relative w-full min-w-0 sm:w-64">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input w-full py-2 pl-9 text-sm" aria-label="Rechercher dans le catalogue" placeholder="Rechercher…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button onClick={() => { setAddMode(catalog.length ? 'existing' : 'new'); setAddOpen(true); }} className="btn btn-primary btn-sm w-full shrink-0 sm:w-auto"><Plus size={15} /> Ajouter un produit</button>
        </div>
      </div>

      {catalog.length === 0 && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-bold">Aucune référence de gaz n'est encore disponible.</p>
          <p className="mt-1">Vous pouvez maintenant créer directement une référence de bouteille absente du catalogue, puis fixer votre prix de vente et votre stock. La référence sera liée à votre dépôt et ne sera pas présentée comme un produit officiel d’un fournisseur.</p>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="mt-6"><EmptyState icon={<Boxes size={32} />} title={offers.length ? 'Aucun résultat' : 'Aucun gaz dans votre catalogue'} hint={catalog.length === 0 ? 'Attendez qu’un fournisseur ou BON GAZ publie une référence de bouteille. Aucun prix n’est inventé : chaque dépôt fixe son propre tarif.' : 'Choisissez une référence existante, puis indiquez votre prix et votre stock.'} action={catalog.length > 0 ? <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={15} /> Ajouter un produit</button> : undefined} /></div>
      ) : (
        <div className="card mt-5 min-w-0 overflow-hidden">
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

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Ajouter un produit à votre dépôt">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-mist p-1">
            <button type="button" onClick={() => setAddMode('existing')} className={cx('rounded-md px-3 py-2 text-sm font-semibold', addMode === 'existing' ? 'bg-white shadow-sm' : 'text-muted')}>Catalogue existant</button>
            <button type="button" onClick={() => setAddMode('new')} className={cx('rounded-md px-3 py-2 text-sm font-semibold', addMode === 'new' ? 'bg-white shadow-sm' : 'text-muted')}>Créer une référence</button>
          </div>
          {addMode === 'existing' ? (
            <>
              <p className="rounded-lg bg-forest-50 p-3 text-xs leading-relaxed text-forest-800">Choisissez une bouteille déjà publiée par BON GAZ ou un fournisseur vérifié. Vous définissez uniquement votre prix et votre stock.</p>
              <SelectInput label="Produit du catalogue" value={form.product_id} onChange={(e) => setForm((f) => ({ ...f, product_id: e.target.value }))}>
                <option value="">Choisir…</option>
                {availableProducts.map((p) => <option key={p.id} value={p.id}>{p.brand} — {p.capacity_kg} kg — {p.color}</option>)}
              </SelectInput>
              {availableProducts.length === 0 && <p className="text-xs text-muted">Aucune référence disponible. Utilisez « Créer une référence ».</p>}
            </>
          ) : (
            <>
              <p className="rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">Cette référence sera liée à votre dépôt, pas à un fournisseur. Elle sera visible publiquement selon le statut de vérification de votre dépôt.</p>
              <TextInput label="Marque / nom du produit" required value={newProduct.brand} onChange={(e) => setNewProduct((p) => ({ ...p, brand: e.target.value }))} placeholder="Ex. : PETROCI" />
              <div className="grid grid-cols-2 gap-3">
                <TextInput label="Capacité (kg)" required type="number" min="1" max="100" step="1" value={newProduct.capacity_kg} onChange={(e) => setNewProduct((p) => ({ ...p, capacity_kg: e.target.value }))} placeholder="Ex. : 12" />
                <SelectInput label="Couleur" value={newProduct.color} onChange={(e) => setNewProduct((p) => ({ ...p, color: e.target.value }))}>
                  {['rouge', 'bleu', 'vert', 'gris', 'orange', 'blanc', 'jaune', 'noir', 'autre'].map((color) => <option key={color} value={color}>{color}</option>)}
                </SelectInput>
              </div>
              <TextArea label="Description (facultatif)" value={newProduct.description} onChange={(e) => setNewProduct((p) => ({ ...p, description: e.target.value }))} placeholder="Détails utiles pour identifier la bouteille…" />
              <div>
                <span className="label">Photo du produit (facultatif)</span>
                <div className="rounded-xl border border-dashed border-forest-200 bg-forest-50/40 p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {newProduct.image_url ? (
                      <div className="relative">
                        <img src={newProduct.image_url} alt="Aperçu du produit" className="h-20 w-20 rounded-lg border border-forest-200 bg-white object-contain p-1" />
                        <button type="button" onClick={() => setNewProduct((p) => ({ ...p, image_url: '' }))} className="absolute -right-2 -top-2 rounded-full bg-white p-1 text-muted shadow" aria-label="Supprimer la photo">
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-white text-forest-700">
                        <Camera size={25} />
                      </div>
                    )}
                    <div className="flex flex-1 flex-wrap gap-2">
                      <button type="button" className="btn btn-primary btn-sm" disabled={photoUploading} onClick={() => importPhotoRef.current?.click()}>
                        <UploadCloud size={15} /> Importer
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" disabled={photoUploading} onClick={() => cameraPhotoRef.current?.click()}>
                        <Camera size={15} /> Appareil photo
                      </button>
                    </div>
                  </div>
                  <input ref={importPhotoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void uploadProductPhoto(e.target.files?.[0]); e.currentTarget.value = ''; }} />
                  <input ref={cameraPhotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void uploadProductPhoto(e.target.files?.[0]); e.currentTarget.value = ''; }} />
                  <p className="mt-2 text-center text-xs text-muted">{photoUploading ? 'Envoi de la photo…' : 'Choisissez une photo ou prenez-en une en temps réel · JPG, PNG ou WEBP · 4 Mo max.'}</p>
                </div>
              </div>
            </>
          )}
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
            <button className="btn btn-primary" onClick={addMode === "existing" ? addOffer : addNewProduct}>Ajouter</button>
          </div>
          <p className="text-xs text-muted">Prix affiché : {form.price ? formatXOF(Number(form.price)) : '—'} · stock : {form.stock || '—'} unités.</p>
        </div>
      </Modal>
    </div>
  );
}
