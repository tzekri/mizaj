import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api, type MenuCategory, type Plan } from '../api';
import { SITE_URL } from '../config';
import { planSaving, referencePrice, unitPrice } from '../plans';

const SUB_URL = `${SITE_URL}/abonnement`;
/** Les formules sont relues toutes les 5 minutes : un prix changé dans l'administration s'affiche tout seul. */
const REFRESH_MS = 5 * 60_000;

/** Les formules actives, pour les écrans TV (null tant qu'elles ne sont pas chargées). */
export function usePlans() {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  useEffect(() => {
    const load = () =>
      api.plans().then((p) => setPlans((old) => (JSON.stringify(old) === JSON.stringify(p) ? old : p))).catch(() => {});
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, []);
  return plans;
}

/**
 * Écran « Abonnement » glissé entre les tableaux du menu sur les TV : les formules, le prix par boisson,
 * l'économie par rapport au menu et un QR code vers kidima.ma/abonnement.
 */
export default function TvSubscription({ plans, menu, dark = false }: { plans: Plan[]; menu: MenuCategory[] | null; dark?: boolean }) {
  const [qr, setQr] = useState('');

  useEffect(() => {
    QRCode.toDataURL(SUB_URL, { width: 800, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b2545', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, []);

  return (
    <main className={`tvsub ${dark ? 'tvsub--dark' : ''}`}>
      <section className="tvsub__offer">
        <p className="tvsub__eyebrow">Carte d’abonné Kidima</p>
        <h1 className="tvsub__title">
          Votre café du quotidien <span>à prix doux</span>
        </h1>
        <div className="tvsub__plans" style={{ gridTemplateColumns: `repeat(${Math.min(plans.length, 3)}, minmax(0, 1fr))` }}>
          {plans.slice(0, 3).map((p) => {
            const saving = planSaving(p, menu);
            const ref = referencePrice(p, menu);
            return (
              <article key={p.code} className="tvsub__plan">
                {saving > 0 && <span className="tvsub__save">−{saving} DH</span>}
                <h2>{p.name}</h2>
                <p className="tvsub__unit">
                  <b>{unitPrice(p)}</b> DH
                </p>
                <p className="tvsub__per">par {p.unit}</p>
                {ref && ref * p.drinks > p.price && (
                  <p className="tvsub__was">
                    au lieu de <s>{ref} DH</s>
                  </p>
                )}
                <p className="tvsub__pack">
                  <b>{p.price} DH</b> · {p.drinks} {p.unitPlural} · {p.days} jours
                </p>
              </article>
            );
          })}
        </div>
      </section>
      <aside className="tvsub__join">
        <div className="tvsub__qr">{qr && <img src={qr} alt="QR code vers l’abonnement" />}</div>
        <p className="tvsub__scan">Scannez et créez votre carte</p>
        <p className="tvsub__url">kidima.ma/abonnement</p>
        <p className="tvsub__how">Carte QR dans votre téléphone · paiement en caisse</p>
      </aside>
    </main>
  );
}
