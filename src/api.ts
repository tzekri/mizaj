// Client de l'API Spring Boot (même domaine en production, proxy Vite en développement).

export type Status = 'NONE' | 'ACTIVE' | 'EMPTY' | 'EXPIRED';
export type Plan = {
  code: string;
  name: string;
  description?: string;
  price: number;
  drinks: number;
  days: number;
  unit: string;
  unitPlural: string;
  active: boolean;
};
export type PlanInput = Omit<Plan, 'code'>;

/**
 * Carte de fidélité : stamps tampons sur goal (une boisson achetée = un tampon), puis une boisson offerte ;
 * rewards : boissons offertes à servir ; undoableEventId : dernière opération annulable (barista).
 */
export type Loyalty = {
  stamps: number;
  goal: number;
  rewards: number;
  lastAt?: string;
  undoableEventId?: number;
  /** Tampons posés aujourd'hui (côté barista) ; maxPerDay : limite par jour et par client. */
  stampsToday: number;
  maxPerDay: number;
};

export type Card = {
  firstName?: string;
  phone: string;
  qrToken: string;
  status: Status;
  drinksLeft: number;
  drinksTotal: number;
  activatedAt?: string;
  expiresAt?: string;
  plan: Plan;
  history: { at: string; shop?: string }[];
  /** Boissons servies aujourd'hui ; maxPerDay : limite par jour (0 = sans limite). */
  drinksToday: number;
  maxPerDay: number;
  loyalty: Loyalty;
};

export type OtpStart = {
  phone: string;
  newAccount: boolean;
  expiresInSeconds: number;
  resendInSeconds: number;
  channel: 'whatsapp' | 'sms';
  smsAvailable: boolean;
};

export type StaffRole = 'BARISTA' | 'ADMIN';
export type StaffSession = { token: string; name: string; role: StaffRole; shop?: string };

export type StaffCard = {
  customerId: number;
  firstName?: string;
  phone: string;
  status: Status;
  drinksLeft: number;
  drinksTotal: number;
  activatedAt?: string;
  expiresAt?: string;
  lastRedemptionAt?: string;
  undoableRedemptionId?: number;
  memberSince: string;
  plan: Plan;
  preferredPlan: Plan;
  /** Boissons servies aujourd'hui ; maxPerDay : limite par jour (0 = sans limite). */
  drinksToday: number;
  maxPerDay: number;
  loyalty: Loyalty;
};

/** stamps : tampons de fidélité posés aujourd'hui ; rewards : boissons offertes servies. */
export type Today = { shop?: string; redemptions: number; activations: number; stamps: number; rewards: number };
export type Stats = {
  customers: number;
  activeSubscriptions: number;
  revenueThisMonth: number;
  activationsThisMonth: number;
  redemptionsToday: number;
  redemptionsThisMonth: number;
};
export type Subscriber = {
  customerId: number;
  firstName?: string;
  phone: string;
  planName?: string;
  status: Status;
  drinksLeft: number;
  expiresAt: string;
};
export type StaffMember = { id: number; fullName: string; email: string; role: StaffRole; shop?: string; active: boolean };

export type DashboardKpis = {
  revenue: number;
  activations: number;
  firstActivations: number;
  renewals: number;
  redemptions: number;
  newCustomers: number;
  activeNow: number;
  /** Absent (null) quand aucun abonnement n'est arrivé à échéance sur la période. */
  consumptionRate?: number | null;
  renewalRate?: number | null;
  redemptionsPerDay: number;
};

/** Tableau de bord fidélité : voir LoyaltyDtos côté serveur. */
export type LoyaltyKpis = {
  stamps: number;
  rewards: number;
  newCards: number;
  customers: number;
  returning: number;
  returnRate: number | null;
  totalCards: number;
  activeCards: number;
};
export type LoyalCustomer = {
  customerId: number;
  firstName?: string;
  phone: string;
  totalStamps: number;
  visits: number;
  stamps: number;
  rewards: number;
  lastVisit: string;
  push: boolean;
};
/** Journal des tampons d'une journée ; les totaux ne comptent pas les opérations annulées. */
export type StampLog = {
  date: string;
  goal: number;
  stamps: number;
  rewards: number;
  customers: number;
  entries: {
    id: number;
    at: string;
    firstName?: string;
    phone: string;
    stamps: number;
    /** Boisson offerte servie (sinon : tampons ajoutés). */
    reward: boolean;
    /** Tampons sur la carte juste après ; completed : la carte a été complétée. */
    cardAfter: number;
    completed: boolean;
    staff: string;
    shop?: string;
    cancelled: boolean;
  }[];
};
export type LoyaltyStats = {
  from: string;
  to: string;
  shop?: string;
  goal: number;
  remindAfterDays: number;
  kpis: LoyaltyKpis;
  previous: LoyaltyKpis;
  daily: { date: string; stamps: number; rewards: number }[];
  top: LoyalCustomer[];
  toRemind: LoyalCustomer[];
};

export type DashboardData = {
  from: string;
  to: string;
  shop?: string;
  shops: string[];
  kpis: DashboardKpis;
  previous: DashboardKpis;
  daily: { date: string; redemptions: number; activations: number; revenue: number }[];
  monthly: { month: string; revenue: number; revenueByPlan: Record<string, number> }[];
  plans: { code: string; name: string; price: number; activeNow: number; activations: number; revenue: number; redemptions: number; consumptionRate?: number | null }[];
  shopStats: { shop: string; redemptions: number; activations: number; revenue: number }[];
  heatmap: number[][];
  followUp: { customerId: number; firstName?: string; phone: string; planName?: string; drinksLeft: number; drinksTotal: number; expiresAt: string; reason: 'EXPIRING' | 'LOW' }[];
  topCustomers: { customerId: number; firstName?: string; phone: string; planName?: string; redemptions: number }[];
};

// --- Partenaires (pubs sur l'écran géant) ---

/** Pub diffusée sur la TV. image : adresse de l'image, ou absente. */
export type Ad = { id: number; name: string; offer: string; details?: string; image?: string };
/** Partenaire vu par l'administrateur. shops vide : tous les coffee shops ; live : diffusé aujourd'hui. */
export type Partner = {
  id: number;
  name: string;
  offer: string;
  details?: string;
  shops: string[];
  startsOn?: string;
  endsOn?: string;
  active: boolean;
  live: boolean;
  image?: string;
  shownToday: number;
  shown30: number;
  shownTotal: number;
};
/** image : undefined garde l'image actuelle, '' la retire, sinon « data URL ». */
export type PartnerInput = {
  name: string;
  offer: string;
  details?: string;
  shops: string[];
  startsOn?: string | null;
  endsOn?: string | null;
  active: boolean;
  image?: string;
};

/** Tombola : tickets firstTicket à lastTicket ; numbers : numéros tirés dans l'ordre, le dernier est le gagnant actuel. */
export type Raffle = { id: number; prize: string; firstTicket: number; lastTicket: number; createdAt: string; numbers: number[] };

// --- Pub de la semaine (page /promo) ---

/** images : les photos du produit, dans l'ordre, à faire défiler. */
export type WeeklyAdPublic = { id: number; title: string; description?: string; images: string[]; endsOn: string };
/** status : CURRENT (affichée, défile avec les autres pubs en cours), SCHEDULED, ENDED, PAUSED, NO_IMAGE. */
export type WeeklyAd = {
  id: number;
  title: string;
  description?: string;
  startsOn: string;
  endsOn: string;
  active: boolean;
  status: 'CURRENT' | 'SCHEDULED' | 'ENDED' | 'PAUSED' | 'NO_IMAGE';
  image?: string;
  photos: { id: number; url: string }[];
};
/** photos : toutes les photos dans l'ordre d'affichage, déjà enregistrées (id) ou nouvelles (data : « data URL »). */
export type WeeklyAdInput = { title: string; description?: string; startsOn: string; endsOn: string; active: boolean; photos: { id?: number; data?: string }[] };

// --- Défi « 10 secondes » ---

export type ChronoInfo = { enabled: boolean; prize: string; attemptsPerDay: number; remaining: number; validityDays: number };
export type ChronoPrize = {
  code: string;
  /** Contenu du QR code (« KIDIMA-GAIN:CODE ») */
  qr: string;
  label: string;
  elapsedMs: number;
  createdAt: string;
  expiresAt: string;
  status: 'PENDING' | 'REDEEMED' | 'EXPIRED';
  redeemedAt?: string;
  shop?: string;
};
export type ChronoStop = { elapsedMs: number; win: boolean; prize?: ChronoPrize; remaining: number };
/** attemptsPerDay : essais par jour et par téléphone, 0 = illimité (tests). */
export type ChronoSettings = { enabled: boolean; prize: string; validityDays: number; maxWinnersPerDay: number; attemptsPerDay: number };
/** Gagnant vu par l'administrateur. */
export type ChronoWinner = {
  code: string;
  label: string;
  elapsedMs: number;
  createdAt: string;
  expiresAt: string;
  status: 'PENDING' | 'REDEEMED' | 'EXPIRED';
  redeemedAt?: string;
  shop?: string;
  redeemedBy?: string;
};
/** Tableau d'honneur public (sans les codes des bons). */
export type HonourBoard = { total30: number; recent: { elapsedMs: number; createdAt: string }[] };
export type ChronoStats = { attemptsToday: number; winnersToday: number; redeemedToday: number; attempts30: number; winners30: number; redeemed30: number };

// --- Composeur de smoothies (« juice » dans le code) ---

export type JuiceCategory = 'BASE' | 'FRUIT' | 'EXTRA';
export type JuiceSize = 'S33' | 'S50';
export type JuiceIngredient = {
  code: string;
  name: string;
  category: JuiceCategory;
  price: number;
  color: string;
  /** Photo (URL) ; absente → pastille de couleur. */
  image?: string;
  available: boolean;
};
export type JuiceCatalog = {
  ingredients: JuiceIngredient[];
  sizes: { code: JuiceSize; label: string; basePrice: number; factor: number }[];
  maxFruits: number;
  maxExtras: number;
  /** true : le smoothie coûte le prix du format, quels que soient les fruits (suppléments ignorés). */
  fixedPrice: boolean;
};
export type JuiceRecipe = {
  name?: string;
  size: JuiceSize;
  sizeLabel: string;
  ingredients: JuiceIngredient[];
  label: string;
  price: number;
  available: boolean;
};
export type JuiceOrder = {
  code: string;
  qr: string;
  recipe: JuiceRecipe;
  createdAt: string;
  expiresAt: string;
  status: 'PENDING' | 'SERVED' | 'EXPIRED';
  servedAt?: string;
  shop?: string;
};
export type JuiceFavorite = { id: number; recipe: JuiceRecipe; createdAt: string };
export type RecipeInput = { name?: string; size: JuiceSize; ingredients: string[] };
export type JuiceFormat = JuiceCatalog['sizes'][number];

// --- Menu du coffee shop (géré dans l'administration) ---

export type MenuTone = 'CREAM' | 'ACCENT' | 'DARK';
export type MenuItem = {
  id: number;
  categoryId: number;
  name: string;
  description?: string;
  price: number;
  /** 1 à 5 (cafés) */
  intensity?: number;
  volume?: string;
  /** Identifiant Unsplash ou adresse https */
  photo: string;
  /** Mis en avant dans « Produits populaires » (accueil) */
  featured: boolean;
  tag?: string;
  available: boolean;
  /** Second prix (grand format, autre variante) ; priceLabels : noms des deux prix, « S|L ». */
  price2?: number | null;
  priceLabels?: string | null;
  /** Au choix pour la boisson offerte de la carte de fidélité */
  loyaltyReward: boolean;
};
export type MenuCategory = {
  id: number;
  slug: string;
  light: string;
  bold: string;
  arabic?: string;
  tone: MenuTone;
  photo: string;
  visible: boolean;
  items: MenuItem[];
};
export type MenuItemInput = Omit<MenuItem, 'id'>;
export type MenuCategoryInput = Omit<MenuCategory, 'id' | 'slug' | 'items'>;

export type JuiceStats = { served: number; revenue: number; created: number; topMixes: { label: string; sizeLabel: string; count: number }[] };

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

// --- Sessions (stockage local, protégé contre un navigateur qui le refuse) ---

const CUSTOMER_KEY = 'mizaje.customer';
const STAFF_KEY = 'mizaje.staff';

function read(key: string): string | null {
  try {
    // Sessions ouvertes des premières versions (ancien nom « Mizaj ») (« mizaj.customer », « mizaj.staff ») : reprises une fois
    const legacy = key.replace(/^mizaje\./, 'mizaj.');
    const old = localStorage.getItem(legacy);
    if (old !== null && localStorage.getItem(key) === null) {
      localStorage.setItem(key, old);
      localStorage.removeItem(legacy);
    }
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* navigation privée : la session ne survivra pas au rechargement */
  }
}

export const customerToken = {
  get: () => read(CUSTOMER_KEY),
  set: (t: string | null) => write(CUSTOMER_KEY, t),
};

export const staffSession = {
  get: (): StaffSession | null => {
    const raw = read(STAFF_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StaffSession;
    } catch {
      return null;
    }
  },
  set: (s: StaffSession | null) => write(STAFF_KEY, s ? JSON.stringify(s) : null),
};

// --- Requêtes ---

/** Évènement émis quand le serveur refuse la connexion du personnel. */
export const STAFF_EXPIRED = 'kidima:staff-expired';

async function request<T>(method: string, path: string, body?: unknown, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'Connexion impossible. Vérifiez votre réseau et réessayez.');
  }
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = res.status === 204 || !isJson ? null : await res.json().catch(() => null);
  // Réponse non JSON (ex. page HTML d'un hébergement sans backend) : service indisponible, pas un plantage.
  if (res.ok && res.status !== 204 && data === null) {
    throw new ApiError(503, 'Le service d’abonnement est momentanément indisponible. Réessayez dans quelques instants.');
  }
  if (!res.ok) {
    // Connexion du personnel expirée (12 h) : l'espace barista revient à l'écran de connexion, quel que soit l'onglet
    if (res.status === 401 && token && token === staffSession.get()?.token) window.dispatchEvent(new Event(STAFF_EXPIRED));
    const message =
      data?.message ??
      (res.status === 401 ? 'Session expirée, reconnectez-vous.' : res.status === 403 ? 'Accès refusé.' : 'Erreur, réessayez.');
    throw new ApiError(res.status, message, data?.code);
  }
  return data as T;
}

export const api = {
  plans: () => request<Plan[]>('GET', '/api/public/plans'),
  /** verification=false : inscription directe sans code (Twilio non configuré). */
  config: () => request<{ verification: boolean; maxPerDay: number }>('GET', '/api/public/config'),
  signup: (phone: string, firstName?: string, planCode?: string) =>
    request<{ token: string; card: Card }>('POST', '/api/public/signup', { phone, firstName, planCode }),
  otpStart: (phone: string, firstName?: string, planCode?: string, channel?: 'whatsapp' | 'sms') =>
    request<OtpStart>('POST', '/api/public/otp/start', { phone, firstName, planCode, channel }),
  otpVerify: (phone: string, code: string) =>
    request<{ token: string; card: Card }>('POST', '/api/public/otp/verify', { phone, code }),

  me: () => request<Card>('GET', '/api/me', undefined, customerToken.get()),
  rotateQr: () => request<Card>('POST', '/api/me/qr/rotate', undefined, customerToken.get()),
  pushKey: () => request<{ publicKey: string }>('GET', '/api/public/push/key'),
  pushSubscribe: (endpoint: string, p256dh: string, auth: string) =>
    request<{ subscribed: boolean }>('POST', '/api/me/push', { endpoint, p256dh, auth }, customerToken.get()),
  pushUnsubscribe: (endpoint: string) =>
    request<{ subscribed: boolean }>('POST', '/api/me/push/remove', { endpoint }, customerToken.get()),
  pushStatus: (endpoint: string) =>
    request<{ subscribed: boolean }>('POST', '/api/me/push/status', { endpoint }, customerToken.get()),
  pushAudience: () => request<{ customers: number; devices: number }>('GET', '/api/admin/push', undefined, staffSession.get()?.token),
  pushBroadcast: (title: string, body: string, url: string) =>
    request<{ devices: number }>('POST', '/api/admin/push/broadcast', { title, body, url }, staffSession.get()?.token),
  updateProfile: (p: { firstName?: string; planCode?: string }) => request<Card>('PATCH', '/api/me', p, customerToken.get()),

  staffLogin: (email: string, password: string) => request<StaffSession>('POST', '/api/auth/staff/login', { email, password }),
  scan: (token: string) => request<StaffCard>('POST', '/api/staff/scan', { token }, staffSession.get()?.token),
  lookup: (phone: string) =>
    request<StaffCard>('GET', `/api/staff/lookup?phone=${encodeURIComponent(phone)}`, undefined, staffSession.get()?.token),
  redeem: (id: number, force = false) =>
    request<StaffCard>('POST', `/api/staff/customers/${id}/redeem`, { force }, staffSession.get()?.token),
  activate: (id: number, planCode: string, confirmReplace = false) =>
    request<StaffCard>('POST', `/api/staff/customers/${id}/activate`, { planCode, confirmReplace }, staffSession.get()?.token),
  undo: (redemptionId: number) =>
    request<StaffCard>('POST', `/api/staff/redemptions/${redemptionId}/undo`, undefined, staffSession.get()?.token),
  recoveryCode: (customerId: number) =>
    request<{ code: string; expiresAt: string }>('POST', `/api/staff/customers/${customerId}/recovery-code`, undefined, staffSession.get()?.token),
  today: () => request<Today>('GET', '/api/staff/today', undefined, staffSession.get()?.token),
  counterSignup: (phone: string, firstName?: string) =>
    request<StaffCard>('POST', '/api/staff/customers', { phone, firstName }, staffSession.get()?.token),
  renameCustomer: (id: number, firstName: string) =>
    request<StaffCard>('POST', `/api/staff/customers/${id}/name`, { firstName }, staffSession.get()?.token),
  stamp: (id: number, count: number, force = false) =>
    request<StaffCard>('POST', `/api/staff/customers/${id}/stamps`, { count, force }, staffSession.get()?.token),
  loyaltyReward: (id: number) =>
    request<StaffCard>('POST', `/api/staff/customers/${id}/loyalty-reward`, undefined, staffSession.get()?.token),
  loyaltyUndo: (eventId: number) =>
    request<StaffCard>('POST', `/api/staff/loyalty/${eventId}/undo`, undefined, staffSession.get()?.token),

  loyaltyRules: () => request<{ maxStampsPerDay: number }>('GET', '/api/admin/loyalty-rules', undefined, staffSession.get()?.token),
  saveLoyaltyRules: (maxStampsPerDay: number) =>
    request<{ maxStampsPerDay: number }>('PUT', '/api/admin/loyalty-rules', { maxStampsPerDay }, staffSession.get()?.token),
  publicLoyaltyRules: () => request<{ goal: number; maxStampsPerDay: number }>('GET', '/api/public/loyalty-rules'),
  subscriptionRules: () => request<{ maxPerDay: number }>('GET', '/api/admin/subscription-rules', undefined, staffSession.get()?.token),
  saveSubscriptionRules: (maxPerDay: number) =>
    request<{ maxPerDay: number }>('PUT', '/api/admin/subscription-rules', { maxPerDay }, staffSession.get()?.token),
  adminPlans: () => request<Plan[]>('GET', '/api/admin/plans', undefined, staffSession.get()?.token),
  createPlan: (p: PlanInput) => request<Plan>('POST', '/api/admin/plans', p, staffSession.get()?.token),
  updatePlan: (code: string, p: PlanInput) => request<Plan>('PUT', `/api/admin/plans/${code}`, p, staffSession.get()?.token),
  dashboard: (from: string, to: string, shop?: string) =>
    request<DashboardData>(
      'GET',
      `/api/admin/dashboard?from=${from}&to=${to}${shop ? `&shop=${encodeURIComponent(shop)}` : ''}`,
      undefined,
      staffSession.get()?.token,
    ),
  loyaltyStats: (from: string, to: string, shop?: string) =>
    request<LoyaltyStats>(
      'GET',
      `/api/admin/loyalty?from=${from}&to=${to}${shop ? `&shop=${encodeURIComponent(shop)}` : ''}`,
      undefined,
      staffSession.get()?.token,
    ),
  stampLog: (date: string) => request<StampLog>('GET', `/api/admin/loyalty/log?date=${date}`, undefined, staffSession.get()?.token),
  loyaltyRemind: (customerId: number) =>
    request<{ devices: number }>('POST', `/api/admin/loyalty/${customerId}/remind`, undefined, staffSession.get()?.token),
  /** Télécharge un export CSV (le jeton est envoyé dans l'en-tête, pas dans l'URL). */
  downloadCsv: async (kind: 'consommations' | 'abonnements', from: string, to: string, shop?: string) => {
    const query = kind === 'consommations' ? `?from=${from}&to=${to}${shop ? `&shop=${encodeURIComponent(shop)}` : ''}` : '';
    const res = await fetch(`/api/admin/export/${kind}.csv${query}`, {
      headers: { Authorization: `Bearer ${staffSession.get()?.token ?? ''}` },
    });
    if (!res.ok) throw new ApiError(res.status, res.status === 401 ? 'Session expirée, reconnectez-vous.' : 'Export impossible.');
    const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `kidima-${kind}.csv`;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
  juiceCatalog: () => request<JuiceCatalog>('GET', '/api/public/juice'),
  /** Abonné connecté : la commande est rattachée à son compte ; sinon commande anonyme. */
  juiceOrder: (r: RecipeInput) =>
    customerToken.get()
      ? request<JuiceOrder>('POST', '/api/me/juices/order', r, customerToken.get())
      : request<JuiceOrder>('POST', '/api/public/juice/orders', r),
  juiceFavorites: () => request<JuiceFavorite[]>('GET', '/api/me/juices', undefined, customerToken.get()),
  addJuiceFavorite: (r: RecipeInput) => request<JuiceFavorite>('POST', '/api/me/juices', r, customerToken.get()),
  deleteJuiceFavorite: (id: number) => request<null>('DELETE', `/api/me/juices/${id}`, undefined, customerToken.get()),
  orderJuiceFavorite: (id: number) => request<JuiceOrder>('POST', `/api/me/juices/${id}/order`, undefined, customerToken.get()),
  juiceScan: (code: string) => request<JuiceOrder>('POST', '/api/staff/juice/scan', { code }, staffSession.get()?.token),
  juiceServe: (code: string) => request<JuiceOrder>('POST', `/api/staff/juice/${encodeURIComponent(code)}/serve`, undefined, staffSession.get()?.token),
  juiceIngredients: () => request<JuiceIngredient[]>('GET', '/api/admin/juice/ingredients', undefined, staffSession.get()?.token),
  saveJuiceIngredient: (i: Omit<JuiceIngredient, 'code'>, code?: string) =>
    code
      ? request<JuiceIngredient>('PUT', `/api/admin/juice/ingredients/${code}`, i, staffSession.get()?.token)
      : request<JuiceIngredient>('POST', '/api/admin/juice/ingredients', i, staffSession.get()?.token),
  juiceFormats: () => request<JuiceFormat[]>('GET', '/api/admin/juice/formats', undefined, staffSession.get()?.token),
  saveJuiceFormat: (size: JuiceSize, f: { basePrice: number; factor: number }) =>
    request<JuiceFormat[]>('PUT', `/api/admin/juice/formats/${size}`, f, staffSession.get()?.token),
  juicePricing: () => request<{ fixed: boolean }>('GET', '/api/admin/juice/pricing', undefined, staffSession.get()?.token),
  setJuicePricing: (fixed: boolean) => request<{ fixed: boolean }>('PUT', '/api/admin/juice/pricing', { fixed }, staffSession.get()?.token),
  menu: () => request<MenuCategory[]>('GET', '/api/public/menu'),
  adminMenu: () => request<MenuCategory[]>('GET', '/api/admin/menu', undefined, staffSession.get()?.token),
  saveMenuCategory: (c: MenuCategoryInput, id?: number) =>
    id
      ? request<MenuCategory>('PUT', `/api/admin/menu/categories/${id}`, c, staffSession.get()?.token)
      : request<MenuCategory>('POST', '/api/admin/menu/categories', c, staffSession.get()?.token),
  moveMenuCategory: (id: number, direction: 'up' | 'down') =>
    request<void>('POST', `/api/admin/menu/categories/${id}/move`, { direction }, staffSession.get()?.token),
  deleteMenuCategory: (id: number) => request<void>('DELETE', `/api/admin/menu/categories/${id}`, undefined, staffSession.get()?.token),
  saveMenuItem: (i: MenuItemInput, id?: number) =>
    id
      ? request<MenuItem>('PUT', `/api/admin/menu/items/${id}`, i, staffSession.get()?.token)
      : request<MenuItem>('POST', '/api/admin/menu/items', i, staffSession.get()?.token),
  moveMenuItem: (id: number, direction: 'up' | 'down') =>
    request<void>('POST', `/api/admin/menu/items/${id}/move`, { direction }, staffSession.get()?.token),
  deleteMenuItem: (id: number) => request<void>('DELETE', `/api/admin/menu/items/${id}`, undefined, staffSession.get()?.token),
  juiceStats: (from: string, to: string) =>
    request<JuiceStats>('GET', `/api/admin/juice/stats?from=${from}&to=${to}`, undefined, staffSession.get()?.token),
  stats: () => request<Stats>('GET', '/api/admin/stats', undefined, staffSession.get()?.token),
  subscribers: () => request<Subscriber[]>('GET', '/api/admin/subscribers', undefined, staffSession.get()?.token),
  staff: () => request<StaffMember[]>('GET', '/api/admin/staff', undefined, staffSession.get()?.token),
  createStaff: (s: { fullName: string; email: string; password: string; role: StaffRole; shop?: string }) =>
    request<StaffMember>('POST', '/api/admin/staff', s, staffSession.get()?.token),
  setStaffActive: (id: number, value: boolean) =>
    request<StaffMember>('POST', `/api/admin/staff/${id}/active?value=${value}`, undefined, staffSession.get()?.token),
  chronoInfo: (device: string) => request<ChronoInfo>('GET', `/api/public/chrono?device=${encodeURIComponent(device)}`),
  /** screen : écran géant sur lequel jouer (le téléphone sert de manette). */
  chronoStart: (device: string, screen?: string) =>
    request<{ token: string; remaining: number }>('POST', '/api/public/chrono/start', { device, screen }),
  /** latencyMs : sur écran géant, trajet réseau du téléphone (déduit par le serveur). */
  chronoStop: (token: string, elapsedMs: number, latencyMs?: number) =>
    request<ChronoStop>('POST', '/api/public/chrono/stop', { token, elapsedMs, latencyMs }),
  chronoPing: () => request<{ serverTime: number }>('GET', '/api/public/chrono/ping'),
  chronoScan: (code: string) => request<ChronoPrize>('POST', '/api/staff/chrono/scan', { code }, staffSession.get()?.token),
  chronoRedeem: (code: string) =>
    request<ChronoPrize>('POST', `/api/staff/chrono/${encodeURIComponent(code)}/redeem`, undefined, staffSession.get()?.token),
  chronoSettings: () => request<ChronoSettings>('GET', '/api/admin/chrono', undefined, staffSession.get()?.token),
  saveChronoSettings: (s: ChronoSettings) => request<ChronoSettings>('PUT', '/api/admin/chrono', s, staffSession.get()?.token),
  weeklyAd: () => request<WeeklyAdPublic | null>('GET', '/api/public/weekly-ad'),
  weeklyAdsNow: () => request<WeeklyAdPublic[]>('GET', '/api/public/weekly-ads'),
  raffles: () => request<Raffle[]>('GET', '/api/admin/raffles', undefined, staffSession.get()?.token),
  createRaffle: (r: { prize: string; tickets: number; firstTicket: number }) =>
    request<Raffle>('POST', '/api/admin/raffles', r, staffSession.get()?.token),
  drawRaffle: (id: number) => request<Raffle>('POST', `/api/admin/raffles/${id}/draw`, undefined, staffSession.get()?.token),
  deleteRaffle: (id: number) => request<void>('DELETE', `/api/admin/raffles/${id}`, undefined, staffSession.get()?.token),
  weeklyAds: () => request<WeeklyAd[]>('GET', '/api/admin/weekly-ads', undefined, staffSession.get()?.token),
  createWeeklyAd: (a: WeeklyAdInput) => request<WeeklyAd>('POST', '/api/admin/weekly-ads', a, staffSession.get()?.token),
  updateWeeklyAd: (id: number, a: WeeklyAdInput) => request<WeeklyAd>('PUT', `/api/admin/weekly-ads/${id}`, a, staffSession.get()?.token),
  deleteWeeklyAd: (id: number) => request<void>('DELETE', `/api/admin/weekly-ads/${id}`, undefined, staffSession.get()?.token),
  ads: (shop?: string | null) => request<Ad[]>('GET', `/api/public/partners/ads${shop ? `?shop=${encodeURIComponent(shop)}` : ''}`),
  adShown: (id: number, shop: string | null, screen: string) =>
    request<void>('POST', `/api/public/partners/${id}/shown?screen=${encodeURIComponent(screen)}${shop ? `&shop=${encodeURIComponent(shop)}` : ''}`),
  partners: () => request<Partner[]>('GET', '/api/admin/partners', undefined, staffSession.get()?.token),
  createPartner: (p: PartnerInput) => request<Partner>('POST', '/api/admin/partners', p, staffSession.get()?.token),
  updatePartner: (id: number, p: PartnerInput) => request<Partner>('PUT', `/api/admin/partners/${id}`, p, staffSession.get()?.token),
  movePartner: (id: number, direction: 'up' | 'down') =>
    request<void>('POST', `/api/admin/partners/${id}/move`, { direction }, staffSession.get()?.token),
  deletePartner: (id: number) => request<void>('DELETE', `/api/admin/partners/${id}`, undefined, staffSession.get()?.token),
  chronoHonour: () => request<HonourBoard>('GET', '/api/public/chrono/winners'),
  chronoWinners: (days = 30) => request<ChronoWinner[]>('GET', `/api/admin/chrono/winners?days=${days}`, undefined, staffSession.get()?.token),
  chronoStats: () => request<ChronoStats>('GET', '/api/admin/chrono/stats', undefined, staffSession.get()?.token),
};

// --- Affichage ---

const TZ = 'Africa/Casablanca';

export const fmtDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }) : '';

export const fmtDateTime = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ })
    : '';

export const daysLeft = (iso?: string) => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)) : 0);

export const STATUS_LABEL: Record<Status, string> = {
  NONE: 'Sans abonnement',
  ACTIVE: 'Abonnement actif',
  EMPTY: 'Espressos épuisés',
  EXPIRED: 'Abonnement expiré',
};
