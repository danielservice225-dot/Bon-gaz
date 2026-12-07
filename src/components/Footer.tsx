import { Link } from 'react-router-dom';
import { Mail, Phone } from 'lucide-react';
import { Logo } from './Navbar';

export default function Footer() {
  return (
    <footer className="mt-12 bg-forest-950 text-white sm:mt-16">
      <div className="page grid gap-x-8 gap-y-9 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-leaf-100/80">
            Marketplace et plateforme logistique du gaz butane en Côte d'Ivoire.
            Comparez les prix des dépôts partenaires et faites-vous livrer.
          </p>
        </div>
        <div>
          <p className="font-display text-base font-bold text-white">Plateforme</p>
          <ul className="mt-3 space-y-1 text-sm text-leaf-100/85">
            <li><Link to="/recherche" className="inline-block py-1.5 hover:text-white hover:underline">Trouver du gaz</Link></li>
            <li><Link to="/recherche?mode=depots" className="inline-block py-1.5 hover:text-white hover:underline">Nos dépôts</Link></li>
            <li><Link to="/photo" className="inline-block py-1.5 hover:text-white hover:underline">Recherche par photo</Link></li>
            <li><Link to="/suivi" className="inline-block py-1.5 hover:text-white hover:underline">Suivre une commande</Link></li>
            <li><Link to="/#comment" className="inline-block py-1.5 hover:text-white hover:underline">Comment ça marche</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-display text-base font-bold text-white">Espaces professionnels</p>
          <ul className="mt-3 space-y-1 text-sm text-leaf-100/85">
            <li><Link to="/connexion" className="inline-block py-1.5 hover:text-white hover:underline">Espace dépôt</Link></li>
            <li><Link to="/connexion" className="inline-block py-1.5 hover:text-white hover:underline">Espace fournisseur</Link></li>
            <li><Link to="/connexion" className="inline-block py-1.5 hover:text-white hover:underline">Espace chauffeur</Link></li>
            <li><Link to="/inscription?role=depot" className="inline-block py-1.5 hover:text-white hover:underline">Devenir dépôt partenaire</Link></li>
            <li><Link to="/inscription?role=fournisseur" className="inline-block py-1.5 hover:text-white hover:underline">Devenir fournisseur</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-display text-base font-bold text-white">Assistance</p>
          <ul className="mt-3 space-y-1 text-sm text-leaf-100/85">
            <li className="flex items-center gap-2.5 py-1.5"><Mail size={16} className="shrink-0 text-leaf-400" /><a href="mailto:assistance@bongaz.ci" className="hover:text-white hover:underline">assistance@bongaz.ci</a></li>
            <li className="flex items-start gap-2.5 py-1.5"><Phone size={16} className="mt-0.5 shrink-0 text-leaf-400" /><span>Assistance téléphonique bientôt disponible</span></li>
            <li><Link to="/conditions" className="inline-block py-1.5 hover:text-white hover:underline">Conditions générales</Link></li>
            <li><Link to="/confidentialite" className="inline-block py-1.5 hover:text-white hover:underline">Confidentialité</Link></li>
            <li><Link to="/assistance" className="inline-block py-1.5 hover:text-white hover:underline">Aide et FAQ</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="page flex flex-col gap-2 py-5 text-xs text-leaf-100/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} BON GAZ — Plateforme nationale du gaz butane (Côte d'Ivoire).</p>
          <p>Données marquées « DEMO » : exemples de démonstration. Paiements mobile money en cours de configuration.</p>
        </div>
      </div>
    </footer>
  );
}
