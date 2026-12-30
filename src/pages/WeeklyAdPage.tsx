import { useEffect, useState } from 'react';
import { api, type WeeklyAdPublic } from '../api';
import { BRAND } from '../config';

/** Relue toutes les 5 minutes : la pub de la semaine suivante s'affiche toute seule le lundi. */
const REFRESH_MS = 5 * 60_000;
/** Durée de l'affiche d'un produit à photo unique, et de chaque photo d'un produit qui en a plusieurs. */
const SLIDE_MS = 10_000;
const PHOTO_MS = 6_000;

/** Largeur / hauteur de l'écran, suivie quand on tourne ou agrandit la fenêtre. */
function useScreenRatio(): number {
  const read = () => window.innerWidth / Math.max(1, window.innerHeight);
  const [ratio, setRatio] = useState(read);
  useEffect(() => {
    const onResize = () => setRatio(read());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return ratio;
}

/** Pub de la semaine : toutes les photos des produits en cours, en plein écran, qui défilent l'une après l'autre (TV du coffee shop ou lien partagé). */
export default function WeeklyAdPage() {
  const [ads, setAds] = useState<WeeklyAdPublic[] | undefined>(undefined);
  const [index, setIndex] = useState(0);
  /** Format (largeur / hauteur) de chaque photo chargée ; 0 : illisible, on la saute. */
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const screen = useScreenRatio();

  useEffect(() => {
    const load = () =>
      api.weeklyAdsNow().then((a) => setAds((old) => (JSON.stringify(old) === JSON.stringify(a) ? old : a ?? []))).catch(() => {});
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  // Toutes les photos du premier produit, puis celles du suivant…
  const all = (ads ?? []).flatMap((ad) => ad.images.map((image) => ({ ad, image, ms: ad.images.length > 1 ? PHOTO_MS : SLIDE_MS })));
  // Une photo n'entre dans le défilement qu'une fois chargée : jamais d'écran vide
  const slides = all.filter((x) => ratios[x.image] > 0);
  const urls = all.map((x) => x.image).join('|');
  useEffect(() => {
    for (const url of urls ? urls.split('|') : []) {
      const img = new Image();
      img.onload = () => setRatios((old) => ({ ...old, [url]: img.naturalWidth / Math.max(1, img.naturalHeight) }));
      img.onerror = () => setRatios((old) => ({ ...old, [url]: 0 }));
      img.src = url;
    }
  }, [urls]);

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

  // Photo au format de l'écran (affiche faite pour la TV) : plein écran. Sinon : photo d'un côté, texte en grand de l'autre.
  const photo = slide ? ratios[slide.image] : 1;
  const full = photo / screen > 0.8 && photo / screen < 1.25;
  const layout = full ? 'promo--full' : screen > 1 ? 'promo--side' : 'promo--stack';
  const dots = count > 1 && (
    <div className="promo__dots" aria-hidden>
      {slides.map((x, i) => <span key={x.image} className={i === index % count ? 'on' : ''} />)}
    </div>
  );

  return (
    <div className={`promo ${ad ? layout : ''}`}>
      {ad && slide ? (
        <>
          <img className="promo__bg" key={`bg${slide.image}`} src={slide.image} alt="" aria-hidden />
          <div className="promo__photo">
            <img className="promo__fade" key={slide.image} src={slide.image} alt={ad.title} />
          </div>
          {full ? (
            <>
              {ad.description && <p className="promo__caption promo__fade" key={`c${ad.id}`} dir="auto">{ad.description}</p>}
              {dots}
            </>
          ) : (
            <div className="promo__text">
              <img className="promo__logo" src="/brand/logo.png" alt={`${BRAND.name} Coffee House`} />
              <div className="promo__fade" key={`t${ad.id}`}>
                <h1 dir="auto" className={ad.title.length > 28 ? 'promo__long' : ''}>{ad.title}</h1>
                {ad.description && <p dir="auto">{ad.description}</p>}
              </div>
              {dots}
            </div>
          )}
        </>
      ) : (
        ads && ads.length === 0 && (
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
