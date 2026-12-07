import { createContext, useContext, useEffect, useMemo, useState, ReactNode, useCallback } from 'react';

export interface CartItem {
  offer_id: number;
  depot_id: number;
  depot_name: string;
  product_id: number;
  name: string;
  price: number;
  qty: number;
  image: string | null;
  stock: number;
}

interface CartCtx {
  items: CartItem[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, 'qty'>, qty?: number) => void;
  setQty: (offerId: number, qty: number) => void;
  remove: (offerId: number) => void;
  clear: () => void;
  byDepot: () => Record<number, CartItem[]>;
}

const KEY = 'bongaz_cart';
const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]') as CartItem[]; } catch { return []; }
  });

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* ignore */ }
  }, [items]);

  const add = useCallback((item: Omit<CartItem, 'qty'>, qty = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.offer_id === item.offer_id);
      if (existing) {
        return prev.map((i) =>
          i.offer_id === item.offer_id ? { ...i, qty: Math.min(i.qty + qty, i.stock || 99), price: item.price, stock: item.stock } : i
        );
      }
      return [...prev, { ...item, qty: Math.max(1, Math.min(qty, item.stock || 99)) }];
    });
  }, []);

  const setQty = useCallback((offerId: number, qty: number) => {
    setItems((prev) =>
      prev.map((i) => (i.offer_id === offerId ? { ...i, qty: Math.max(1, Math.min(qty, i.stock || 99)) } : i))
    );
  }, []);

  const remove = useCallback((offerId: number) => {
    setItems((prev) => prev.filter((i) => i.offer_id !== offerId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartCtx>(() => ({
    items,
    count: items.reduce((s, i) => s + i.qty, 0),
    subtotal: items.reduce((s, i) => s + i.qty * i.price, 0),
    add,
    setQty,
    remove,
    clear,
    byDepot: () => {
      const groups: Record<number, CartItem[]> = {};
      items.forEach((i) => { (groups[i.depot_id] ||= []).push(i); });
      return groups;
    },
  }), [items, add, setQty, remove, clear]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCart hors CartProvider');
  return ctx;
}
