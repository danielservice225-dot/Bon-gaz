import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Search, ShieldCheck, Truck } from 'lucide-react';
import './GazIntro.css';

const PARTICLES = Array.from({ length: 40 }, (_, i) => ({
  left: (i * 37.7) % 100,
  top: (i * 61.3) % 100,
  size: 2 + (i % 3),
  duration: 5 + (i % 7),
  delay: -(i % 9),
}));

export default function GazIntro() {
  const introRef = useRef<HTMLElement>(null);
  const productRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const secondRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const intro = introRef.current;
    const product = productRef.current;
    const content = contentRef.current;
    const second = secondRef.current;
    const progress = progressRef.current;
    const scrollHint = scrollRef.current;
    if (!intro || !product || !content || !second || !progress || !scrollHint) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scheduled = false;

    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    const smooth = (value: number) => value * value * (3 - 2 * value);

    const animate = () => {
      scheduled = false;
      if (reducedMotion.matches) return;
      const screen = intro.querySelector<HTMLElement>('.gaz-screen');
      if (!screen) return;
      const distance = intro.offsetHeight - screen.offsetHeight;
      const p = clamp(-intro.getBoundingClientRect().top / Math.max(1, distance));
      const mobile = window.innerWidth <= 768;
      const first = smooth(clamp(p / 0.38));
      const change = smooth(clamp((p - 0.15) / 0.55));
      const reveal = smooth(clamp((p - 0.48) / 0.32));

      content.style.opacity = String(1 - first);
      content.style.pointerEvents = first > 0.8 ? 'none' : 'auto';
      content.inert = first > 0.8;
      content.style.transform = mobile
        ? `translateY(${-first * 60}px)`
        : `translate(${-first * 100}px, -50%)`;

      product.style.transform = mobile
        ? `translate(-50%, -50%) scale(${1 + change * 0.12}) rotate(${change * -7}deg)`
        : `translate(-50%, -50%) translateX(${-change * 44}vw) rotate(${change * -9}deg) scale(${1 + change * 0.12})`;

      second.style.opacity = String(reveal);
      second.style.transform = mobile
        ? `translateY(${(1 - reveal) * 60}px)`
        : `translate(${(1 - reveal) * 80}px, -50%)`;
      progress.style.transform = `scaleX(${p})`;
      scrollHint.style.opacity = String(1 - clamp(p * 5));
    };

    const requestUpdate = () => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(animate);
    };

    if (reducedMotion.matches) {
      content.style.opacity = '1';
      second.style.opacity = '0';
      progress.style.transform = 'scaleX(0)';
    } else {
      requestUpdate();
    }
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    reducedMotion.addEventListener('change', requestUpdate);
    return () => {
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      reducedMotion.removeEventListener('change', requestUpdate);
    };
  }, []);

  return (
    <main className="gaz-intro" ref={introRef}>
      <div className="gaz-screen">
        <div className="gaz-light" aria-hidden="true" />
        <div className="gaz-particles" aria-hidden="true">
          {PARTICLES.map((particle, index) => (
            <span key={index} className="gaz-particle" style={{
              left: `${particle.left}%`, top: `${particle.top}%`,
              width: particle.size, height: particle.size,
              animationDuration: `${particle.duration}s`,
              animationDelay: `${particle.delay}s`,
            }} />
          ))}
        </div>

        <header className="gaz-nav">
          <Link to="/" className="gaz-logo" aria-label="BON GAZ accueil">BON <span>GAZ.</span></Link>
          <div className="gaz-nav-actions">
            <Link to="/connexion" className="gaz-nav-login">Connexion</Link>
            <Link to="/inscription" className="gaz-nav-btn">Créer un compte <ArrowUpRight size={15} /></Link>
          </div>
        </header>

        <section className="gaz-content" ref={contentRef} aria-label="Bienvenue sur BON GAZ">
          <div className="gaz-label">Votre énergie au quotidien</div>
          <h1>Le gaz<br />plus proche.<br /><span>La vie plus simple.</span></h1>
          <p>Trouvez les dépôts près de vous, comparez les prix et commandez votre bouteille de gaz en toute simplicité.</p>
          <div className="gaz-cta-row">
            <Link to="/accueil" className="gaz-button">Découvrir BON GAZ <ArrowRight size={19} /></Link>
            <Link to="/inscription" className="gaz-secondary-link">Créer mon compte</Link>
          </div>
        </section>

        <div className="gaz-product" ref={productRef} aria-hidden="true">
          <div className="gaz-ring" />
          <div className="gaz-ring gaz-ring-2" />
          <div className="gaz-ring gaz-ring-3" />
          <div className="gaz-shadow" />
          <div className="gaz-floating">
            <svg viewBox="0 0 360 500" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="bonGazMetal"><stop offset="0%" stopColor="#003b75"/><stop offset="18%" stopColor="#0875ba"/><stop offset="34%" stopColor="#29aaf1"/><stop offset="53%" stopColor="#087ac6"/><stop offset="80%" stopColor="#004b91"/><stop offset="100%" stopColor="#00234b"/></linearGradient>
                <linearGradient id="bonGazOrange"><stop offset="0%" stopColor="#ba4500"/><stop offset="40%" stopColor="#ffad43"/><stop offset="100%" stopColor="#ee6000"/></linearGradient>
                <linearGradient id="bonGazSteel"><stop offset="0%" stopColor="#526575"/><stop offset="40%" stopColor="#e8f6ff"/><stop offset="100%" stopColor="#415463"/></linearGradient>
              </defs>
              <rect x="74" y="429" width="212" height="40" rx="12" fill="url(#bonGazMetal)"/>
              <rect x="69" y="455" width="222" height="13" rx="5" fill="#002c58"/>
              <rect x="163" y="42" width="34" height="69" rx="6" fill="url(#bonGazSteel)"/>
              <rect x="150" y="39" width="60" height="16" rx="5" fill="url(#bonGazOrange)"/>
              <path d="M110 110 V45 Q110 22 133 22 H227 Q250 22 250 45 V110" fill="none" stroke="url(#bonGazMetal)" strokeWidth="22"/>
              <path d="M118 88 Q44 106 44 186 V375 Q44 443 112 448 H248 Q316 443 316 375 V186 Q316 106 242 88 Z" fill="url(#bonGazMetal)" stroke="#1685c4" strokeWidth="2"/>
              <path d="M113 111 Q70 145 70 200 V370 Q70 410 105 425" stroke="white" strokeOpacity=".16" strokeWidth="12" strokeLinecap="round" fill="none"/>
              <rect x="43" y="170" width="274" height="9" rx="4" fill="#00396d"/>
              <rect x="43" y="169" width="274" height="3" rx="2" fill="#66caff"/>
              <rect x="44" y="335" width="272" height="45" fill="url(#bonGazOrange)"/>
              <path d="M180 194 C165 219 145 229 152 247 C158 267 195 270 207 247 C217 226 195 211 191 202 C190 220 184 222 180 194Z" fill="#ff982c"/>
              <path d="M181 225 Q159 250 181 256 Q202 250 181 225Z" fill="white"/>
              <text x="180" y="302" textAnchor="middle" fontFamily="Arial" fontSize="47" fontWeight="900" fill="white">BON</text>
              <text x="180" y="321" textAnchor="middle" fontFamily="Arial" fontSize="12" letterSpacing="5" fill="#bce8ff">GAZ</text>
              <text x="180" y="366" textAnchor="middle" fontFamily="Arial" fontSize="24" fontWeight="900" fill="white">12 KG</text>
              <rect x="43" y="392" width="274" height="7" rx="3" fill="#003465"/>
            </svg>
          </div>
        </div>

        <section className="gaz-second" ref={secondRef} aria-label="Les avantages BON GAZ">
          <div className="gaz-label">Découvrez nos services</div>
          <h2>Votre confort.<br /><span>Notre priorité.</span></h2>
          <div className="gaz-feature"><b>01</b><Truck size={21} /> Livraison à domicile</div>
          <div className="gaz-feature"><b>02</b><Search size={21} /> Comparez les prix et les dépôts</div>
          <div className="gaz-feature"><b>03</b><ShieldCheck size={21} /> Commande simple et sécurisée</div>
          <Link to="/accueil" className="gaz-button gaz-second-button">Accéder à la plateforme <ArrowRight size={18} /></Link>
        </section>

        <div className="gaz-scroll" ref={scrollRef} aria-hidden="true">
          <div className="gaz-mouse" /> Défiler pour découvrir
        </div>
        <div className="gaz-progress"><div className="gaz-progress-bar" ref={progressRef} /></div>
      </div>
    </main>
  );
}
