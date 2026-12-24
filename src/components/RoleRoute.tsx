import { ReactNode } from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { FullLoader } from './Feedback';
import { ShieldAlert } from 'lucide-react';

export default function RoleRoute({ roles, children, redirectTo = '/connexion' }: { roles?: string[]; children: ReactNode; redirectTo?: string }) {
  const { profile, loading } = useAuth();
  const loc = useLocation();

  if (loading) return <FullLoader label="Vérification de votre session…" />;

  if (!profile) {
    return <Navigate to={redirectTo} state={redirectTo === '/connexion' ? { next: loc.pathname + loc.search } : undefined} replace />;
  }

  if (roles && !roles.includes(profile.role)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="rounded-2xl bg-flame-50 p-4 text-flame-600"><ShieldAlert size={36} /></span>
        <h1 className="font-display text-2xl font-bold">Accès réservé</h1>
        <p className="max-w-md text-sm text-muted">
          Cet espace est réservé aux rôles : <strong>{roles.join(', ')}</strong>.
          Votre rôle actuel est « {profile.role} ».
        </p>
        <div className="flex gap-3">
          <Link to="/" className="btn btn-ghost">Retour à l'accueil</Link>
          <Link to="/profil" className="btn btn-primary">Mon profil</Link>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
