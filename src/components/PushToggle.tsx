import { useEffect, useState } from 'react';
import { disablePush, enablePush, pushState, type PushState } from '../push';
import { SUBSCRIPTION_ENABLED } from '../config';

/** « Ma carte » : activer les notifications (boisson offerte, fin d'abonnement, promos). */
export default function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pushState().then(setState).catch(() => setState('unsupported'));
  }, []);

  async function run(action: () => Promise<PushState>) {
    setBusy(true);
    setError(null);
    try {
      setState(await action());
    } catch {
      setError('Impossible d’activer les notifications pour le moment. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  if (state === null || state === 'unsupported') return null;

  return (
    <div className={`push-box ${state === 'on' ? 'push-box--on' : ''}`}>
      <span className="push-box__icon" aria-hidden>🔔</span>
      <div>
        {state === 'on' && (
          <>
            <b>Notifications activées</b>
            <p>Vous serez prévenu de votre boisson offerte{SUBSCRIPTION_ENABLED ? ', de la fin de votre abonnement' : ''} et des nouveautés Kidima.</p>
            <button className="btn btn--outline btn--sm" disabled={busy} onClick={() => run(disablePush)}>Désactiver</button>
          </>
        )}
        {state === 'off' && (
          <>
            <b>Ne ratez pas votre boisson offerte</b>
            <p>Recevez une notification quand elle vous attend{SUBSCRIPTION_ENABLED ? ', avant la fin de votre abonnement' : ''} et pour les nouveautés.</p>
            <button className="btn btn--copper btn--sm" disabled={busy} onClick={() => run(enablePush)}>
              🔔 Activer les notifications
            </button>
          </>
        )}
        {state === 'ios-install' && (
          <>
            <b>Notifications sur iPhone</b>
            <p>
              Ajoutez Kidima à votre écran d’accueil (bouton Partager <span aria-hidden>⬆️</span> puis « Sur l’écran d’accueil »),
              ouvrez-le depuis l’icône, puis activez les notifications ici.
            </p>
          </>
        )}
        {state === 'denied' && (
          <>
            <b>Notifications bloquées</b>
            <p>Elles sont désactivées pour kidima.ma dans les réglages de votre téléphone ou de votre navigateur.</p>
          </>
        )}
        {error && <p className="form-error">{error}</p>}
      </div>
    </div>
  );
}
