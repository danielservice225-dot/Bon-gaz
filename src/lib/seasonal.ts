export type SeasonalEvent = {
  id: string;
  label: string;
  start: [number, number];
  end: [number, number];
  accent: string;
};

const EVENTS: SeasonalEvent[] = [
  { id: 'new-year', label: 'Nouvel An', start: [12, 27], end: [1, 2], accent: '#D5A63C' },
  { id: 'valentines', label: 'Saint-Valentin', start: [2, 10], end: [2, 15], accent: '#D94D72' },
  { id: 'womens-day', label: 'Journée internationale des droits des femmes', start: [3, 6], end: [3, 9], accent: '#9A6BC2' },
  { id: 'earth-day', label: 'Journée de la Terre', start: [4, 20], end: [4, 23], accent: '#3B9B69' },
  { id: 'workers-day', label: 'Fête du Travail', start: [4, 29], end: [5, 2], accent: '#E87524' },
  { id: 'africa-day', label: 'Journée de l’Afrique', start: [5, 24], end: [5, 26], accent: '#D49B32' },
  { id: 'childrens-day', label: 'Journée mondiale de l’enfance', start: [5, 31], end: [6, 2], accent: '#3B9BC4' },
  { id: 'environment-day', label: 'Journée mondiale de l’environnement', start: [6, 4], end: [6, 6], accent: '#3B9B69' },
  { id: 'ivory-coast-independence', label: 'Fête de l’indépendance de la Côte d’Ivoire', start: [8, 5], end: [8, 8], accent: '#E87524' },
  { id: 'halloween', label: 'Halloween', start: [10, 25], end: [11, 1], accent: '#E87524' },
  { id: 'christmas', label: 'Noël', start: [12, 1], end: [12, 26], accent: '#D94343' },
];

function ivoryCoastDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Abidjan', month: 'numeric', day: 'numeric',
  }).formatToParts(now);
  return {
    month: Number(parts.find((part) => part.type === 'month')?.value || 1),
    day: Number(parts.find((part) => part.type === 'day')?.value || 1),
  };
}

function inRange(month: number, day: number, start: [number, number], end: [number, number]) {
  const current = month * 100 + day;
  const from = start[0] * 100 + start[1];
  const to = end[0] * 100 + end[1];
  return from <= to ? current >= from && current <= to : current >= from || current <= to;
}

export function getSeasonalEvent(now = new Date()): SeasonalEvent | null {
  const { month, day } = ivoryCoastDate(now);
  return EVENTS.find((event) => inRange(month, day, event.start, event.end)) || null;
}

export function getSeasonalIcon(eventId: string | undefined) {
  switch (eventId) {
    case 'christmas': return '❄';
    case 'halloween': return '✦';
    case 'valentines': return '♥';
    case 'new-year': return '✧';
    case 'womens-day': return '✿';
    case 'earth-day':
    case 'environment-day': return '✳';
    case 'africa-day':
    case 'ivory-coast-independence': return '◆';
    case 'childrens-day': return '✦';
    case 'workers-day': return '✦';
    default: return '';
  }
}

export function seasonalFavicon(eventId?: string) {
  const icon = eventId === 'christmas' ? '❄' : eventId === 'halloween' ? '✦' : eventId === 'valentines' ? '♥' : '✦';
  const color = eventId === 'christmas' ? '#D94343' : eventId === 'halloween' ? '#F58A35' : eventId === 'valentines' ? '#D94D72' : '#F58A35';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="34" fill="#06452F"/><path d="M65 15c3 14-1 22-10 31-8 9-12 17-12 27 0 18 13 31 30 31s30-13 30-31c0-14-8-26-21-37 1 13-2 20-9 26 1-19-2-33-8-47Z" fill="#F58A35"/><rect x="36" y="64" width="58" height="46" rx="11" fill="#fff"/><path d="M43 82h44M43 96h44" stroke="#0B5D3B" stroke-width="4" stroke-linecap="round"/><circle cx="94" cy="28" r="22" fill="${color}"/><text x="94" y="36" text-anchor="middle" font-size="23" fill="#fff">${icon}</text></svg>`;
}
