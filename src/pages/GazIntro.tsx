import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, MapPin, Search, ShieldCheck, Truck } from 'lucide-react';
import './GazIntro.css';
import { BrandLogo } from '../components/SeasonalBrand';

const SLIDES = [
  {
    image: 'https://www.goafricaonline.com/uploads/media/company_media/0001/65/5cd46149849d4-bouteilles-gaz-sodigaz-cote-ivoire.jpg',
    alt: 'Bouteilles de gaz bleues rangées dans un dépôt en Afrique de l’Ouest',
    eyebrow: 'Votre énergie au quotidien',
    title: 'Le gaz plus proche.',
    accent: 'La vie plus simple.',
    description: 'Trouvez les dépôts près de vous, comparez les prix et commandez votre bouteille de gaz en quelques instants.',
  },
  {
    image: 'https://static.wixstatic.com/media/ccfcc8_50214165915a410e86e541610eb148c9~mv2.jpg/v1/fill/w_560%2Ch_400%2Cal_c%2Cq_80%2Cusm_0.66_1.00_0.01%2Cenc_avif%2Cquality_auto/ccfcc8_50214165915a410e86e541610eb148c9~mv2.jpg',
    alt: 'Équipe de livraison chargeant des bouteilles de gaz sur un camion',
    eyebrow: 'Des dépôts à portée de main',
    title: 'Trouvez votre dépôt.',
    accent: 'Au bon endroit.',
    description: 'Repérez les points de vente autour de vous et consultez les offres disponibles avant de commander.',
  },
  {
    image: 'https://www.lakeoilgroup.com/assets/images/lakegas/ZA/photo_1.jpg',
    alt: 'Stock réel de bouteilles de gaz bleues dans un dépôt',
    eyebrow: 'Une expérience plus simple',
    title: 'Commandez sereinement.',
    accent: 'Suivez votre livraison.',
    description: 'Choisissez votre bouteille, passez commande et gardez un œil sur son acheminement.',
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
              loading={index === 0 ? 'eager' : 'lazy'}
              fetchPriority={index === 0 ? 'high' : 'auto'}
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
