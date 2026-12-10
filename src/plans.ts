import type { MenuCategory, Plan } from './api';

/** Boisson du menu servant de prix de référence à l'unité, pour afficher l'économie (prix le plus bas : petit format). */
const REFERENCE: Record<string, string> = { espresso: 'Espresso', 'boisson au lait': 'Cappuccino' };

/** Prix d'une boisson dans la formule, ex. « 6 » ou « 9,5 ». */
export const unitPrice = (p: Plan) => (p.price / p.drinks).toFixed(p.price % p.drinks ? 1 : 0).replace('.', ',');

/** Économie de la formule par rapport aux mêmes boissons payées au prix du menu (0 si inconnue). */
export function planSaving(p: Plan, menu: MenuCategory[] | null): number {
  const ref = menu?.flatMap((c) => c.items).find((i) => i.name === REFERENCE[p.unit])?.price;
  return ref ? Math.max(0, p.drinks * ref - p.price) : 0;
}

/** Prix du menu de la boisson de référence (pour « au lieu de 7 DH »). */
export function referencePrice(p: Plan, menu: MenuCategory[] | null): number | undefined {
  return menu?.flatMap((c) => c.items).find((i) => i.name === REFERENCE[p.unit])?.price;
}
