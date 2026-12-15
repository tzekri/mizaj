import type { Loyalty } from '../api';

/**
 * Carte de fidélité en tampons : une tasse par boisson achetée, puis la case « offerte ».
 * La case offerte s'allume quand une boisson gratuite attend d'être servie.
 */
export function LoyaltyStamps({ loyalty, compact = false }: { loyalty: Loyalty; compact?: boolean }) {
  return (
    <ol className={`stamps ${compact ? 'stamps--compact' : ''}`} aria-label={`${loyalty.stamps} tampons sur ${loyalty.goal}`}>
      {Array.from({ length: loyalty.goal }, (_, k) => (
        <li key={k} className={k < loyalty.stamps ? 'on' : ''} aria-hidden>
          {k < loyalty.stamps ? '☕' : k + 1}
        </li>
      ))}
      <li className={`stamps__gift ${loyalty.rewards > 0 ? 'on' : ''}`} aria-hidden>
        🎁
      </li>
    </ol>
  );
}

/** Phrase d'état de la carte, pour le client comme pour le barista. */
export function loyaltyText(l: Loyalty): string {
  if (l.rewards > 0) return l.rewards > 1 ? `${l.rewards} boissons offertes à récupérer !` : 'Une boisson offerte à récupérer !';
  const left = l.goal - l.stamps;
  return left === l.goal
    ? `${l.goal} boissons achetées, la suivante est offerte.`
    : `Encore ${left} boisson${left > 1 ? 's' : ''} avant votre boisson offerte.`;
}
