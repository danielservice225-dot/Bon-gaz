import { useParams } from 'react-router-dom';
import { ShieldCheck, Lock, LifeBuoy } from 'lucide-react';

const CONTENT: Record<string, { title: string; icon: React.ReactNode; intro: string; sections: { h: string; p: string }[] }> = {
  conditions: {
    title: 'Conditions générales',
    icon: <ShieldCheck size={26} />,
    intro: "Les présentes conditions encadrent l'utilisation de la plateforme BON GAZ en Côte d'Ivoire. Version de démonstration.",
    sections: [
      { h: '1. Objet', p: "BON GAZ est une marketplace qui met en relation des particuliers, des dépôts de gaz butane, des fournisseurs, des transporteurs et des administrateurs. La plateforme n'est pas propriétaire des bouteilles vendues : les offres proviennent des dépôts partenaires." },
      { h: '2. Comptes et rôles', p: "Chaque utilisateur dispose d'un compte à rôle unique (client, dépôt, fournisseur, chauffeur, administrateur). Les dépôts et fournisseurs peuvent demander la vérification de leur compte ; les données de démonstration portent la mention DEMO." },
      { h: '3. Commandes et prix', p: "Les prix sont fixés par les dépôts. La commande devient ferme après confirmation par le dépôt. Les stocks sont réservés à la commande et restitués en cas d'annulation." },
      { h: '4. Paiements', p: "Les moyens de paiement affichés (Orange Money, MTN MoMo, Moov Money, Wave, paiement à la livraison) ne sont pas encore connectés à des passerelles réelles. Aucun débit n'est effectué tant que les intégrations ne sont pas configurées et autorisées." },
      { h: '5. Livraison et GPS', p: "Les étapes de livraison sont horodatées par les dépôts et les chauffeurs. Les positions cartographiques proviennent exclusivement des appareils des chauffeurs autorisés partageant leur position — aucune position simulée n'est présentée comme réelle." },
      { h: '6. Responsabilité', p: "La manipulation du gaz butane doit respecter les consignes de sécurité. BON GAZ ne saurait être tenu responsable des incidents liés à l'usage des bouteilles." },
    ],
  },
  confidentialite: {
    title: 'Politique de confidentialité',
    icon: <Lock size={26} />,
    intro: "Nous collectons le minimum de données nécessaires au fonctionnement de la plateforme. Version de démonstration.",
    sections: [
      { h: 'Données collectées', p: 'Nom, email, téléphone, ville, adresse de livraison, coordonnées GPS partagées volontairement par les chauffeurs, historique de commandes et de réclamations.' },
      { h: 'Usage', p: "Les données servent uniquement à l'exécution des commandes, au suivi logistique, à la facturation et à l'amélioration du service. Elles ne sont jamais revendues." },
      { h: 'GPS et localisation', p: "La géolocalisation des clients est facultative (utilisée pour trier les dépôts par distance et situer la livraison). Le partage de position des chauffeurs est activé manuellement pendant une mission et peut être arrêté à tout moment." },
      { h: 'Sécurité', p: "Les sessions sont gérées par Supabase Auth (jetons signés). Les accès aux données en base sont contrôlés par rôle côté serveur." },
      { h: 'Vos droits', p: "Vous pouvez consulter, corriger et supprimer vos informations depuis votre profil. Pour toute demande relative à vos données : assistance@bongaz.ci." },
    ],
  },
  assistance: {
    title: 'Aide et assistance',
    icon: <LifeBuoy size={26} />,
    intro: 'Questions fréquentes et canaux de support.',
    sections: [
      { h: 'Comment trouver du gaz près de moi ?', p: "Ouvrez « Trouver du gaz », activez la géolocalisation ou choisissez votre ville, puis comparez les offres : prix, distance, disponibilité réelle, livraison et fraîcheur des informations." },
      { h: 'Comment suivre ma commande ?', p: "Depuis « Suivre une commande », saisissez votre référence (ex : CMD-DEMO-7D41). Vous voyez les étapes du dépôt, puis du transport avec la position du camion si le chauffeur partage son GPS." },
      { h: 'Les paiements mobile money fonctionnent-ils ?', p: "Non, pas encore : les connecteurs Orange Money, MTN MoMo, Moov Money et Wave restent à configurer. Aucun montant n'est débité." },
      { h: 'Je suis dépôt ou fournisseur, comment rejoindre la plateforme ?', p: "Créez un compte avec le rôle correspondant depuis la page d'inscription, puis renseignez les informations de votre dépôt ou de votre entreprise. La vérification est assurée par l'équipe d'administration." },
      { h: 'Contact', p: "Email : assistance@bongaz.ci (canal en cours d'activation). Téléphone : à configurer par l'équipe d'exploitation." },
    ],
  },
};

export default function Info({ slug }: { slug: 'conditions' | 'confidentialite' | 'assistance' }) {
  const { slug: urlSlug } = useParams();
  const key = (urlSlug || slug) as keyof typeof CONTENT;
  const c = CONTENT[key] || CONTENT.conditions;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="card p-6 sm:p-8">
        <span className="mb-3 inline-flex rounded-xl bg-forest-50 p-3 text-forest-700">{c.icon}</span>
        <h1 className="font-display text-2xl font-extrabold">{c.title}</h1>
        <p className="mt-1 text-sm text-muted">{c.intro}</p>
        <div className="mt-6 space-y-5">
          {c.sections.map((s) => (
            <section key={s.h}>
              <h2 className="font-display text-base font-bold text-forest-800">{s.h}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.p}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
