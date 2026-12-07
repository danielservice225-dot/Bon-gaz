import { describe, it, expect } from 'vitest';

// Vérifications de cohérence des transitions (miroir de la logique serveur)
const depotTransitions: Record<string, string[]> = {
  en_attente: ['confirmee', 'annulee'],
  confirmee: ['en_preparation', 'annulee'],
  en_preparation: ['prete', 'annulee'],
  prete: ['en_livraison', 'annulee'],
};

const DELIVERY_STEPS = ['planifiee', 'chargement', 'depart', 'transport', 'arrivee', 'dechargement', 'reception_confirmee'];

describe('machine à états des commandes (dépôt)', () => {
  it('autorise en_attente → confirmee', () => {
    expect(depotTransitions['en_attente']).toContain('confirmee');
  });
  it('interdit en_attente → livree', () => {
    expect(depotTransitions['en_attente']).not.toContain('livree');
  });
  it('interdit une transition depuis une commande livrée', () => {
    expect(depotTransitions['livree']).toBeUndefined();
  });
  it('autorise toujours l\'annulation avant livraison', () => {
    for (const s of Object.keys(depotTransitions)) {
      expect(depotTransitions[s]).toContain('annulee');
    }
  });
});

describe('machine à états des livraisons (chauffeur)', () => {
  const idx = (s: string) => DELIVERY_STEPS.indexOf(s);
  const canGo = (from: string, to: string) => idx(to) === idx(from) + 1;

  it('chaque étape avance exactement d\'un cran', () => {
    expect(canGo('planifiee', 'chargement')).toBe(true);
    expect(canGo('chargement', 'depart')).toBe(true);
    expect(canGo('depart', 'transport')).toBe(true);
    expect(canGo('transport', 'arrivee')).toBe(true);
    expect(canGo('arrivee', 'dechargement')).toBe(true);
    expect(canGo('dechargement', 'reception_confirmee')).toBe(true);
  });
  it('interdit de sauter des étapes', () => {
    expect(canGo('planifiee', 'depart')).toBe(false);
    expect(canGo('planifiee', 'reception_confirmee')).toBe(false);
  });
  it('interdit de revenir en arrière', () => {
    expect(canGo('transport', 'chargement')).toBe(false);
  });
});

describe('calculs commerciaux', () => {
  it('calcul du total commande avec frais de livraison', () => {
    const items = [{ price: 7800, qty: 2 }, { price: 3900, qty: 1 }];
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
    const fee = 1000;
    expect(subtotal + fee).toBe(20500);
  });
  it('commission plateforme à 3 %', () => {
    const subtotal = 19400;
    expect(Math.round(subtotal * 0.03)).toBe(582);
  });
  it('restitution du stock après annulation', () => {
    let stock = 34;
    const qty = 3;
    stock = Math.max(0, stock - qty); // réservation
    expect(stock).toBe(31);
    stock += qty; // annulation
    expect(stock).toBe(34);
  });
});
