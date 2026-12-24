import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, MapPin, Search, ShieldCheck, Truck } from 'lucide-react';
import './GazIntro.css';
import { BrandLogo } from '../components/SeasonalBrand';

const SLIDES = [
  {
    image: '/images/image2.png',
    alt: 'Grand dépôt de distribution de bouteilles de gaz en Côte d’Ivoire',
    eyebrow: 'Votre énergie au quotidien',
    title: 'Le gaz plus proche.',
    accent: 'La vie plus simple.',
    description: 'Trouvez les dépôts près de vous, comparez les prix et commandez votre bouteille de gaz en quelques instants.',
  },
  {
    image: '/images/image.png',
    alt: 'Bouteilles de gaz bleues rangées dans un dépôt avec un agent',
    eyebrow: 'Des dépôts à portée de main',
    title: 'Trouvez votre dépôt.',
    accent: 'Au bon endroit.',
    description: 'Repérez les points de vente autour de vous et consultez les offres disponibles avant de commander.',
  },
  {
    image: 'https://www.monitor.co.ug/resource/image/1627756/landscape_ratio16x9/1600/900/8616ade2bf796830840dfd4c001134db/xV/pros02-pix.jpg',
    alt: 'Agent chargeant des bouteilles de gaz sur un véhicule de livraison',
    eyebrow: 'Une livraison mieux organisée',
    title: 'Commandez sereinement.',
    accent: 'Suivez votre livraison.',
    description: 'Choisissez votre bouteille, passez commande et gardez un œil sur son acheminement.',
  },
  {
    image: 'https://www.oryxenergies.com/sites/default/files/2026-04/Z10A9296.webp',
    alt: 'Rangées de bouteilles de gaz prêtes à être distribuées',
    eyebrow: 'Un choix plus clair',
    title: 'Comparez les offres.',
    accent: 'Choisissez librement.',
    description: 'Consultez les prix disponibles et trouvez la bouteille qui correspond à vos besoins.',
  },
  {
    image: 'https://www.goafricaonline.com/media/cache/resolve/w800/uploads/media/company_media/0003/28/63b710c2b4631-17SIMAM.jpg',
    alt: 'Camion chargé de bouteilles de gaz pour la distribution',
    eyebrow: 'Du dépôt à votre domicile',
    title: 'Votre gaz arrive.',
    accent: 'Sans détour.',
    description: 'Retrouvez les informations utiles sur les dépôts et l’avancement de vos commandes.',
  },
  {
    image: 'https://www.goafricaonline.com/media/cache/resolve/w800/uploads/media/company_media/0002/81/62569d6465875-simam-cote-ivoire%20%285%29.JPG',
    alt: 'Opérations de manutention de bouteilles de gaz dans un dépôt',
    eyebrow: 'Une plateforme pratique',
    title: 'Tout devient simple.',
    accent: 'En quelques clics.',
    description: 'BON GAZ vous accompagne pour rechercher, comparer et commander votre gaz.',
  },
];

export default function GazIntro() {
  const [active, setActive] = useState(0);
  const slide = SLIDES[active];

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive((current) => (current + 1) % SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const previous = () => setActive((current) => (current - 1 + SLIDES.length) % SLIDES.length);
  const next = () => setActive((current) => (current + 1) % SLIDES.length);

  return (
    <main className="gaz-intro">
      <section className="gaz-hero" aria-label="Bienvenue sur BON GAZ">
        <div className="gaz-photo-stage" aria-hidden="true">
          {SLIDES.map((item, index) => (
            <img
              key={item.image}
              src={item.image}
              alt=""
              className={`gaz-photo ${index === active ? 'is-active' : ''}`}
              loading={index === active ? 'eager' : 'lazy'}
              fetchPriority={index === active ? 'high' : 'low'}
              decoding="async"
              onError={(event) => {
                const fallback = `${import.meta.env.BASE_URL}images/image2.png`;
                if (event.currentTarget.src !== new URL(fallback, window.location.origin).href) {
                  event.currentTarget.src = fallback;
                }
              }}
            />
          ))}
        </div>
        <div className="gaz-photo-shade" aria-hidden="true" />

        <header className="gaz-nav">
          <BrandLogo to="/" className="gaz-logo" imageClassName="h-12 w-auto max-w-[190px] object-contain" />
          <nav className="gaz-nav-actions" aria-label="Navigation">
            <Link to="/connexion" className="gaz-nav-login">Connexion</Link>
            <Link to="/inscription" className="gaz-nav-btn">Créer un compte <ArrowUpRight size={16} /></Link>
          </nav>
        </header>

        <div className="gaz-hero-inner">
          <div className="gaz-glass-card" key={active}>
            <div className="gaz-label"><span />{slide.eyebrow}</div>
            <h1>{slide.title}<br /><span>{slide.accent}</span></h1>
            <p>{slide.description}</p>
            <div className="gaz-cta-row">
              <Link to="/accueil" className="gaz-button">Découvrir BON GAZ <ArrowRight size={18} /></Link>
              <Link to="/inscription" className="gaz-secondary-link">Créer mon compte</Link>
            </div>
            <div className="gaz-slide-controls" aria-label="Contrôles des photos">
              <button type="button" onClick={previous} aria-label="Photo précédente"><ChevronLeft size={18} /></button>
              <div className="gaz-slide-dots">
                {SLIDES.map((item, index) => (
                  <button
                    key={item.image}
                    type="button"
                    className={index === active ? 'is-active' : ''}
                    onClick={() => setActive(index)}
                    aria-label={`Afficher la photo ${index + 1}`}
                    aria-pressed={index === active}
                  />
                ))}
              </div>
              <button type="button" onClick={next} aria-label="Photo suivante"><ChevronRight size={18} /></button>
              <span className="gaz-slide-count">0{active + 1} <i>/</i> 0{SLIDES.length}</span>
            </div>
          </div>
        </div>

        <div className="gaz-photo-caption">Photographies illustratives · Distribution de gaz</div>
        <div className="gaz-bottom-line" aria-hidden="true" />
      </section>

      <section className="gaz-benefits" aria-label="Les avantages BON GAZ">
        <div className="gaz-benefits-heading">
          <span className="gaz-benefits-kicker">BON GAZ, simplement</span>
          <h2>Votre confort, <span>notre priorité.</span></h2>
          <p>Les bons outils pour trouver et recevoir votre gaz sans perdre de temps.</p>
        </div>
        <div className="gaz-benefit-grid">
          <article className="gaz-benefit">
            <span className="gaz-benefit-icon"><MapPin size={22} /></span>
            <div><h3>Près de chez vous</h3><p>Repérez les dépôts et les offres autour de votre position.</p></div>
          </article>
          <article className="gaz-benefit">
            <span className="gaz-benefit-icon"><Search size={22} /></span>
            <div><h3>Comparez facilement</h3><p>Consultez les prix et choisissez la bouteille adaptée.</p></div>
          </article>
          <article className="gaz-benefit">
            <span className="gaz-benefit-icon"><Truck size={22} /></span>
            <div><h3>Suivez votre commande</h3><p>Retrouvez les informations de livraison au même endroit.</p></div>
          </article>
          <article className="gaz-benefit">
            <span className="gaz-benefit-icon"><ShieldCheck size={22} /></span>
            <div><h3>Une plateforme claire</h3><p>Un parcours simple, du choix de la bouteille à la commande.</p></div>
          </article>
        </div>
        <div className="gaz-benefits-footer">
          <span>Prêt à trouver votre gaz ?</span>
          <Link to="/accueil" className="gaz-benefits-link">Accéder à la plateforme <ArrowRight size={17} /></Link>
        </div>
      </section>
    </main>
  );
}
