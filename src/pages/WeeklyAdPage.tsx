import { useEffect, useState } from 'react';
import { api, type WeeklyAdPublic } from '../api';
import { BRAND } from '../config';

/** Relue toutes les 5 minutes : la pub de la semaine suivante s'affiche toute seule le lundi. */
const REFRESH_MS = 5 * 60_000;
/** Durée de l'affiche d'un produit à photo unique, et de chaque photo d'un produit qui en a plusieurs. */
const SLIDE_MS = 10_000;
const PHOTO_MS = 6_000;

/** Pub de la semaine : toutes les photos des produits en cours, en plein écran, qui défilent l'une après l'autre (TV du coffee shop ou lien partagé). */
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

  // Toutes les photos du premier produit, puis celles du suivant…
  const slides = (ads ?? []).flatMap((ad) => ad.images.map((image) => ({ ad, image, ms: ad.images.length > 1 ? PHOTO_MS : SLIDE_MS })));
  const count = slides.length;
  const slide = count ? slides[index % count] : null;
  const ad = slide?.ad ?? null;
  const ms = slide?.ms ?? SLIDE_MS;
  useEffect(() => {
    if (count < 2) return;
    const t = setTimeout(() => setIndex((index + 1) % count), ms);
    return () => clearTimeout(t);
  }, [count, index, ms]);

  useEffect(() => {
    document.title = ad ? `${ad.title} · ${BRAND.name}` : `${BRAND.name} Coffee House`;
  }, [ad]);

  return (
    <div className={`promo ${ad?.description ? 'promo--caption' : ''}`}>
      {ad && slide ? (
        <>
          <img className="promo__bg" key={`bg${slide.image}`} src={slide.image} alt="" aria-hidden />
          <img className="promo__poster promo__fade" key={slide.image} src={slide.image} alt={ad.description ? `${ad.title} : ${ad.description}` : ad.title} />
          {ad.description && <p className="promo__caption promo__fade" key={`c${ad.id}`}>{ad.description}</p>}
          {count > 1 && (
            <div className="promo__dots" aria-hidden>
              {slides.map((s, i) => <span key={s.image} className={i === index % count ? 'on' : ''} />)}
            </div>
          )}
          {/* Précharge les autres photos pour un passage sans attente */}
          {slides.filter((s) => s !== slide).map((s) => <link key={s.image} rel="preload" as="image" href={s.image} />)}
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
