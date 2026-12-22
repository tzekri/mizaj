import { useEffect, useState } from 'react';
import { api, type MenuCategory, type MenuItem } from '../api';
import { BRAND, SUBSCRIPTION_ENABLED } from '../config';
import { extrasLine, menuPhoto, prices } from '../menu';
import TvSubscription, { usePlans } from '../components/TvSubscription';
import TvSmoothie, { SMOOTHIE_MS, useJuiceCatalog } from '../components/TvSmoothie';

/**
 * Tableaux menu (TV) : les cafés chauds en vignettes, les boissons fraîches en colonnes sur deux écrans
 * (cafés glacés, puis cocktails et milkshakes) pour garder un texte lisible de loin sur une TV 32 pouces.
 * « group » est la valeur de ?tableau= : « frais » fait alterner ses deux écrans.
 */
const BOARDS = [
  { id: 'chauds', group: 'chauds', slugs: ['coffee', 'hot-coffee'], layout: 'cards' },
  { id: 'glaces', group: 'frais', slugs: ['ice-coffee', 'ice-trendy', 'frappe'], layout: 'sections' },
  { id: 'fresh', group: 'frais', slugs: ['cocktail', 'milkshake'], layout: 'sections' },
  { id: 'jus', group: 'frais', slugs: ['jus'], layout: 'sections' },
] as const;

/** La TV passe d'un tableau au suivant toutes les 6 secondes. */
const SWITCH_MS = 6_000;
/** Le menu est relu toutes les minutes : un prix changé dans l'administration s'affiche tout seul. */
const REFRESH_MS = 60_000;

/** ?tableau=chauds|frais|abonnement|smoothie : seulement ces écrans ; sans paramètre, tous. */
const chosen = () => new URLSearchParams(window.location.search).get('tableau');
/** L'écran « Abonnement » ne passe plus dans le défilement ; ?abonnement=oui le remet après chaque tour. */
const withSubscription = () => SUBSCRIPTION_ENABLED && new URLSearchParams(window.location.search).get('abonnement') === 'oui';
/** L'animation « Compose ton smoothie » ne passe plus dans le défilement ; ?smoothie=oui la remet avec les boissons fraîches. */
const withSmoothie = () => new URLSearchParams(window.location.search).get('smoothie') === 'oui';

/** Tableau menu Kidima pour la TV du comptoir, à la façon d'un menu board : bleu foncé, or, prix en pastilles. */
export default function MenuBoard() {
  const [menu, setMenu] = useState<MenuCategory[] | null>(null);
  const [fixed] = useState(chosen);
  const [index, setIndex] = useState(0);
  const [promoteSub] = useState(withSubscription);
  const [promoteJuice] = useState(withSmoothie);
  const plans = usePlans();
  const juice = useJuiceCatalog();

  useEffect(() => {
    const load = () =>
      api.menu().then((m) => setMenu((old) => (JSON.stringify(old) === JSON.stringify(m) ? old : m))).catch(() => {});
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  // Tableaux demandés qui ont au moins une catégorie affichée
  const wanted = BOARDS.filter((b) => b.group === fixed || b.id === fixed);
  const menuBoards = (wanted.length ? wanted : BOARDS).filter((b) => menu?.some((c) => (b.slugs as readonly string[]).includes(c.slug)));
  const sub = SUBSCRIPTION_ENABLED && plans?.length ? [{ id: 'abonnement', group: 'abonnement', slugs: [], layout: 'abonnement' } as const] : [];
  const smoothie =
    juice?.ingredients.some((i) => i.available) && fixed !== 'chauds'
      ? [{ id: 'smoothie', group: 'smoothie', slugs: [], layout: 'smoothie' } as const]
      : [];
  // ?tableau=abonnement ou smoothie : seulement cet écran (TV dédiée, ou pour le vérifier)
  const boards =
    fixed === 'abonnement' ? sub
    : fixed === 'smoothie' ? smoothie
    : menuBoards.length ? [...menuBoards, ...(promoteJuice ? smoothie : []), ...(promoteSub ? sub : [])]
    : [];
  const board = boards.length ? boards[index % boards.length] : null;

  // Chaque écran reste SWITCH_MS, l'animation smoothie le temps de se dérouler en entier
  const duration = board?.layout === 'smoothie' ? SMOOTHIE_MS : SWITCH_MS;
  useEffect(() => {
    if (boards.length < 2 && board?.layout !== 'smoothie') return;
    const t = setTimeout(() => setIndex((i) => i + 1), duration);
    return () => clearTimeout(t);
  }, [index, boards.length, duration, board?.layout]);
  const categories = board ? board.slugs.map((s) => menu?.find((c) => c.slug === s)).filter(Boolean) as MenuCategory[] : [];

  return (
    <div className="board">
      <header className="board__head">
        <div className="board__brand">
          <img src="/brand/logo.png" alt="" />
          <div>
            <p className="board__name">KIDIMA <span lang="ar">كيديما</span></p>
            <p className="board__sub">COFFEE HOUSE · <span lang="ar">كافي</span></p>
          </div>
        </div>
        <p className="board__slogan" lang="ar">
          {BRAND.slogan}
          <svg viewBox="0 0 200 18" aria-hidden><path d="M4 14 Q90 -2 196 6" /></svg>
        </p>
      </header>

      {!menu ? (
        <p className="board__empty">Chargement du menu…</p>
      ) : board?.layout === 'smoothie' && juice ? (
        <TvSmoothie catalog={juice} key={`smoothie-${index}`} />
      ) : board?.layout === 'abonnement' && plans ? (
        <TvSubscription plans={plans} menu={menu} key="abonnement" />
      ) : board?.layout === 'cards' ? (
        <Cards items={categories.flatMap((c) => c.items)} key={board.id} />
      ) : board ? (
        <Sections categories={categories} key={board.id} />
      ) : (
        <p className="board__empty">Menu bientôt disponible</p>
      )}

      {board?.layout !== 'abonnement' && board?.layout !== 'smoothie' && extrasLine(menu) && <p className="board__extras">Supplément : {extrasLine(menu)}</p>}

      <button className="tv__fullscreen" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Plein écran">⛶</button>
    </div>
  );
}

/** Pastille(s) de prix, avec le nom de chaque prix dessous (S / L, Intenso / Dolce crema). */
function Price({ item }: { item: MenuItem }) {
  const list = prices(item);
  return (
    <span className="board-price">
      <span className="board-price__pill">
        {list.map((p, k) => (
          <b key={k}>{p.price}<small>DH</small></b>
        ))}
      </span>
      {list.some((p) => p.label) && (
        <span className="board-price__labels">
          {list.map((p, k) => <i key={k}>{p.label}</i>)}
        </span>
      )}
    </span>
  );
}

/** Tableau des cafés chauds : une vignette par boisson. */
function Cards({ items }: { items: MenuItem[] }) {
  const columns = Math.ceil(items.length / 2);
  return (
    <main className="board__cards" style={{ gridTemplateColumns: `repeat(${Math.max(columns, 4)}, 1fr)` }}>
      {items.map((i) => (
        <article key={i.id} className="board-card">
          <img src={menuPhoto(i.photo, 500)} alt="" />
          <h2>{i.name}</h2>
          <Price item={i} />
        </article>
      ))}
    </main>
  );
}

/** Tableau des boissons fraîches : une colonne par catégorie, la liste des prix et les photos. */
function Sections({ categories }: { categories: MenuCategory[] }) {
  return (
    <main className={`board__sections board__sections--${categories.length}`}>
      {categories.map((c) => (
        <section key={c.id} className="board-sec">
          <h2>
            {c.light} {c.bold}
          </h2>
          <ul>
            {c.items.map((i) => (
              <li key={i.id}>
                <span className="board-sec__name">
                  {i.name}
                  {/* Sous-titres courts seulement (« Vanille & coco ») : le tableau reste lisible de loin */}
                  {i.description && i.description.length <= 28 && <small>{i.description}</small>}
                </span>
                <Price item={i} />
              </li>
            ))}
          </ul>
          <div className="board-sec__photos">
            {c.items.slice(0, 5).map((i) => <img key={i.id} src={menuPhoto(i.photo, 300)} alt="" />)}
          </div>
        </section>
      ))}
    </main>
  );
}
