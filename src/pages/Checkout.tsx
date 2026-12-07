import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Crosshair, CheckCircle2, Info, ShoppingBag, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatXOF, PAYMENT_METHODS, useUserPosition } from '../lib/utils';
import { TextInput, SelectInput, TextArea } from '../components/Field';
import { EmptyState } from '../components/Feedback';
import type { Order } from '../lib/types';

export default function Checkout() {
  const { items, byDepot, subtotal, clear } = useCart();
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { pos, request, error: geoError } = useUserPosition();
  const [cities, setCities] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Order[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    delivery_type: 'domicile' as 'domicile' | 'retrait',
    city: profile?.city || 'Abidjan',
    commune: '',
    quartier: '',
    delivery_address: '',
    payment_method: 'orange_money',
    note: '',
  });

  useEffect(() => {
    api<{ cities: string[] }>('/depots?meta=1').then((r) => setCities(r.cities || [])).catch(() => {});
  }, []);

  const groups = byDepot();
  const fee = form.delivery_type === 'domicile' ? 1000 * Object.keys(groups).length : 0;
  const total = subtotal + fee;

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (form.delivery_type === 'domicile') {
      if (!form.city) errs.city = 'Ville requise pour la livraison.';
      if (!form.delivery_address || form.delivery_address.length < 8) errs.delivery_address = 'Adresse complète requise (au moins 8 caractères).';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      const res = await api<{ orders: Order[]; notice: string }>('/orders', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ depot_product_id: i.offer_id, quantity: i.qty })),
          delivery_type: form.delivery_type,
          city: form.delivery_type === 'retrait' ? undefined : form.city,
          commune: form.commune || undefined,
          quartier: form.quartier || undefined,
          delivery_address: form.delivery_type === 'retrait' ? undefined : form.delivery_address,
          dest_lat: form.delivery_type === 'domicile' ? pos?.lat : undefined,
          dest_lng: form.delivery_type === 'domicile' ? pos?.lng : undefined,
          payment_method: form.payment_method,
          note: form.note || undefined,
        },
      });
      clear();
      setDone(res.orders);
      setNotice(res.notice);
      refreshProfile();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const payNow = async (order: Order) => {
    try {
      const res = await api<{ notice: string }>('/payments', { method: 'POST', body: { order_id: order.id, method: order.payment_method } });
      toast(res.notice, 'info');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="card p-6 text-center">
          <span className="mx-auto mb-3 inline-flex rounded-full bg-leaf-100 p-3 text-forest-700"><CheckCircle2 size={36} /></span>
          <h1 className="font-display text-2xl font-extrabold">Commande(s) enregistrée(s) !</h1>
          <p className="mt-2 text-sm text-muted">Le(s) dépôt(s) va(vent) confirmer votre commande. Vous pouvez la suivre en direct avec votre référence.</p>
          {notice && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-flame-50 px-4 py-3 text-left text-sm text-flame-700">
              <Info size={16} className="mt-0.5 shrink-0" /> {notice}
            </p>
          )}
          <div className="mt-5 space-y-2">
            {done.map((o) => (
              <div key={o.id} className="flex items-center justify-between rounded-xl border border-line px-4 py-3">
                <div className="text-left">
                  <p className="font-display font-bold">{o.ref}</p>
                  <p className="text-xs text-muted">{o.depot_name} · {formatXOF(o.total)} · {o.payment_method === 'livraison' ? 'à la livraison' : o.payment_method}</p>
                </div>
                <div className="flex gap-2">
                  {o.payment_method !== 'livraison' && o.payment_status !== 'paye' && (
                    <button onClick={() => payNow(o)} className="btn btn-ghost btn-sm">Payer (démo)</button>
                  )}
                  <Link to={`/suivi/${o.ref}`} className="btn btn-primary btn-sm">Suivre</Link>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/profil" className="btn btn-ghost">Mes commandes</Link>
            <Link to="/recherche" className="btn btn-primary">Continuer mes achats</Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState icon={<ShoppingBag size={34} />} title="Aucun article à commander" action={<Link to="/recherche" className="btn btn-primary">Trouver mon gaz</Link>} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Valider ma commande</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {/* Livraison */}
          <div className="card p-5">
            <h2 className="font-display font-bold">Mode de récupération</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {[
                { id: 'domicile', title: 'Livraison à domicile', desc: 'Forfait 1 000 FCFA par dépôt (tarif de démonstration)' },
                { id: 'retrait', title: 'Retrait au dépôt', desc: 'Gratuit — récupérez votre commande sur place' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => set('delivery_type', opt.id)}
                  className={`rounded-xl border-2 p-4 text-left transition-colors ${form.delivery_type === opt.id ? 'border-forest-600 bg-leaf-50' : 'border-line hover:border-forest-300'}`}
                >
                  <p className="font-display text-sm font-bold">{opt.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{opt.desc}</p>
                </button>
              ))}
            </div>

            {form.delivery_type === 'domicile' && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <SelectInput label="Ville" required error={errors.city} value={form.city} onChange={(e) => set('city', e.target.value)}>
                  <option value="">Choisir…</option>
                  {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </SelectInput>
                <TextInput label="Commune" value={form.commune} onChange={(e) => set('commune', e.target.value)} placeholder="Ex : Cocody" />
                <TextInput label="Quartier" value={form.quartier} onChange={(e) => set('quartier', e.target.value)} placeholder="Ex : Angré 7e Tranche" />
                <TextInput label="Adresse complète" required error={errors.delivery_address} value={form.delivery_address} onChange={(e) => set('delivery_address', e.target.value)} placeholder="Villa, immeuble, repère…" />
                <div className="sm:col-span-2">
                  <button type="button" onClick={request} className="btn btn-ghost btn-sm">
                    <Crosshair size={15} /> Utiliser ma position GPS actuelle comme point de livraison
                  </button>
                  {pos && <p className="mt-1 text-xs text-forest-700">Position enregistrée ({pos.lat.toFixed(4)}, {pos.lng.toFixed(4)}) — utilisée pour le suivi cartographique.</p>}
                  {geoError && <p className="mt-1 text-xs text-flame-700">{geoError}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Paiement */}
          <div className="card p-5">
            <h2 className="font-display font-bold">Paiement</h2>
            <div className="mt-3 space-y-2">
              {PAYMENT_METHODS.map((m) => (
                <label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm ${form.payment_method === m.id ? 'border-forest-600 bg-leaf-50 font-semibold' : 'border-line'}`}>
                  <input type="radio" name="pay" className="accent-[#0B5D3B]" checked={form.payment_method === m.id} onChange={() => set('payment_method', m.id)} />
                  {m.label}
                </label>
              ))}
            </div>
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-flame-50 px-4 py-2.5 text-xs text-flame-700">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              Les intégrations Orange Money, MTN MoMo, Moov Money et Wave ne sont pas encore connectées : aucun montant réel n'est débité. La commande reste « paiement en attente » jusqu'à configuration des connecteurs.
            </p>
          </div>

          <TextArea label="Note pour le dépôt (facultatif)" value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="Repère, étage, horaire souhaité…" />
        </div>

        {/* Récapitulatif */}
        <div className="card h-fit p-5 lg:sticky lg:top-20">
          <h2 className="font-display font-bold">Récapitulatif</h2>
          {Object.entries(groups).map(([depotId, list]) => (
            <div key={depotId} className="mt-3 border-b border-line pb-3">
              <p className="text-sm font-bold">{list[0].depot_name}</p>
              {list.map((i) => (
                <p key={i.offer_id} className="mt-1 flex justify-between text-sm text-muted">
                  <span>{i.qty} × {i.name}</span>
                  <span className="font-semibold text-ink">{formatXOF(i.qty * i.price)}</span>
                </p>
              ))}
            </div>
          ))}
          <div className="mt-3 space-y-1.5 text-sm">
            <p className="flex justify-between"><span className="text-muted">Articles</span><span className="font-semibold">{formatXOF(subtotal)}</span></p>
            <p className="flex justify-between"><span className="text-muted">Frais de livraison</span><span className="font-semibold">{fee ? formatXOF(fee) : 'Gratuit'}</span></p>
            <p className="flex justify-between border-t border-line pt-2 text-base"><span className="font-bold">Total</span><span className="font-display font-extrabold text-forest-700">{formatXOF(total)}</span></p>
          </div>
          <button onClick={submit} disabled={submitting} className="btn btn-accent mt-5 w-full btn-lg">
            {submitting ? 'Enregistrement…' : `Confirmer la commande (${Object.keys(groups).length})`}
          </button>
          <p className="mt-2 text-center text-xs text-muted">Le dépôt confirmera puis préparera votre commande.</p>
        </div>
      </div>
    </div>
  );
}
