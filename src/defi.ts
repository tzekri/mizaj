/** Identifiant fixe de l'écran géant du Défi d'un coffee shop (QR code stable), ex. « FARAHSALAMTV ». */
export const screenIdOf = (shop: string) => `${shop.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toUpperCase()}TV`.slice(0, 16);

/** Lien de l'écran géant d'un coffee shop : identifiant fixe et boutique (pubs et comptage). */
export const tvLink = (shop: string) => `/defi/ecran?id=${screenIdOf(shop)}&boutique=${encodeURIComponent(shop)}`;

/** Lien pour jouer au Défi sur l'écran géant d'un coffee shop : le téléphone devient la manette. */
export const playLink = (shop: string) => `/defi?ecran=${screenIdOf(shop)}`;
