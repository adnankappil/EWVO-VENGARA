export const SHOP_PHOTO_URL = '/assets/aistudio/image_0b1cd265.png';
export const HERO_VIDEO_URL = '/assets/ewvo-hero-bg.mp4';
export const HERO_VIDEO_POSTER_URL = '/assets/ewvo-hero-poster.jpg';
export const ADMIN_PASSCODE = '2100';
export const SITE_STORAGE_KEY = 'ewvo_vengara_site_content_v2';

export type VisualVariant =
  | 'photo-facade'
  | 'photo-ivory-gown'
  | 'photo-crimson-lehenga'
  | 'photo-maroon-display'
  | 'photo-sign-chandelier'
  | 'plate-lehenga-rose'
  | 'plate-gown-champagne'
  | 'plate-nikah-ivory'
  | 'plate-velvet-emerald'
  | 'plate-saree-tissue'
  | 'plate-lehenga-burgundy'
  | 'plate-ornament-choker'
  | 'plate-ornament-haram'
  | 'plate-ornament-polki'
  | 'plate-ornament-mathapatti'
  | 'plate-ornament-jhumka'
  | 'plate-ornament-bangles'
  | 'plate-khaz-royal'
  | 'plate-khaz-zardozi'
  | 'plate-khaz-pearl'
  | 'plate-khaz-heritage';

export interface AlbumItem {
  id: string;
  title: string;
  category: 'Boutique' | 'Bridal' | 'Ornaments' | 'Khaz Makeover';
  season: string;
  description: string;
  /** Optional custom uploaded data URL or external/local image URL */
  imageUrl?: string;
  /** Fallback visual variant from built-in boutique crops/plates */
  visual: VisualVariant;
}

export interface SimpleCatalogItem {
  id: string;
  title: string;
  category: string;
  price: string;
  detail: string;
  /** Optional custom uploaded data URL or external/local image URL */
  imageUrl?: string;
  visual: VisualVariant;
}

export interface MakeoverPackage {
  id: string;
  name: string;
  duration: string;
  price: string;
  note: string;
}

export interface SectionAboutCopy {
  heading: string;
  description: string;
}

export interface SiteContent {
  brandTitle: string;
  brandSubtitle: string;
  /** Optional direct HTTPS or single-slash relative URL for opening screen background video */
  heroVideoUrl?: string;
  aboutUs: {
    heading: string;
    story: string;
    place: string;
    address: string;
    locationLabel: string;
    weekdayHours: string;
    sundayHours: string;
    phone: string;
    mapsUrl: string;
    instagramHandle: string;
  };
  sections: {
    rentals: SectionAboutCopy;
    ornaments: SectionAboutCopy;
    khazMakeover: SectionAboutCopy;
  };
  albums: AlbumItem[];
  rentalItems: SimpleCatalogItem[];
  ornamentItems: SimpleCatalogItem[];
  khazItems: SimpleCatalogItem[];
  makeoverServices: MakeoverPackage[];
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandTitle: 'EWVO',
  brandSubtitle: 'PREMIUM BRIDAL RENTALS',
  aboutUs: {
    heading: 'About Us',
    story:
      'EWVO Vengara is a premium bridal rental showroom located in Vengara Town, Malappuram. Under one roof, we bring curated bridal lehengas and reception gowns, antique and Kundan ornaments, and our signature Khaz Makeover studio tailored to every celebration.',
    place: 'Vengara Town, Malappuram, Kerala 676304',
    address: 'First Floor, A-Frame Glass Arcade, Main Road, Near Vengara Junction',
    locationLabel: '11.0510° N, 75.9786° E · Main Road, Vengara',
    weekdayHours: 'Mon – Sat · 10:00 AM – 8:30 PM',
    sundayHours: 'Sun · 11:00 AM – 7:00 PM',
    phone: 'FOR CONTACT: 90729 50701',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Vengara+Malappuram+Kerala+676304',
    instagramHandle: 'ewvo____',
  },
  sections: {
    rentals: {
      heading: 'Bridal Rentals',
      description:
        'Hand-picked bridal lehengas, cathedral reception gowns, and Malabar Nikah ensembles kept steamed, fitted, and ready for private trials.',
    },
    ornaments: {
      heading: 'Ornaments',
      description:
        'Uncut Kundan chokers, heirloom Kasu mala harams, Polki pearl suites, matha pattis, jhumkas, and color-matched bridal bangle stacks.',
    },
    khazMakeover: {
      heading: 'Khaz Makeover',
      description:
        'Our signature Khaz bridal makeover studio combining HD and airbrush bridal artistry, Nikah soft-glam styling, hijab or double-dupatta draping, and heritage bridal looks coordinated directly with your EWVO outfit and ornaments.',
    },
  },
  albums: [
    {
      id: 'alb-1',
      title: 'The Vengara Glasshouse',
      category: 'Boutique',
      season: 'Showroom',
      description:
        'Our A-frame glass showroom illuminated at dusk, welcoming brides into Vengara’s curated bridal gallery.',
      visual: 'photo-facade',
    },
    {
      id: 'alb-2',
      title: 'Chandelier & Sign',
      category: 'Boutique',
      season: 'Interior',
      description:
        'Warm chandelier lighting framing the golden EWVO sign and bridal display floor.',
      visual: 'photo-sign-chandelier',
    },
    {
      id: 'alb-3',
      title: 'Ivory Crystal Gown',
      category: 'Bridal',
      season: 'Reception',
      description:
        'Hand-beaded ivory cathedral silhouette featured in our main front window.',
      visual: 'photo-ivory-gown',
    },
    {
      id: 'alb-4',
      title: 'Crimson Zari Study',
      category: 'Khaz Makeover',
      season: 'Heritage',
      description:
        'Deep vermilion bridal embroidery finished with antique gold borders and scalloped veils.',
      visual: 'photo-crimson-lehenga',
    },
    {
      id: 'alb-5',
      title: 'Kundan & Kasu Suite',
      category: 'Ornaments',
      season: 'Jewellery',
      description:
        'Coordinated choker, long haram, and jhumka sets matched directly during fittings.',
      visual: 'plate-ornament-choker',
    },
    {
      id: 'alb-6',
      title: 'Nikah Soft-Glam Finish',
      category: 'Khaz Makeover',
      season: 'Studio',
      description:
        'Luminous daylight-ready bridal finish paired cleanly with ivory pearls and modest drapes.',
      visual: 'plate-nikah-ivory',
    },
  ],
  rentalItems: [
    {
      id: 'r-1',
      title: 'Ivory Crystal Cathedral Gown',
      category: 'Gowns',
      price: '₹12,500',
      detail: '3-day rental · Hand-beaded tulle & veil',
      visual: 'photo-ivory-gown',
    },
    {
      id: 'r-2',
      title: 'Crimson Zari Bridal Lehenga',
      category: 'Lehengas',
      price: '₹14,000',
      detail: '3-day rental · Raw silk & double dupatta',
      visual: 'photo-crimson-lehenga',
    },
    {
      id: 'r-3',
      title: 'Maroon Mirror Heritage Lehenga',
      category: 'Lehengas',
      price: '₹15,200',
      detail: '3-day rental · Deep maroon velvet & zari',
      visual: 'photo-maroon-display',
    },
    {
      id: 'r-4',
      title: 'Pearl Ivory Nikah Ensemble',
      category: 'Nikah',
      price: '₹11,500',
      detail: '3-day rental · Tissue organza & odhani',
      visual: 'plate-nikah-ivory',
    },
    {
      id: 'r-5',
      title: 'Champagne Reception Gown',
      category: 'Reception',
      price: '₹10,800',
      detail: '3-day rental · Metallic organza & cape',
      visual: 'plate-gown-champagne',
    },
    {
      id: 'r-6',
      title: 'Emerald Velvet Sangeet Lehenga',
      category: 'Lehengas',
      price: '₹11,200',
      detail: '3-day rental · Micro velvet & antique brass',
      visual: 'plate-velvet-emerald',
    },
  ],
  ornamentItems: [
    {
      id: 'o-1',
      title: 'Royal Kundan Choker Set',
      category: 'Complete Set',
      price: '₹4,500',
      detail: 'Choker, long haar, jhumkas & tikka',
      visual: 'plate-ornament-choker',
    },
    {
      id: 'o-2',
      title: 'Antique Kasu Mala Haram',
      category: 'Necklace',
      price: '₹3,200',
      detail: 'Temple gold coin haram & studs',
      visual: 'plate-ornament-haram',
    },
    {
      id: 'o-3',
      title: 'Polki Pearl Layered Set',
      category: 'Complete Set',
      price: '₹5,400',
      detail: 'Statement choker, pearl haar & passa',
      visual: 'plate-ornament-polki',
    },
    {
      id: 'o-4',
      title: 'Matha Patti & Nath Suite',
      category: 'Headpiece',
      price: '₹1,800',
      detail: 'Lightweight filigree & clip-on nath',
      visual: 'plate-ornament-mathapatti',
    },
    {
      id: 'o-5',
      title: 'Heritage Jhumka & Ear Chains',
      category: 'Earrings',
      price: '₹1,500',
      detail: 'Bell jhumkas with triple mattil chains',
      visual: 'plate-ornament-jhumka',
    },
    {
      id: 'o-6',
      title: 'Velvet & Kundan Bangle Stack',
      category: 'Bangles',
      price: '₹2,100',
      detail: '24-piece color-matched bridal set',
      visual: 'plate-ornament-bangles',
    },
  ],
  khazItems: [
    {
      id: 'k-1',
      title: 'Royal Malabar Nikah',
      category: 'Khaz Makeover',
      price: '₹16,000 – ₹24,000',
      detail: 'Ivory & antique gold with double veil',
      visual: 'plate-khaz-royal',
    },
    {
      id: 'k-2',
      title: 'Velvet Zardozi Archive',
      category: 'Khaz Makeover',
      price: '₹18,500 – ₹28,000',
      detail: 'Deep wine & maroon metallic embroidery',
      visual: 'plate-khaz-zardozi',
    },
    {
      id: 'k-3',
      title: 'Pearl Veil Couture',
      category: 'Khaz Makeover',
      price: '₹15,000 – ₹22,000',
      detail: 'Champagne crystal tulle & fitted bodice',
      visual: 'plate-khaz-pearl',
    },
    {
      id: 'k-4',
      title: 'Heritage Complete Trousseau',
      category: 'Khaz Makeover',
      price: '₹22,000 – ₹34,000',
      detail: 'Ensemble + full ornament suite + styling',
      visual: 'plate-khaz-heritage',
    },
  ],
  makeoverServices: [
    {
      id: 'ms-1',
      name: 'Signature Bridal Makeover',
      duration: '3.5 hrs',
      price: '₹14,500',
      note: 'HD / Airbrush finish, hair, veil & drape setting',
    },
    {
      id: 'ms-2',
      name: 'Nikah Soft-Glam Makeover',
      duration: '2.5 hrs',
      price: '₹11,000',
      note: 'Dewy daylight finish, hijab or veil pinning',
    },
    {
      id: 'ms-3',
      name: 'Evening Reception Glam',
      duration: '2.5 hrs',
      price: '₹12,000',
      note: 'Sculpted evening finish & jewelry placement',
    },
    {
      id: 'ms-4',
      name: 'Bridal Trial & Family Styling',
      duration: '1.5 hrs',
      price: '₹3,500',
      note: 'Shade matching against your EWVO outfit',
    },
  ],
};

export const RENTAL_ITEMS: SimpleCatalogItem[] = [
  {
    id: 'r-1',
    title: 'Ivory Crystal Cathedral Gown',
    category: 'Gowns',
    price: '₹12,500',
    detail: '3-day rental · Hand-beaded tulle & veil',
    visual: 'photo-ivory-gown',
  },
  {
    id: 'r-2',
    title: 'Crimson Zari Bridal Lehenga',
    category: 'Lehengas',
    price: '₹14,000',
    detail: '3-day rental · Raw silk & double dupatta',
    visual: 'photo-crimson-lehenga',
  },
  {
    id: 'r-3',
    title: 'Maroon Mirror Heritage Lehenga',
    category: 'Lehengas',
    price: '₹15,200',
    detail: '3-day rental · Deep maroon velvet & zari',
    visual: 'photo-maroon-display',
  },
  {
    id: 'r-4',
    title: 'Pearl Ivory Nikah Ensemble',
    category: 'Nikah',
    price: '₹11,500',
    detail: '3-day rental · Tissue organza & odhani',
    visual: 'plate-nikah-ivory',
  },
  {
    id: 'r-5',
    title: 'Champagne Reception Gown',
    category: 'Reception',
    price: '₹10,800',
    detail: '3-day rental · Metallic organza & cape',
    visual: 'plate-gown-champagne',
  },
  {
    id: 'r-6',
    title: 'Emerald Velvet Sangeet Lehenga',
    category: 'Lehengas',
    price: '₹11,200',
    detail: '3-day rental · Micro velvet & antique brass',
    visual: 'plate-velvet-emerald',
  },
];

export const ORNAMENT_ITEMS: SimpleCatalogItem[] = [
  {
    id: 'o-1',
    title: 'Royal Kundan Choker Set',
    category: 'Complete Set',
    price: '₹4,500',
    detail: 'Choker, long haar, jhumkas & tikka',
    visual: 'plate-ornament-choker',
  },
  {
    id: 'o-2',
    title: 'Antique Kasu Mala Haram',
    category: 'Necklace',
    price: '₹3,200',
    detail: 'Temple gold coin haram & studs',
    visual: 'plate-ornament-haram',
  },
  {
    id: 'o-3',
    title: 'Polki Pearl Layered Set',
    category: 'Complete Set',
    price: '₹5,400',
    detail: 'Statement choker, pearl haar & passa',
    visual: 'plate-ornament-polki',
  },
  {
    id: 'o-4',
    title: 'Matha Patti & Nath Suite',
    category: 'Headpiece',
    price: '₹1,800',
    detail: 'Lightweight filigree & clip-on nath',
    visual: 'plate-ornament-mathapatti',
  },
  {
    id: 'o-5',
    title: 'Heritage Jhumka & Ear Chains',
    category: 'Earrings',
    price: '₹1,500',
    detail: 'Bell jhumkas with triple mattil chains',
    visual: 'plate-ornament-jhumka',
  },
  {
    id: 'o-6',
    title: 'Velvet & Kundan Bangle Stack',
    category: 'Bangles',
    price: '₹2,100',
    detail: '24-piece color-matched bridal set',
    visual: 'plate-ornament-bangles',
  },
];

export const KHAZ_ITEMS: SimpleCatalogItem[] = [
  {
    id: 'k-1',
    title: 'Royal Malabar Nikah',
    category: 'Khaz',
    price: '₹16,000 – ₹24,000',
    detail: 'Ivory & antique gold with double veil',
    visual: 'plate-khaz-royal',
  },
  {
    id: 'k-2',
    title: 'Velvet Zardozi Archive',
    category: 'Khaz',
    price: '₹18,500 – ₹28,000',
    detail: 'Deep wine & maroon metallic embroidery',
    visual: 'plate-khaz-zardozi',
  },
  {
    id: 'k-3',
    title: 'Pearl Veil Couture',
    category: 'Khaz',
    price: '₹15,000 – ₹22,000',
    detail: 'Champagne crystal tulle & fitted bodice',
    visual: 'plate-khaz-pearl',
  },
  {
    id: 'k-4',
    title: 'Heritage Complete Trousseau',
    category: 'Khaz',
    price: '₹22,000 – ₹34,000',
    detail: 'Ensemble + full ornament suite + styling',
    visual: 'plate-khaz-heritage',
  },
];

export const MAKEOVER_LIST = [
  { name: 'Signature Bridal Makeover', duration: '3.5 hrs', price: '₹14,500', note: 'HD / Airbrush finish, hair, veil & drape setting' },
  { name: 'Nikah Soft-Glam Makeover', duration: '2.5 hrs', price: '₹11,000', note: 'Dewy daylight finish, hijab or veil pinning' },
  { name: 'Evening Reception Glam', duration: '2.5 hrs', price: '₹12,000', note: 'Sculpted evening finish & jewelry placement' },
  { name: 'Bridal Trial & Family Styling', duration: '1.5 hrs', price: '₹3,500', note: 'Shade matching against your EWVO outfit' },
];

export const VISUAL_PRESET_OPTIONS: { value: VisualVariant; label: string }[] = [
  { value: 'photo-facade', label: 'Shop Facade Photo' },
  { value: 'photo-sign-chandelier', label: 'Sign & Chandelier Crop' },
  { value: 'photo-ivory-gown', label: 'Ivory Gown Window Crop' },
  { value: 'photo-crimson-lehenga', label: 'Crimson Lehenga Crop' },
  { value: 'photo-maroon-display', label: 'Maroon Display Crop' },
  { value: 'plate-ornament-choker', label: 'Kundan Choker Plate' },
  { value: 'plate-nikah-ivory', label: 'Nikah Ivory Plate' },
  { value: 'plate-velvet-emerald', label: 'Emerald Velvet Plate' },
  { value: 'plate-khaz-zardozi', label: 'Khaz Zardozi Plate' },
];

export function sanitizeHeroVideoUrl(url?: string): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  return undefined;
}

export function normalizeSiteContent(parsed: Partial<SiteContent> | null | undefined): SiteContent {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_SITE_CONTENT;
  const safeVideo = sanitizeHeroVideoUrl(parsed.heroVideoUrl);
  return {
    ...DEFAULT_SITE_CONTENT,
    ...parsed,
    heroVideoUrl: safeVideo,
    aboutUs: {
      ...DEFAULT_SITE_CONTENT.aboutUs,
      ...(parsed.aboutUs ?? {}),
      phone:
        parsed.aboutUs?.phone === undefined ||
        parsed.aboutUs.phone === 'Visit showroom or message on WhatsApp to confirm slot timings'
          ? DEFAULT_SITE_CONTENT.aboutUs.phone
          : parsed.aboutUs.phone,
    },
    sections: {
      rentals: {
        ...DEFAULT_SITE_CONTENT.sections.rentals,
        ...(parsed.sections?.rentals ?? {}),
      },
      ornaments: {
        ...DEFAULT_SITE_CONTENT.sections.ornaments,
        ...(parsed.sections?.ornaments ?? {}),
      },
      khazMakeover: {
        ...DEFAULT_SITE_CONTENT.sections.khazMakeover,
        ...(parsed.sections?.khazMakeover ?? {}),
      },
    },
    albums: Array.isArray(parsed.albums)
      ? parsed.albums.map((alb) => ({
          ...alb,
          category:
            (alb.category as string) === 'Khaz' || (alb.category as string) === 'Makeover'
              ? 'Khaz Makeover'
              : alb.category,
        }))
      : DEFAULT_SITE_CONTENT.albums,
    rentalItems: Array.isArray(parsed.rentalItems)
      ? parsed.rentalItems
      : DEFAULT_SITE_CONTENT.rentalItems,
    ornamentItems: Array.isArray(parsed.ornamentItems)
      ? parsed.ornamentItems
      : DEFAULT_SITE_CONTENT.ornamentItems,
    khazItems: Array.isArray(parsed.khazItems)
      ? parsed.khazItems
      : DEFAULT_SITE_CONTENT.khazItems,
    makeoverServices: Array.isArray(parsed.makeoverServices)
      ? parsed.makeoverServices
      : DEFAULT_SITE_CONTENT.makeoverServices,
  };
}

export function hasLocalStorageContent(): boolean {
  try {
    return Boolean(window.localStorage.getItem(SITE_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function loadSiteContent(): SiteContent {
  try {
    const raw = window.localStorage.getItem(SITE_STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_CONTENT;
    const parsed = JSON.parse(raw) as Partial<SiteContent>;
    return normalizeSiteContent(parsed);
  } catch {
    return DEFAULT_SITE_CONTENT;
  }
}

export function saveSiteContent(content: SiteContent): boolean {
  try {
    window.localStorage.setItem(SITE_STORAGE_KEY, JSON.stringify(content));
    return true;
  } catch {
    return false;
  }
}
