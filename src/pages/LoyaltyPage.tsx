import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, customerToken } from '../api';
import { BRAND, PHOTOS, SUBSCRIPTION_ENABLED, img } from '../config';
import { PageHero } from '../components/Layout';
import { LoyaltyStamps, RewardChoices } from '../components/loyalty';
import { SignupForm } from './Subscribe';

/** Doit rester égal à Loyalty.STAMPS_FOR_REWARD côté serveur (la carte du client affiche la valeur du serveur). */
const GOAL = 9;

/** maxPerDay : tampons au maximum par jour, réglé dans l'administration (0 = sans limite). */
const steps = (maxPerDay: number) => [
  { n: '01', title: 'Créez votre carte', text: 'Avec votre numéro, en 30 secondes : votre carte QR est dans votre téléphone. C’est gratuit.' },
  {
    n: '02',
    title: 'Un tampon par boisson',
    text: `À chaque boisson achetée, montrez votre QR code : le barista pose un tampon${maxPerDay > 0 ? ` (${maxPerDay} par jour au maximum)` : ''}.`,
  },
  { n: '03', title: `La ${GOAL + 1}ᵉ est offerte`, text: `Après ${GOAL} boissons, la suivante est pour nous. Et la carte recommence.` },
];

/** Page de la carte de fidélité : le principe et l'inscription (même compte et même QR que l'abonnement). */
export default function LoyaltyPage() {
  const loggedIn = !!customerToken.get();
  const [maxPerDay, setMaxPerDay] = useState(2);
  useEffect(() => {
    api.publicLoyaltyRules().then((r) => setMaxPerDay(r.maxStampsPerDay)).catch(() => {});
  }, []);

  useEffect(() => {
    document.title = `Carte de fidélité · ${BRAND.name}`;
  }, []);

  return (
    <>
      <PageHero
        eyebrow="Carte de fidélité"
        title={`La ${GOAL + 1}ᵉ boisson offerte`}
        subtitle="Gratuite, sans abonnement : votre carte de fidélité tient dans votre téléphone."
        photo={img(PHOTOS.espressoPour, 1920)}
      />

      <section className="section container sub-intro">
        <div className="loyalty-intro">
          <p className="eyebrow">Comment ça marche</p>
          <div className="loyalty-intro__demo">
            <LoyaltyStamps loyalty={{ stamps: 6, goal: GOAL, rewards: 0, stampsToday: 0, maxPerDay: 2 }} />
            <p>Encore 3 boissons et la suivante est offerte !</p>
          </div>
          <ol className="loyalty-steps">
            {steps(maxPerDay).map((s) => (
              <li key={s.n}>
                <span>{s.n}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <RewardChoices />
          <p className="sub-fine">
            Toutes les boissons payées comptent : cafés, boissons glacées, smoothies…
            {SUBSCRIPTION_ENABLED && ' Les boissons de l’abonnement, déjà payées d’avance, ne donnent pas de tampon.'}
          </p>
        </div>
        <div className="sub-form-wrap">
          {loggedIn ? (
            <div className="sub-form">
              <h2>Vous avez déjà votre carte</h2>
              <p className="sub-form__lead">Vos tampons sont sur votre carte Kidima, avec votre QR code.</p>
              <Link to="/ma-carte" className="btn btn--accent btn--block">Voir ma carte</Link>
            </div>
          ) : (
            <SignupForm free />
          )}
        </div>
      </section>
    </>
  );
}
