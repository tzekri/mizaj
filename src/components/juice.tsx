// Composeur de smoothies : aperçu du verre (mélange aux couleurs des fruits) et ticket à présenter en caisse.

import { useEffect, useId, useState } from 'react';
import QRCode from 'qrcode';
import { fmtDateTime, type JuiceIngredient, type JuiceOrder, type JuiceSize } from '../api';

/** Idées de départ (codes des ingrédients de départ ; ignorées si un ingrédient a été retiré). */
export const IDEAS: { name: string; size: JuiceSize; codes: string[] }[] = [
  { name: 'Réveil vitaminé', size: 'S33', codes: ['orange', 'mangue', 'gingembre'] },
  { name: 'Douceur tropicale', size: 'S50', codes: ['lait-amande', 'mangue', 'banane'] },
  { name: 'Avocat royal', size: 'S50', codes: ['yaourt', 'avocat', 'amandes', 'miel'] },
  { name: 'Fraîcheur menthe', size: 'S33', codes: ['yaourt', 'fraise', 'menthe'] },
  // Smoothies célèbres
  { name: 'Fraise-Banane', size: 'S33', codes: ['yaourt', 'fraise', 'banane', 'miel'] },
  { name: 'Lassi Mangue', size: 'S33', codes: ['yaourt', 'mangue', 'miel', 'fleur-oranger'] },
  { name: 'Panaché marocain', size: 'S50', codes: ['lait-amande', 'avocat', 'banane', 'amandes', 'fleur-oranger'] },
  { name: 'Berry Blast', size: 'S33', codes: ['yaourt', 'fruits-rouges', 'banane', 'miel'] },
  { name: 'Green Détox', size: 'S33', codes: ['lait-amande', 'kiwi', 'avocat', 'menthe', 'citron-vert'] },
  { name: 'Sunrise Tropical', size: 'S33', codes: ['orange', 'mangue', 'fraise'] },
  { name: 'Vitamine C', size: 'S33', codes: ['orange', 'kiwi', 'fraise', 'gingembre'] },
  { name: 'Dattes & Amandes', size: 'S50', codes: ['lait-amande', 'dattes', 'banane', 'amandes', 'miel'] },
  { name: 'Choco-Banane', size: 'S33', codes: ['lait-amande', 'banane', 'cacao', 'miel'] },
  { name: 'Peanut Butter Banana', size: 'S50', codes: ['lait-amande', 'banane', 'beurre-cacahuete', 'miel'] },
  { name: 'Petit-déj’ Avoine', size: 'S50', codes: ['yaourt', 'banane', 'fruits-rouges', 'avoine', 'miel'] },
  // Pas « Piña Colada » : c'est un cocktail du menu, à un autre prix
  { name: 'Tropical Ananas', size: 'S33', codes: ['lait-amande', 'ananas', 'banane', 'citron-vert'] },
];

/**
 * Verre stylisé : smoothie mixé, en dégradé de la base (en bas) vers les fruits (en haut), avec un dessus crémeux ;
 * les extras apparaissent en garniture (feuilles, zeste…) au-dessus.
 */
export function JuiceGlass({ items, size = 'S33', label }: { items: JuiceIngredient[]; size?: 'S33' | 'S50'; label?: string }) {
  const base = items.find((i) => i.category === 'BASE');
  const fruits = items.filter((i) => i.category === 'FRUIT');
  const extras = items.filter((i) => i.category === 'EXTRA');
  const top = size === 'S50' ? 46 : 70; // niveau du smoothie (plus haut dans le grand format)
  // Couleurs du mélange, du bas vers le haut : la base, puis les fruits qui se fondent dedans
  const colors = base ? [base.color, ...fruits.map((f) => f.color)] : [];
  const id = `glass-${useId().replace(/:/g, '')}`;
  return (
    <svg className="juice-glass" viewBox="0 0 220 300" role="img" aria-label={label ? `Aperçu : ${label}` : 'Verre vide : choisissez une base'}>
      <defs>
        <clipPath id={id}>
          <path d="M40 24 L180 24 L164 272 Q162 286 148 286 L72 286 Q58 286 56 272 Z" />
        </clipPath>
        <linearGradient id={`${id}-mix`} x1="0" y1="1" x2="0" y2="0">
          {colors.map((c, i) => (
            <stop key={i} offset={colors.length === 1 ? 0 : (i / (colors.length - 1)) * 0.8 + 0.1} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect x="0" y="0" width="220" height="300" fill="#f7f2ea" />
        {colors.length > 0 && (
          <>
            <rect className="juice-glass__layer" x="0" y={top} width="220" height={300 - top} fill={`url(#${id}-mix)`} />
            {/* Dessus crémeux du smoothie */}
            <path
              d={`M0 ${top + 4} Q28 ${top - 8} 55 ${top + 2} T110 ${top + 2} T165 ${top + 2} T220 ${top + 2} L220 ${top + 16} L0 ${top + 16} Z`}
              fill="#fff"
              opacity="0.4"
            />
          </>
        )}
        <rect x="0" y="0" width="220" height="300" fill={`url(#${id}-shine)`} />
      </g>
      <path d="M40 24 L180 24 L164 272 Q162 286 148 286 L72 286 Q58 286 56 272 Z" fill="none" stroke="#c9bfb1" strokeWidth="3" />
      {/* Paille */}
      <path d="M128 8 L150 4 L136 150" fill="none" stroke="#031826" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
      {/* Garnitures (extras) */}
      {extras.map((e, i) => (
        <g key={e.code} transform={`translate(${62 + i * 34} ${top - 14})`}>
          <path d="M0 10 Q10 -6 22 4 Q12 18 0 10 Z" fill={e.color} stroke="#fff" strokeWidth="1.5" />
        </g>
      ))}
    </svg>
  );
}

/** Vignette ronde d'un ingrédient : sa photo, ou une pastille de sa couleur à défaut. */
export function IngredientThumb({ item, size = 40 }: { item: JuiceIngredient; size?: number }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size, background: item.color };
  return item.image && !broken ? (
    <img className="thumb" src={item.image} alt="" style={style} loading="lazy" onError={() => setBroken(true)} />
  ) : (
    <i className="thumb" style={style} aria-hidden />
  );
}

const STATUS: Record<JuiceOrder['status'], string> = {
  PENDING: 'À présenter en caisse',
  SERVED: 'Servi',
  EXPIRED: 'Code expiré',
};

/** Ticket du smoothie : code lisible + QR, à montrer au barista. */
export function JuiceTicket({ order }: { order: JuiceOrder }) {
  const [qr, setQr] = useState('');
  useEffect(() => {
    QRCode.toDataURL(order.qr, { width: 360, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0a1628', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [order.qr]);
  return (
    <div className={`juice-ticket juice-ticket--${order.status.toLowerCase()}`}>
      <div className="juice-ticket__head">
        <strong>{order.recipe.name || 'Mon smoothie Kidima'}</strong>
        <span className={`badge ${order.status === 'PENDING' ? 'badge--active' : 'badge--empty'}`}>{STATUS[order.status]}</span>
      </div>
      <div className="juice-ticket__body">
        {qr && <img className="juice-ticket__qr" src={qr} alt={`QR du smoothie ${order.code}`} />}
        <div>
          <span className="juice-ticket__label">Code smoothie</span>
          <span className="juice-ticket__code">{order.code.slice(0, 3)} {order.code.slice(3)}</span>
          <span className="juice-ticket__thumbs" aria-hidden>
            {order.recipe.ingredients.map((i) => <IngredientThumb key={i.code} item={i} size={30} />)}
          </span>
          <p>{order.recipe.label}</p>
          <p>
            {order.recipe.sizeLabel} · <b>{order.recipe.price} DH</b> à régler en caisse
          </p>
          {order.status === 'PENDING' && <small>Valable jusqu’au {fmtDateTime(order.expiresAt)}</small>}
        </div>
      </div>
    </div>
  );
}
