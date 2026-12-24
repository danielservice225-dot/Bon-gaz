import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Minus, Plus, ShoppingCart, MapPin, ArrowRight } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { formatXOF } from '../lib/utils';
import { EmptyState } from '../components/Feedback';

export default function Cart() {
  const { items, setQty, remove, byDepot, subtotal, count } = useCart();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const groups = byDepot();

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          icon={<ShoppingCart size={34} />}
          title="Votre panier est vide"
          hint="Recherchez du gaz près de chez vous et ajoutez des bouteilles à votre panier."
          action={<Link to="/recherche" className="btn btn-primary">Trouver mon gaz</Link>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Mon panier <span className="text-muted">({count})</span></h1>
      <p className="mt-1 text-sm text-muted">Les bouteilles sont groupées par dépôt : une commande distincte est créée pour chaque dépôt.</p>

      <div className="mt-6 space-y-5">
        {Object.entries(groups).map(([depotId, list]) => {
          const depotSubtotal = list.reduce((s, i) => s + i.qty * i.price, 0);
          return (
            <div key={depotId} className="min-w-0 overflow-hidden rounded-[1.5rem] border border-white/80 bg-white/75 shadow-[0_8px_30px_rgba(7,58,37,0.07)] backdrop-blur-xl">
              <div className="flex min-w-0 items-center gap-2.5 border-b border-forest-100/80 bg-gradient-to-r from-forest-50/90 to-white/70 px-4 py-3.5 sm:px-5">
                <MapPin size={16} className="text-forest-600" />
                <p className="flex-1 truncate font-display text-sm font-bold">{list[0].depot_name}</p>
                <Link to={`/depot/${depotId}`} className="text-xs font-semibold text-forest-700 hover:underline">Voir le dépôt</Link>
              </div>
              <ul>
                {list.map((i) => (
                  <li key={i.offer_id} className="flex min-w-0 items-start gap-3 border-b border-forest-100/70 px-3 py-4 transition-colors hover:bg-white/60 last:border-b-0 sm:items-center sm:gap-4 sm:px-5">
                    {i.image ? <img src={i.image} alt="" className="h-16 w-16 shrink-0 rounded-lg bg-forest-50 object-contain p-1" /> : <span className="h-16 w-16 shrink-0 rounded-lg bg-forest-50" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold leading-snug">{i.name}</p>
                          <p className="mt-0.5 text-xs text-muted">{formatXOF(i.price)} l'unité · {i.stock} en stock</p>
                        </div>
                        <button onClick={() => remove(i.offer_id)} className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger" aria-label={`Retirer ${i.name}`}><Trash2 size={17} /></button>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <div className="flex items-center rounded-xl border border-line">
                          <button onClick={() => setQty(i.offer_id, i.qty - 1)} className="flex h-10 w-10 items-center justify-center text-muted hover:text-forest-700" aria-label="Réduire la quantité"><Minus size={15} /></button>
                          <span className="w-8 text-center text-sm font-bold" aria-live="polite">{i.qty}</span>
                          <button onClick={() => setQty(i.offer_id, i.qty + 1)} disabled={i.qty >= i.stock} className="flex h-10 w-10 items-center justify-center text-muted hover:text-forest-700 disabled:opacity-40" aria-label="Augmenter la quantité"><Plus size={15} /></button>
                        </div>
                        <p className="font-display text-base font-bold">{formatXOF(i.qty * i.price)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-line bg-mist/60 px-4 py-3">
                <div className="min-w-0"><p className="text-sm font-medium">Sous-total du dépôt</p><p className="text-xs text-muted">Frais de livraison ajoutés à la commande</p></div>
                <p className="font-display font-bold">{formatXOF(depotSubtotal)}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-4 rounded-[1.5rem] border border-white/80 bg-white/80 p-5 shadow-[0_12px_36px_rgba(7,58,37,0.09)] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted">Total articles</p>
          <p className="font-display text-2xl font-extrabold text-forest-700">{formatXOF(subtotal)}</p>
        </div>
        <button
          onClick={() => navigate(profile ? '/commande' : '/connexion?next=/commande')}
          className="btn btn-accent btn-lg w-full transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 active:scale-[.98] sm:w-auto"
        >
          Valider ma commande <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
