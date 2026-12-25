// Contenu du site — coordonnées fictives, à remplacer par les vraies.

/** Partie franchise (page, liens, encart d'accueil) : masquée pour le moment, passer à true pour la réafficher. */
export const FRANCHISE_ENABLED = false;

/**
 * Abonnements : masqués pour le moment (menu, accueil, Ma carte, TV, ventes au comptoir). Les abonnements déjà en cours
 * restent utilisables jusqu'à leur fin. Passer à true pour les remettre ; /abonnement mène à la carte de fidélité.
 */
export const SUBSCRIPTION_ENABLED = false;

/** Adresse officielle du site : celle des liens partagés et des QR codes. */
export const SITE_URL = 'https://kidima.ma';

export const BRAND = {
  name: 'Kidima',
  tagline: 'Le café à la marocaine',
  /** Devise de la marque en darija (« bass bass, a ki dima »), jeu de mots avec Kidima. */
  slogan: 'بس بس ا كي ديما',
  since: 2024,
  phone: '+212 6 61 93 84 33',
  whatsapp: '212661938433',
  email: 'kidimacoffee@gmail.com',
  instagram: 'https://www.instagram.com/kidimacoffee',
  facebook: 'https://www.facebook.com/kidima',
  tiktok: 'https://www.tiktok.com/@kidima',
};

// Photos Unsplash (licence libre), référencées par identifiant.
/** Photo Unsplash par identifiant ; une adresse locale (« /shops/… ») ou complète est rendue telle quelle. */
export const img = (id: string, w = 1200) =>
  id.startsWith('/') || id.startsWith('http') ? id : `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const PHOTOS = {
  heroBeans: '1789700736833-9ae7f8ee71cd',
  beansTamper: '1789314187992-63ad3e090d3c',
  roaster: '1777383505374-3c8d2afcac4d',
  smokeCup: '1764361276489-79b17d9a8782',
  latteDark: '1770494347735-4a6b50086124',
  espressoPour: '1786431851384-b3ebeffe7946',
  chemex: '1761393877623-4412d7060ba4',
  extraction: '1782672473485-106941f087d9',
  machine: '1637029567716-6c6775c341e5',
  roasterVintage: '1511537190424-bbbab87ac5eb',
  barDark: '1709548145082-04d0cde481d4',
  barGreen: '1728761390316-935ffeb3fbcc',
  barMinimal: '1745878134951-65bde84348f7',
  icedPour: '1592663527359-cf6642f54cff',
};

export const SHOPS = [
  // addressAr : l'adresse en arabe, affichée sous l'adresse en français.
  // name : aussi enregistré sur les comptes barista et l'historique, et donne l'identifiant de l'écran TV du Défi (« OULFATV »).
  { name: 'Oulfa', address: 'Abraj Al Azhar', addressAr: 'أبراج الأزهر', city: 'Casablanca', hours: '8h00 – 22h00', photo: '/shops/oulfa.jpg' },
];

// Le menu (catégories, produits, prix) est géré dans l'administration : voir src/menu.ts et /api/public/menu.
