import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Flame, ShoppingCart, Menu, X, LayoutDashboard, LogOut, UserRound, Camera, MapPinned, Search, Home, PackageSearch, CircleHelp, LogIn } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { initials, cx } from '../lib/utils';

const LINKS = [
  { to: '/', label: 'Accueil', icon: Home },
  { to: '/recherche', label: 'Trouver du gaz', icon: Search },
  { to: '/recherche?mode=depots', label: 'Nos dépôts', icon: MapPinned },
  { to: '/photo', label: 'Gaz par photo', icon: Camera },
  { to: '/suivi', label: 'Suivre ma commande', icon: PackageSearch },
  { to: '/#comment', label: 'Comment ça marche', icon: CircleHelp },
];

/** Un lien est actif selon le chemin ET le paramètre ?mode=depots (sinon deux liens s'allument en même temps). */
function useIsActive() {
  const { pathname, search, hash } = useLocation();
  return (to: string) => {
    const [path, rest = ''] = to.split('?');
    const [purePath, toHash] = path.split('#');
    if (toHash) return pathname === '/' && hash === `#${toHash}`;
    if (purePath === '/') return pathname === '/' && !hash;
    if (rest) return pathname === purePath && search.includes(rest);
    if (purePath === '/recherche') return pathname === purePath && !search.includes('mode=depots');
    return pathname === purePath || pathname.startsWith(`${purePath}/`);
  };
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="BON GAZ — accueil">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-leaf-500 shadow-sm">
        <Flame size={20} className="text-white" fill="currentColor" />
      </span>
      <span className="leading-none">
        <span className={`block font-display text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-forest-800'}`}>BON GAZ</span>
        <span className={`mt-0.5 hidden text-xs font-medium sm:block ${light ? 'text-leaf-200' : 'text-muted'}`}>Votre gaz, plus proche.</span>
      </span>
    </Link>
  );
}

const roleHome: Record<string, string> = {
  depot: '/depot', fournisseur: '/fournisseur', chauffeur: '/chauffeur', admin: '/admin', client: '/profil',
};

export default function Navbar() {
  const { profile, signOut } = useAuth();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isActive = useIsActive();

  // Ferme les menus à chaque changement de page ou de section.
  useEffect(() => { setOpen(false); setMenu(false); }, [location.pathname, location.search, location.hash]);

  // Verrouille le défilement derrière le menu mobile et permet de le fermer avec Échap.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open]);

  const logout = async () => {
    await signOut();
    navigate('/');
  };

  const linkCls = (active: boolean) =>
    cx('whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
      active ? 'bg-forest-50 text-forest-700' : 'text-ink/80 hover:bg-mist hover:text-forest-700');

  // Dans la barre du haut on garde l'essentiel ; le reste est dans le menu mobile.
  const DESKTOP_LINKS = LINKS.filter((l) => l.to !== '/suivi');

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Logo />

        <nav className="ml-4 hidden items-center gap-0.5 xl:flex" aria-label="Navigation principale">
          {DESKTOP_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className={linkCls(isActive(l.to))} aria-current={isActive(l.to) ? 'page' : undefined}>{l.label}</Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link to="/panier" className="relative flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-mist" aria-label={`Panier${count > 0 ? ` (${count} article${count > 1 ? 's' : ''})` : ''}`}>
            <ShoppingCart size={21} />
            {count > 0 && (
              <span className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-flame-500 px-1 text-[11px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>

          {profile ? (
            <div className="relative">
              <button
                onClick={() => setMenu((m) => !m)}
                aria-expanded={menu}
                aria-haspopup="menu"
                aria-label="Mon compte"
                className="flex h-11 items-center gap-2 rounded-xl border border-line bg-white pl-1.5 pr-1.5 hover:border-forest-300 sm:pr-3"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-forest-700 text-xs font-bold text-white">
                  {initials(profile.full_name)}
                </span>
                <span className="hidden max-w-[120px] truncate text-sm font-semibold md:block">{profile.full_name}</span>
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                  <div role="menu" className="fade-up absolute right-0 z-20 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-white p-2 shadow-xl">
                    <div className="border-b border-line px-3 pb-2 pt-1">
                      <p className="truncate text-sm font-semibold">{profile.full_name}</p>
                      <p className="truncate text-xs text-muted">{profile.email}</p>
                      <span className="badge badge-green mt-1.5 capitalize">{profile.role}</span>
                    </div>
                    <Link to="/profil" onClick={() => setMenu(false)} className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-mist">
                      <UserRound size={16} /> Mon profil
                    </Link>
                    {profile.role !== 'client' && (
                      <Link to={roleHome[profile.role] || '/profil'} onClick={() => setMenu(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-mist">
                        <LayoutDashboard size={16} /> Mon espace {profile.role}
                      </Link>
                    )}
                    <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-danger hover:bg-danger-soft">
                      <LogOut size={16} /> Se déconnecter
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <Link to="/connexion" className="btn btn-ghost btn-sm hidden md:inline-flex">Connexion</Link>
              <Link to="/recherche" className="btn btn-accent btn-sm hidden sm:inline-flex">Commander</Link>
            </>
          )}

          <button className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-mist xl:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {open && (
        <>
          <div className="fixed inset-x-0 bottom-0 top-16 z-40 bg-ink/40 xl:hidden" onClick={() => setOpen(false)} aria-hidden="true" />
          <nav aria-label="Menu mobile" className="fade-up absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-white px-4 pb-5 pt-3 shadow-xl xl:hidden">
            <ul className="space-y-0.5">
              {LINKS.map((l) => {
                const active = isActive(l.to);
                const Icon = l.icon;
                return (
                  <li key={l.to}>
                    <Link
                      to={l.to}
                      aria-current={active ? 'page' : undefined}
                      className={cx('flex min-h-12 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-semibold', active ? 'bg-forest-50 text-forest-700' : 'text-ink hover:bg-mist')}
                    >
                      <Icon size={19} className="shrink-0 text-forest-600" /> {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {!profile && (
              <div className="mobile-auth-actions mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
                <Link to="/connexion" className="btn btn-ghost mobile-auth-btn">
                  <LogIn size={18} className="shrink-0" />
                  <span>Connexion</span>
                </Link>
                <Link to="/recherche" className="btn btn-accent mobile-auth-btn">
                  <ShoppingCart size={18} className="shrink-0" />
                  <span>Commander</span>
                </Link>
              </div>
            )}
          </nav>
        </>
      )}
    </header>
  );
}
