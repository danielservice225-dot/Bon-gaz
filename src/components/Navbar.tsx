import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Flame, ShoppingCart, Menu, X, LayoutDashboard, LogOut, UserRound, Camera, MapPinned, Search, Home, PackageSearch, CircleHelp } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { cx } from '../lib/utils';
import RoleAvatar, { roleLabel } from './RoleAvatar';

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
    <Link to="/" aria-label="BON GAZ - Accueil" className="flex shrink-0 items-center">
      <img
        src={`${import.meta.env.BASE_URL}images/logo1.jpeg`}
        alt="Logo BON GAZ"
        className="h-12 w-auto max-w-[180px] object-contain"
      />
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

          {!profile && (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/connexion" className="rounded-lg px-3 py-2 text-sm font-semibold text-forest-700 hover:bg-forest-50">Connexion</Link>
              <Link to="/inscription" className="rounded-lg bg-forest-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-forest-800">Créer un compte</Link>
            </div>
          )}

          {profile ? (
            <div className="relative">
              <button
                onClick={() => setMenu((m) => !m)}
                aria-expanded={menu}
                aria-haspopup="menu"
                aria-label="Mon compte"
                className="flex h-11 items-center gap-2 rounded-xl border border-line bg-white pl-1.5 pr-1.5 hover:border-forest-300 sm:pr-3"
              >
                <RoleAvatar role={profile.role} name={profile.full_name} size="sm" />
                <span className="hidden max-w-[120px] truncate text-sm font-semibold md:block">{profile.full_name}</span>
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                  <div role="menu" className="fade-up absolute right-0 z-20 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-white p-2 shadow-xl">
                    <div className="flex items-center gap-3 border-b border-line px-3 pb-3 pt-2">
                      <RoleAvatar role={profile.role} name={profile.full_name} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{profile.full_name}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">{profile.email}</span>
                        <span className="mt-1.5 inline-flex rounded-full bg-forest-50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-forest-700">{roleLabel(profile.role)}</span>
                      </span>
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
          ) : null}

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
              {!profile && (
                <li className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                  <Link to="/connexion" className="flex min-h-11 items-center justify-center rounded-xl border border-line px-3 text-sm font-semibold text-forest-700">Connexion</Link>
                  <Link to="/inscription" className="flex min-h-11 items-center justify-center rounded-xl bg-forest-700 px-3 text-sm font-bold text-white">Créer un compte</Link>
                </li>
              )}
            </ul>

          </nav>
        </>
      )}
    </header>
  );
}
