import { useEffect, useState, useCallback } from 'react';
import { NavLink, Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import {
  Menu, X, LogOut, Bell, ChevronDown, UserRound, ShieldCheck, Home,
  LayoutDashboard, ClipboardList, Boxes, Truck, BarChart3, Building2, Users,
  Store, Package, RefreshCw, CreditCard, Receipt, MessageSquareWarning, CalendarDays, History, Settings,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../lib/api';
import type { Notif } from '../lib/types';
import { cx, timeAgo } from '../lib/utils';
import RoleAvatar, { roleLabel } from './RoleAvatar';
import { useToast } from '../contexts/ToastContext';
import { BrandLogo } from './SeasonalBrand';

const NAV_CONFIG: Record<string, { base: string; label: string; items: { to: string; label: string; icon: LucideIcon }[] }> = {
  depot: {
    base: '/depot', label: 'Espace Dépôt',
    items: [
      { to: '/depot', label: 'Tableau de bord', icon: LayoutDashboard },
      { to: '/depot/commandes', label: 'Commandes', icon: ClipboardList },
      { to: '/depot/recharges', label: 'Demandes de recharge', icon: RefreshCw },
      { to: '/depot/stocks', label: 'Catalogue & stocks', icon: Boxes },
      { to: '/depot/approvisionnements', label: 'Approvisionnements', icon: Truck },
      { to: '/depot/statistiques', label: 'Statistiques', icon: BarChart3 },
      { to: '/depot/infos', label: 'Mon dépôt', icon: Settings },
    ],
  },
  fournisseur: {
    base: '/fournisseur', label: 'Espace Fournisseur',
    items: [
      { to: '/fournisseur', label: 'Tableau de bord', icon: LayoutDashboard },
      { to: '/fournisseur/commandes', label: 'Commandes des dépôts', icon: ClipboardList },
      { to: '/fournisseur/produits', label: 'Produits', icon: Package },
      { to: '/fournisseur/flotte', label: 'Flotte & chauffeurs', icon: Truck },
      { to: '/fournisseur/planification', label: 'Planification', icon: CalendarDays },
      { to: '/fournisseur/historique', label: 'Historique', icon: History },
      { to: '/fournisseur/statistiques', label: 'Statistiques', icon: BarChart3 },
      { to: '/fournisseur/infos', label: 'Mon entreprise', icon: Settings },
    ],
  },
  admin: {
    base: '/admin', label: 'Administration nationale',
    items: [
      { to: '/admin', label: 'Tableau de bord national', icon: LayoutDashboard },
      { to: '/admin/utilisateurs', label: 'Utilisateurs', icon: Users },
      { to: '/admin/livreurs', label: 'Vérification des livreurs', icon: ShieldCheck },
      { to: '/admin/recharges', label: 'Contrôle des recharges', icon: RefreshCw },
      { to: '/admin/depots', label: 'Dépôts', icon: Store },
      { to: '/admin/fournisseurs', label: 'Fournisseurs', icon: Building2 },
      { to: '/admin/produits', label: 'Catalogue des gaz', icon: Package },
      { to: '/admin/commandes', label: 'Commandes', icon: ClipboardList },
      { to: '/admin/logistique', label: 'Logistique & camions', icon: Truck },
      { to: '/admin/transactions', label: 'Transactions', icon: Receipt },
      { to: '/admin/abonnements', label: 'Abonnements', icon: CreditCard },
      { to: '/admin/reclamations', label: 'Réclamations', icon: MessageSquareWarning },
    ],
  },
};

function NotificationBell() {
  const [items, setItems] = useState<Notif[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    try {
      const res = await api<{ items: Notif[]; unread: number }>('/notifications');
      setItems(res.items || []);
      setError(null);
    } catch (e) {
      setError((e as Error).message || 'Impossible de charger les notifications.');
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void load(); }, 0);
    const interval = window.setInterval(() => { void load(); }, 30000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [load]);

  const unread = items.filter((n) => !n.is_read).length;
  const markAll = async () => {
    try {
      await api('/notifications', { method: 'PATCH', body: { all: true } });
      await load();
    } catch (e) {
      toast((e as Error).message || 'Impossible de mettre à jour les notifications.', 'error');
    }
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="relative flex h-11 w-11 items-center justify-center rounded-xl hover:bg-mist" aria-label={unread > 0 ? `Notifications (${unread} non lues)` : 'Notifications'} aria-expanded={open}>
        <Bell size={19} />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-flame-500 px-1 text-[11px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="fade-up absolute right-[-3.5rem] z-20 mt-2 w-80 max-w-[calc(100vw-1.5rem)] sm:right-0 rounded-xl border border-line bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <p className="text-sm font-bold">Notifications</p>
              {unread > 0 && <button onClick={markAll} className="text-xs font-semibold text-forest-600 hover:underline">Tout marquer lu</button>}
            </div>
            <div className="max-h-80 overflow-y-auto scroll-thin">
              {error && <p role="alert" className="mx-3 mt-3 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>}
              {items.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">Aucune notification.</p>}
              {items.map((n) => (
                <Link
                  key={n.id}
                  to={n.link || '#'}
                  onClick={() => {
                    setOpen(false);
                    if (!n.is_read) {
                      api('/notifications', { method: 'PATCH', body: { id: n.id } })
                        .then(load)
                        .catch((e) => toast((e as Error).message || 'Impossible de marquer la notification comme lue.', 'error'));
                    }
                  }}
                  className={cx('block border-b border-line/60 px-4 py-3 hover:bg-mist', !n.is_read && 'bg-leaf-50/60')}
                >
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{timeAgo(n.created_at)}</p>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function DashboardShell() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const role = profile?.role || 'depot';

  useEffect(() => {
    if (!profileMenu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setProfileMenu(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [profileMenu]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [drawer]);
  const nav = NAV_CONFIG[role] || NAV_CONFIG.depot;
  const currentPage = nav.items.find((item) => item.to === pathname) || nav.items[0];

  const logout = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const links = (
    <nav className="space-y-1">
      {nav.items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.to === nav.base}
          className={({ isActive }) =>
            cx(
              'group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all',
              isActive
                ? 'bg-white text-forest-950 shadow-[0_6px_18px_rgba(0,0,0,.16)]'
                : 'text-leaf-100/75 hover:bg-white/[0.08] hover:text-white'
            )
          }
          onClick={() => setDrawer(false)}
        >
          <it.icon size={17} aria-hidden="true" className="shrink-0 opacity-80" />
          <span className="min-w-0 flex-1 truncate">{it.label}</span>
          {it.to === nav.base && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-mist">
      {/* Sidebar desktop */}
      <aside className={role === 'admin' ? 'fixed left-0 top-0 z-30 hidden h-dvh w-[260px] flex-col justify-between overflow-y-auto bg-gradient-to-b from-forest-950 via-forest-950 to-[#073a25] p-4 scroll-thin lg:flex' : 'fixed left-0 top-0 hidden h-dvh w-64 flex-col justify-between overflow-y-auto bg-gradient-to-b from-forest-950 via-forest-950 to-[#073a25] p-4 scroll-thin lg:flex'}>
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-7 flex shrink-0 flex-col items-start gap-2.5 px-2 pt-2">
            <BrandLogo to="/" imageClassName="h-14 w-full max-w-[190px] object-contain object-left" />
            <span className="inline-flex items-center gap-2 rounded-full border border-leaf-200/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-leaf-200">
              <span className="h-1.5 w-1.5 rounded-full bg-leaf-400" />{nav.label}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 scroll-thin">{links}</div>
        </div>
        <div className="mt-4 shrink-0 space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
            <RoleAvatar role={profile?.role} name={profile?.full_name} size="sm" className="ring-offset-[#102b50]" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-white">{profile?.full_name}</span>
              <span className="block truncate text-xs text-leaf-300">{profile?.email}</span>
            </span>
          </div>
          <Link to="/" className="block rounded-xl px-3.5 py-2 text-sm font-medium text-leaf-200/80 hover:bg-white/10">← Retour au site</Link>
          <button onClick={logout} className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-flame-300 hover:bg-white/10">
            <LogOut size={16} /> Déconnexion
          </button>
        </div>
      </aside>

      {/* Contenu */}
      <div className={role === 'admin' ? 'flex min-h-dvh w-full min-w-0 flex-col lg:pl-[260px]' : 'flex min-h-dvh w-full min-w-0 flex-col lg:pl-64'}>
        <header className="sticky top-0 z-40 flex min-h-[4.5rem] items-center gap-3 border-b border-line/80 bg-white/95 px-4 py-2 backdrop-blur-xl sm:px-6 xl:px-8">
          <button className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-mist lg:hidden" onClick={() => setDrawer(true)} aria-label="Ouvrir le menu de l'espace">
            <Menu size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{nav.label}</p>
            <p className="truncate font-display text-sm font-bold text-forest-950 sm:text-base">{currentPage?.label}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenu((open) => !open)}
                aria-label="Ouvrir le menu du compte"
                aria-haspopup="menu"
                aria-expanded={profileMenu}
                className="group flex min-h-11 items-center gap-2.5 rounded-full border border-[#e8e1d2] bg-white py-1 pl-1 pr-2.5 text-left shadow-sm transition hover:border-[#c9a85b] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a85b] sm:gap-3 sm:pl-1.5 sm:pr-3"
              >
                <RoleAvatar role={profile?.role} name={profile?.full_name} size="sm" />
                <span className="hidden min-w-0 flex-col sm:flex">
                  <span className="max-w-36 truncate text-[13px] font-bold leading-4 text-[#172b46]">{profile?.full_name || 'Mon compte'}</span>
                  <span className="max-w-40 truncate text-[11px] leading-4 text-slate-500">{profile?.email || ''}</span>
                </span>
                <ChevronDown size={15} className={`hidden text-slate-400 transition-transform sm:block ${profileMenu ? 'rotate-180' : ''}`} />
              </button>
              {profileMenu && (
                <>
                  <button type="button" aria-label="Fermer le menu du compte" className="fixed inset-0 z-40 cursor-default" onClick={() => setProfileMenu(false)} />
                  <div role="menu" className="fade-up absolute right-0 z-50 mt-3 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-[#e8e1d2] bg-white p-2 shadow-[0_18px_55px_rgba(9,30,57,.18)]">
                    <div className="flex items-center gap-3 rounded-xl bg-gradient-to-br from-[#0b2341] to-[#173d68] px-3.5 py-3.5">
                      <RoleAvatar role={profile?.role} name={profile?.full_name} size="md" className="ring-offset-[#102b50]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-white">{profile?.full_name || 'Mon compte'}</span>
                        <span className="mt-0.5 block truncate text-xs text-blue-100/75">{profile?.email || ''}</span>
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#e4c879]/35 bg-[#e4c879]/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#f5d98c]">
                          <ShieldCheck size={11} /> {roleLabel(profile?.role)}
                        </span>
                      </span>
                    </div>
                    <Link to="/profil" role="menuitem" onClick={() => setProfileMenu(false)} className="mt-2 flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-[#173d68]">
                      <UserRound size={17} className="text-slate-400" /> Mon profil
                    </Link>
                    <Link to="/" role="menuitem" onClick={() => setProfileMenu(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-[#173d68]">
                      <Home size={17} className="text-slate-400" /> Retour au site
                    </Link>
                    <div className="my-1 border-t border-slate-100" />
                    <button type="button" role="menuitem" onClick={() => { setProfileMenu(false); void logout(); }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-rose-600 transition hover:bg-rose-50">
                      <LogOut size={17} /> Déconnexion
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        <main className={role === 'admin' ? 'min-w-0 flex-1 px-3 py-5 sm:px-5 lg:px-7 xl:px-8 2xl:px-10' : 'min-w-0 flex-1 p-4 sm:p-5 lg:p-7'}>
          <div className={role === 'admin' ? 'mx-auto w-full max-w-[1680px] min-w-0' : 'mx-auto w-full max-w-7xl min-w-0'}>
            <Outlet />
          </div>
        </main>
      </div>

      {/* Drawer mobile */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setDrawer(false)} />
          <aside className="fade-up absolute left-0 top-0 flex h-full w-72 max-w-[85vw] flex-col justify-between overflow-y-auto bg-gradient-to-b from-forest-950 to-[#073a25] p-4 safe-bottom">
            <div>
              <div className="mb-6 flex items-center justify-between px-1">
                <span className="flex min-w-0 flex-col gap-1.5">
                  <BrandLogo to="/" imageClassName="h-11 w-36 object-contain object-left" />
                  <span className="block text-xs font-semibold text-leaf-300">{nav.label}</span>
                </span>
                <button onClick={() => setDrawer(false)} className="flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-white/10" aria-label="Fermer le menu"><X size={20} /></button>
              </div>
              {links}
            </div>
            <div className="mt-6 space-y-1">
              <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/5 p-3">
                <RoleAvatar role={profile?.role} name={profile?.full_name} size="sm" className="ring-offset-[#102b50]" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-white">{profile?.full_name}</span>
                  <span className="block truncate text-xs text-leaf-300">{profile?.email}</span>
                </span>
              </div>
              <Link to="/" className="block rounded-xl px-3.5 py-2.5 text-sm text-leaf-200/80 hover:bg-white/10">← Retour au site</Link>
              <button onClick={logout} className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-flame-300 hover:bg-white/10">
                <LogOut size={16} /> Déconnexion
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
