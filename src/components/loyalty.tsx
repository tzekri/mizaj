import type { Loyalty } from '../api';
import { menuPhoto, useMenu } from '../menu';

/**
 * Carte de fidélité en tampons : un tampon au logo Kidima par boisson achetée, puis la case « offerte ».
 * La case offerte s'allume quand une boisson gratuite attend d'être servie.
 */
export function LoyaltyStamps({ loyalty, compact = false }: { loyalty: Loyalty; compact?: boolean }) {
  return (
    <ol className={`stamps ${compact ? 'stamps--compact' : ''}`} aria-label={`${loyalty.stamps} tampons sur ${loyalty.goal}`}>
      {Array.from({ length: loyalty.goal }, (_, k) => (
        <li key={k} className={k < loyalty.stamps ? 'on' : ''} aria-hidden>
          {k < loyalty.stamps ? <img src="/brand/logo-mark.png" alt="" /> : k + 1}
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

/**
 * Boissons au choix pour la boisson offerte (cochées « 🎁 » dans l'administration du menu).
 * Rien n'est coché : la liste n'est pas affichée (toutes les boissons sont possibles).
 */
export function RewardChoices({ compact = false }: { compact?: boolean }) {
  const { menu } = useMenu();
  const items = (menu ?? []).filter((c) => c.visible).flatMap((c) => c.items).filter((i) => i.available && i.loyaltyReward);
  if (!items.length) return null;
  return (
    <div className={`reward-choices ${compact ? 'reward-choices--compact' : ''}`}>
      <p className="reward-choices__title">🎁 Votre boisson offerte, au choix :</p>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            {!compact && <img src={menuPhoto(i.photo, 160)} alt="" loading="lazy" />}
            <span>{i.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
