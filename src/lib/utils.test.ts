import { describe, it, expect } from 'vitest';
import {
  haversineKm, distLabel, formatXOF, fmtCompact, validPhoneCI, validEmail,
  ORDER_FLOW, DELIVERY_STEPS, photoFor, initials, timeAgo,
} from './utils';

describe('haversineKm', () => {
  it('calcule une distance Abidjan → Bouaké réaliste', () => {
    const d = haversineKm({ lat: 5.348, lng: -4.024 }, { lat: 7.6906, lng: -5.03 });
    expect(d).toBeGreaterThan(260);
    expect(d).toBeLessThan(300);
  });
  it('renvoie 0 pour un point identique', () => {
    expect(haversineKm({ lat: 5.35, lng: -4 }, { lat: 5.35, lng: -4 })).toBeCloseTo(0, 5);
  });
  it('dist angré → yopougon < 15 km', () => {
    const d = haversineKm({ lat: 5.397, lng: -3.9897 }, { lat: 5.3376, lng: -4.0807 });
    expect(d).toBeLessThan(15);
  });
});

describe('distLabel', () => {
  it('affiche les mètres sous 1 km', () => {
    expect(distLabel(0.4)).toBe('400 m');
  });
  it('affiche un km décimal sous 10 km', () => {
    expect(distLabel(3.24)).toBe('3,2 km');
  });
  it('arrondit au-delà de 10 km', () => {
    expect(distLabel(12.6)).toBe('13 km');
  });
});

describe('formatXOF', () => {
  it('formate en FCFA avec séparateurs', () => {
    expect(formatXOF(20400).replace(/[\u202f\u00a0]/g, ' ')).toBe('20 400 FCFA');
  });
  it('gère null et undefined', () => {
    expect(formatXOF(null)).toBe('—');
    expect(formatXOF(undefined)).toBe('—');
  });
});

describe('fmtCompact', () => {
  it('compacte les milliers', () => {
    expect(fmtCompact(12500)).toBe('12,5 k');
  });
  it('compacte les millions', () => {
    expect(fmtCompact(1400000)).toBe('1,4 M');
  });
});

describe('validPhoneCI', () => {
  it('accepte les formats ivoiriens à 10 chiffres', () => {
    expect(validPhoneCI('0707112233')).toBe(true);
    expect(validPhoneCI('01 02 03 04 05')).toBe(true);
  });
  it('rejette les numéros invalides', () => {
    expect(validPhoneCI('12345')).toBe(false);
    expect(validPhoneCI('0907112233')).toBe(false);
  });
});

describe('validEmail', () => {
  it('valide un email correct', () => {
    expect(validEmail('demo@bongaz.ci')).toBe(true);
  });
  it('rejette un email incorrect', () => {
    expect(validEmail('demo@')).toBe(false);
  });
});

describe('parcours de statuts', () => {
  it('le flux de commande est complet et ordonné', () => {
    expect(ORDER_FLOW[0]).toBe('en_attente');
    expect(ORDER_FLOW[ORDER_FLOW.length - 1]).toBe('livree');
  });
  it('le flux de livraison contient 7 étapes chronologiques', () => {
    expect(DELIVERY_STEPS).toHaveLength(7);
    expect(DELIVERY_STEPS[0]).toBe('planifiee');
    expect(DELIVERY_STEPS[DELIVERY_STEPS.length - 1]).toBe('reception_confirmee');
  });
});

describe('photoFor', () => {
  it('associe le visuel 35 kg aux grandes citernes', () => {
    expect(photoFor(35, 'bleu')).toBe(`${import.meta.env.BASE_URL}images/image.png`);
  });
  it('associe le visuel selon la couleur', () => {
    expect(photoFor(12.5, 'vert')).toBe(`${import.meta.env.BASE_URL}images/image.png`);
    expect(photoFor(6, 'rouge')).toBe(`${import.meta.env.BASE_URL}images/image.png`);
  });
});

describe('initials', () => {
  it('extrait deux initiales', () => {
    expect(initials('Aya Konan')).toBe('AK');
  });
  it('gère les valeurs vides', () => {
    expect(initials('')).toBe('?');
    expect(initials(null)).toBe('?');
  });
});

describe('timeAgo', () => {
  it('formate un délai récent', () => {
    const now = new Date();
    expect(timeAgo(now.toISOString())).toBe("à l'instant");
  });
  it('gère null', () => {
    expect(timeAgo(null)).toBe('—');
  });
});
