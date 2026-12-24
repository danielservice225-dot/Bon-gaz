import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getSeasonalEvent, getSeasonalIcon, seasonalFavicon } from '../lib/seasonal';

type BrandLogoProps = {
  className?: string;
  imageClassName?: string;
  to?: string;
};

export function BrandLogo({ className = '', imageClassName = '', to = '/accueil' }: BrandLogoProps) {
  const [event, setEvent] = useState(() => getSeasonalEvent());
  useEffect(() => {
    const refresh = () => setEvent(getSeasonalEvent());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return (
    <Link to={to} aria-label="BON GAZ — Accueil" className={`bon-brand ${className}`} data-season={event?.id || 'default'}>
      <img
        src={`${import.meta.env.BASE_URL}images/bon-gaz-logo.svg`}
        alt="BON GAZ — Votre énergie, plus proche"
        className={`bon-brand-image ${imageClassName}`}
      />
      {event?.id === 'christmas' && <span className="bon-brand-hat" aria-hidden="true" />}
      {event && <span className="bon-brand-season-mark" aria-hidden="true">{getSeasonalIcon(event.id)}</span>}
      <span className="sr-only">{event ? `Édition ${event.label}` : 'Identité permanente BON GAZ'}</span>
    </Link>
  );
}

export function SeasonalEffects() {
  const [event, setEvent] = useState(() => getSeasonalEvent());

  useEffect(() => {
    const refresh = () => setEvent(getSeasonalEvent());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (favicon) favicon.href = `data:image/svg+xml,${encodeURIComponent(seasonalFavicon(event?.id))}`;
    if (appleIcon) appleIcon.href = `${import.meta.env.BASE_URL}brand-mark.svg`;
    if (themeColor) themeColor.content = event?.id === 'halloween' ? '#21152B' : event?.id === 'christmas' ? '#06452F' : '#06452F';
    document.documentElement.dataset.season = event?.id || 'default';
    document.documentElement.dataset.seasonLabel = event?.label || '';
  }, [event]);

  if (!event || (event.id !== 'christmas' && event.id !== 'halloween')) return null;

  return (
    <div className={`bon-season-atmosphere bon-season-${event.id}`} aria-hidden="true">
      {Array.from({ length: event.id === 'christmas' ? 8 : 4 }, (_, index) => (
        <span key={index} className="bon-season-particle" style={{ left: `${8 + index * 12}%`, animationDelay: `${index * (event.id === 'christmas' ? 1.15 : 1.8)}s` }}>
          {event.id === 'christmas' ? '✳' : '✦'}
        </span>
      ))}
    </div>
  );
}
