import { useEffect, useState } from 'react';
import { api, type WeeklyAdPublic } from '../api';
import { BRAND } from '../config';

/** Relue toutes les 5 minutes : la pub de la semaine suivante s'affiche toute seule le lundi. */
const REFRESH_MS = 5 * 60_000;
/** Durée de chaque affiche quand plusieurs pubs sont en cours. */
const SLIDE_MS = 10_000;

/** Pub de la semaine : les affiches en cours, en plein écran, qui défilent l'une après l'autre (TV du coffee shop ou lien partagé). */
export default function WeeklyAdPage() {
  const [ads, setAds] = useState<WeeklyAdPublic[] | undefined>(undefined);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const load = () =>
      api.weeklyAdsNow().then((a) => setAds((old) => (JSON.stringify(old) === JSON.stringify(a) ? old : a ?? []))).catch(() => {});
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  const count = ads?.length ?? 0;
  useEffect(() => {
    if (count < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), SLIDE_MS);
    return () => clearInterval(t);
  }, [count]);

  const ad = count ? ads![index % count] : null;

  useEffect(() => {
    document.title = ad ? `${ad.title} · ${BRAND.name}` : `${BRAND.name} Coffee House`;
  }, [ad]);

  return (
    <div className={`promo ${ad?.description ? 'promo--caption' : ''}`}>
      {ad ? (
        <>
          <img className="promo__bg" key={`bg${ad.id}`} src={ad.image} alt="" aria-hidden />
          <img className="promo__poster promo__fade" key={ad.id} src={ad.image} alt={ad.description ? `${ad.title} : ${ad.description}` : ad.title} />
          {ad.description && <p className="promo__caption promo__fade" key={`c${ad.id}`}>{ad.description}</p>}
          {count > 1 && (
            <div className="promo__dots" aria-hidden>
              {ads!.map((a, i) => <span key={a.id} className={i === index % count ? 'on' : ''} />)}
            </div>
          )}
          {/* Précharge les autres affiches pour un passage sans attente */}
          {ads!.filter((a) => a.id !== ad.id).map((a) => <link key={a.id} rel="preload" as="image" href={a.image} />)}
        </>
      ) : (
        ads && (
          <div className="promo__empty">
            <img src="/brand/logo.png" alt={`${BRAND.name} Coffee House`} />
            <p>La pub de la semaine arrive bientôt…</p>
          </div>
        )
      )}
      <button className="tv__fullscreen" onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Plein écran">⛶</button>
    </div>
  );
}
