import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="rounded-2xl bg-forest-50 p-4 text-forest-600"><Compass size={36} /></span>
      <h1 className="font-display text-3xl font-extrabold">Page introuvable</h1>
      <p className="max-w-md text-sm text-muted">La page demandée n'existe pas ou a été déplacée.</p>
      <div className="flex gap-3">
        <Link to="/" className="btn btn-primary">Retour à l'accueil</Link>
        <Link to="/recherche" className="btn btn-ghost">Trouver du gaz</Link>
      </div>
    </div>
  );
}
