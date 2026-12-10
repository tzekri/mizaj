import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api, type JuiceCatalog, type JuiceCategory, type JuiceIngredient } from '../api';
import { SITE_URL } from '../config';
import { IDEAS, IngredientThumb, JuiceGlass } from './juice';

const SMOOTHIE_URL = `${SITE_URL}/smoothie`;

/**
 * Déroulé de l'animation (ms depuis le début) : intro, base, fruits, extras, taille, résultat.
 * La somme fait la durée de l'écran dans le défilement des TV (SMOOTHIE_MS).
 */
const SCENES = [
  { id: 'intro', ms: 4_000 },
  { id: 'BASE', ms: 6_000 },
  { id: 'FRUIT', ms: 7_500 },
  { id: 'EXTRA', ms: 7_500 },
  { id: 'size', ms: 5_000 },
  { id: 'result', ms: 8_000 },
] as const;
export const SMOOTHIE_MS = SCENES.reduce((a, s) => a + s.ms, 0);
/** Dans une étape : 1ᵉʳ ingrédient choisi après 1,8 s, le suivant 2,4 s plus tard. */
const PICK_AT = 1_800;
const PICK_EVERY = 2_400;

const STEPS: Record<JuiceCategory, { n: string; title: string; hint: (c: JuiceCatalog) => string }> = {
  BASE: { n: '1', title: 'Choisissez votre base', hint: () => 'Elle fait la moitié du smoothie' },
  FRUIT: { n: '2', title: 'Ajoutez vos fruits', hint: (c) => `Jusqu’à ${c.maxFruits} fruits frais` },
  EXTRA: { n: '3', title: 'La touche Kidima', hint: (c) => `Jusqu’à ${c.maxExtras} extras` },
};

/** Le catalogue des smoothies, relu toutes les 5 minutes (ingrédients retirés, prix changés). */
export function useJuiceCatalog() {
  const [catalog, setCatalog] = useState<JuiceCatalog | null>(null);
  useEffect(() => {
    const load = () =>
      api.juiceCatalog().then((c) => setCatalog((old) => (JSON.stringify(old) === JSON.stringify(c) ? old : c))).catch(() => {});
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => clearInterval(t);
  }, []);
  return catalog;
}

/** Une recette d'exemple différente à chaque passage sur la TV. */
let turn = 0;

/**
 * Écran TV « Compose ton smoothie » : une recette d'exemple se compose sous les yeux du client, étape par étape
 * (base, fruits, touche Kidima, taille), le verre se remplit, puis le QR code vers kidima.ma/smoothie.
 */
export default function TvSmoothie({ catalog }: { catalog: JuiceCatalog }) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  const [qr, setQr] = useState('');

  const available = catalog.ingredients.filter((i) => i.available);
  const byCode = new Map(available.map((i) => [i.code, i]));
  // Recettes d'exemple complètes (une base, des fruits et une touche Kidima), pour que chaque étape montre un choix
  const complete = IDEAS.filter((i) => i.codes.every((c) => byCode.has(c)));
  const has = (i: (typeof IDEAS)[number], cat: JuiceCategory) => i.codes.some((c) => byCode.get(c)?.category === cat);
  const full = complete.filter((i) => has(i, 'FRUIT') && has(i, 'EXTRA'));
  const ideas = full.length ? full : complete;
  const [idea] = useState(() => (ideas.length ? ideas[turn++ % ideas.length] : null));

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    QRCode.toDataURL(SMOOTHIE_URL, { width: 700, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b2545', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, []);

  if (!idea) return null;

  // Scène en cours et temps écoulé dans la scène
  let elapsed = Math.min(now - start, SMOOTHIE_MS - 1);
  let k = 0;
  while (elapsed >= SCENES[k].ms) elapsed -= SCENES[k++].ms;
  const scene = SCENES[k].id;

  const recipe = idea.codes.map((c) => byCode.get(c)!);
  const order: JuiceCategory[] = ['BASE', 'FRUIT', 'EXTRA'];
  const picked = (cat: JuiceCategory) => {
    const all = recipe.filter((i) => i.category === cat);
    const at = order.indexOf(cat);
    const current = order.indexOf(scene as JuiceCategory);
    if (current === -1) return k === 0 ? [] : all; // intro : verre vide ; taille et résultat : tout
    if (at < current) return all;
    if (at > current) return [];
    return all.slice(0, elapsed < PICK_AT ? 0 : Math.floor((elapsed - PICK_AT) / PICK_EVERY) + 1);
  };
  const inGlass: JuiceIngredient[] = [...picked('BASE'), ...picked('FRUIT'), ...picked('EXTRA')];
  const sizeChosen = scene === 'result' || (scene === 'size' && elapsed >= PICK_AT);
  const sizeInfo = catalog.sizes.find((s) => s.code === idea.size);
  const priceOf = (s: JuiceCatalog['sizes'][number]) =>
    catalog.fixedPrice ? s.basePrice : s.basePrice + Math.round(recipe.reduce((a, i) => a + i.price, 0) * s.factor);

  return (
    <main className="tvjuice">
      <section className="tvjuice__stage" key={scene}>
        {scene === 'intro' && (
          <div className="tvjuice__intro">
            <p className="tvjuice__eyebrow">Smoothies Kidima</p>
            <h1>
              Composez <span>votre smoothie</span>
            </h1>
            <p className="tvjuice__lead">
              Une base, vos fruits, la touche Kidima : mixé minute, à votre goût.
            </p>
            <p className="tvjuice__sizes">
              {catalog.sizes.map((s) => (
                <span key={s.code}>
                  {s.label} <b>{catalog.fixedPrice ? '' : 'dès '}{s.basePrice} DH</b>
                </span>
              ))}
            </p>
          </div>
        )}

        {(scene === 'BASE' || scene === 'FRUIT' || scene === 'EXTRA') && (
          <div className="tvjuice__step">
            <p className="tvjuice__n">Étape {STEPS[scene].n} / 4</p>
            <h1>{STEPS[scene].title}</h1>
            <p className="tvjuice__hint">{STEPS[scene].hint(catalog)}</p>
            <ul className={`tvjuice__grid tvjuice__grid--${scene.toLowerCase()}`}>
              {available
                .filter((i) => i.category === scene)
                .map((i) => (
                  <li key={i.code} className={picked(scene).includes(i) ? 'on' : ''}>
                    <IngredientThumb item={i} size={64} />
                    <span>{i.name}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {scene === 'size' && (
          <div className="tvjuice__step">
            <p className="tvjuice__n">Étape 4 / 4</p>
            <h1>Choisissez la taille</h1>
            <p className="tvjuice__hint">{catalog.fixedPrice ? 'Le prix ne dépend que de la taille' : 'Prix selon les fruits et extras'}</p>
            <div className="tvjuice__cups">
              {catalog.sizes.map((s) => (
                <div key={s.code} className={`tvjuice__cup ${sizeChosen && s.code === idea.size ? 'on' : ''}`}>
                  <b>{s.label}</b>
                  <span>{priceOf(s)} DH</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {scene === 'result' && (
          <div className="tvjuice__result">
            <p className="tvjuice__eyebrow">Exemple : {idea.name}</p>
            <h1>{recipe.map((i) => i.name).join(' · ')}</h1>
            <p className="tvjuice__price">
              {sizeInfo?.label} · <b>{sizeInfo ? priceOf(sizeInfo) : ''} DH</b>
            </p>
            <div className="tvjuice__join">
              <div className="tvjuice__qr">{qr && <img src={qr} alt="QR code vers le composeur de smoothies" />}</div>
              <div>
                <p className="tvjuice__scan">À vous de jouer !</p>
                <p>Composez le vôtre sur votre téléphone et montrez le ticket en caisse.</p>
                <p className="tvjuice__url">kidima.ma/smoothie</p>
              </div>
            </div>
          </div>
        )}
      </section>

      <aside className="tvjuice__glass">
        <JuiceGlass items={inGlass} size={sizeChosen ? idea.size : 'S33'} />
        <ol className="tvjuice__progress" aria-hidden>
          {['BASE', 'FRUIT', 'EXTRA', 'size'].map((s, i) => (
            <li key={s} className={k > i + 1 ? 'done' : k === i + 1 ? 'on' : ''} />
          ))}
        </ol>
      </aside>
    </main>
  );
}
