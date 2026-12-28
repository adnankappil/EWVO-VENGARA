import { useEffect, useState } from 'react';
import { SHOP_PHOTO_URL, type VisualVariant } from '../data/boutiqueData';

interface EditorialVisualProps {
  variant: VisualVariant;
  alt: string;
  imageUrl?: string;
  className?: string;
}

interface PhotoCropConfig {
  objectPosition: string;
  scaleClass: string;
  caption?: string;
}

const PHOTO_CROPS: Partial<Record<VisualVariant, PhotoCropConfig>> = {
  'photo-facade': {
    objectPosition: '50% 42%',
    scaleClass: 'scale-100 group-hover:scale-[1.03]',
  },
  'photo-sign-chandelier': {
    objectPosition: '48% 36%',
    scaleClass: 'scale-[1.65] group-hover:scale-[1.72]',
  },
  'photo-ivory-gown': {
    objectPosition: '30% 76%',
    scaleClass: 'scale-[2.2] group-hover:scale-[2.3]',
  },
  'photo-crimson-lehenga': {
    objectPosition: '8% 76%',
    scaleClass: 'scale-[2.25] group-hover:scale-[2.35]',
  },
  'photo-maroon-display': {
    objectPosition: '68% 72%',
    scaleClass: 'scale-[2.35] group-hover:scale-[2.45]',
  },
};

interface PlateTheme {
  bg: string;
  stroke: string;
  accent: string;
  label: string;
  sublabel: string;
  motif: 'gown' | 'lehenga' | 'saree' | 'choker' | 'haram' | 'polki' | 'headpiece' | 'jhumka' | 'bangles' | 'arch';
  textTone: 'light' | 'dark';
}

const PLATE_THEMES: Partial<Record<VisualVariant, PlateTheme>> = {
  'plate-lehenga-rose': {
    bg: 'bg-[#EDE3E0]',
    stroke: '#7A5458',
    accent: '#B88628',
    label: 'Georgette Silk',
    sublabel: 'Dusty Rose Edit',
    motif: 'lehenga',
    textTone: 'dark',
  },
  'plate-gown-champagne': {
    bg: 'bg-[#EAE3D5]',
    stroke: '#6B5530',
    accent: '#B88628',
    label: 'Metallic Organza',
    sublabel: 'Reception Silhouette',
    motif: 'gown',
    textTone: 'dark',
  },
  'plate-nikah-ivory': {
    bg: 'bg-[#F3EFE8]',
    stroke: '#6D6254',
    accent: '#B88628',
    label: 'Pearl Tissue',
    sublabel: 'Malabar Nikah',
    motif: 'gown',
    textTone: 'dark',
  },
  'plate-velvet-emerald': {
    bg: 'bg-[#1D2E28]',
    stroke: '#D9BC7A',
    accent: '#E3B95B',
    label: 'Micro Velvet',
    sublabel: 'Antique Zardozi',
    motif: 'lehenga',
    textTone: 'light',
  },
  'plate-saree-tissue': {
    bg: 'bg-[#F0E9DC]',
    stroke: '#8F6517',
    accent: '#B88628',
    label: 'Handwoven Kasavu',
    sublabel: 'Tissue Drape',
    motif: 'saree',
    textTone: 'dark',
  },
  'plate-lehenga-burgundy': {
    bg: 'bg-[#361D22]',
    stroke: '#DFBE7B',
    accent: '#E3B95B',
    label: 'Velvet Silk',
    sublabel: 'Crimson Edition',
    motif: 'lehenga',
    textTone: 'light',
  },
  'plate-ornament-choker': {
    bg: 'bg-[#211C18]',
    stroke: '#E3B95B',
    accent: '#EBD197',
    label: 'Uncut Kundan',
    sublabel: 'Matte Gold Plating',
    motif: 'choker',
    textTone: 'light',
  },
  'plate-ornament-haram': {
    bg: 'bg-[#EFE9DE]',
    stroke: '#8F6517',
    accent: '#B88628',
    label: 'Kasu Coin Motif',
    sublabel: 'Temple Gold Haram',
    motif: 'haram',
    textTone: 'dark',
  },
  'plate-ornament-polki': {
    bg: 'bg-[#F3F0EA]',
    stroke: '#6D6254',
    accent: '#B88628',
    label: 'Polki & Pearl',
    sublabel: 'Layered Suite',
    motif: 'polki',
    textTone: 'dark',
  },
  'plate-ornament-mathapatti': {
    bg: 'bg-[#2B241E]',
    stroke: '#E3B95B',
    accent: '#F0DFBA',
    label: 'Contoured Filigree',
    sublabel: 'Matha Patti & Nath',
    motif: 'headpiece',
    textTone: 'light',
  },
  'plate-ornament-jhumka': {
    bg: 'bg-[#ECE6DB]',
    stroke: '#7E5A17',
    accent: '#B88628',
    label: 'Bell Jhumka',
    sublabel: 'Pearl Ear Chains',
    motif: 'jhumka',
    textTone: 'dark',
  },
  'plate-ornament-bangles': {
    bg: 'bg-[#2A1D1B]',
    stroke: '#E3B95B',
    accent: '#E9C982',
    label: '24-Piece Stack',
    sublabel: 'Velvet & Kadas',
    motif: 'bangles',
    textTone: 'light',
  },
  'plate-khaz-royal': {
    bg: 'bg-[#1F1B17]',
    stroke: '#E3B95B',
    accent: '#F2E5C4',
    label: 'Khaz Atelier',
    sublabel: 'Malabar Nikah',
    motif: 'arch',
    textTone: 'light',
  },
  'plate-khaz-zardozi': {
    bg: 'bg-[#2B191B]',
    stroke: '#E3B95B',
    accent: '#F0D59B',
    label: 'Khaz Archive',
    sublabel: 'Velvet Zardozi',
    motif: 'lehenga',
    textTone: 'light',
  },
  'plate-khaz-pearl': {
    bg: 'bg-[#22201E]',
    stroke: '#E7DAC0',
    accent: '#E3B95B',
    label: 'Khaz Couture',
    sublabel: 'Pearl Veil Gown',
    motif: 'gown',
    textTone: 'light',
  },
  'plate-khaz-heritage': {
    bg: 'bg-[#1A1714]',
    stroke: '#E3B95B',
    accent: '#D8B467',
    label: 'Khaz Trousseau',
    sublabel: 'Full Bridal Set',
    motif: 'choker',
    textTone: 'light',
  },
};

function AtelierMotif({ motif, stroke, accent }: { motif: PlateTheme['motif']; stroke: string; accent: string }) {
  switch (motif) {
    case 'gown':
      return (
        <svg viewBox="0 0 180 200" className="w-36 h-40 opacity-90" fill="none" aria-hidden="true">
          <path d="M68 24 L90 36 L112 24" stroke={stroke} strokeWidth="1.2" />
          <path d="M68 24 L74 68 C74 74 106 74 106 68 L112 24" stroke={stroke} strokeWidth="1.2" />
          <path d="M74 68 C52 108 32 146 22 178 C58 186 122 186 158 178 C148 146 128 108 106 68" stroke={stroke} strokeWidth="1.3" />
          <path d="M90 74 C82 115 68 150 56 182" stroke={accent} strokeWidth="0.9" strokeDasharray="2 3" />
          <path d="M90 74 C98 115 112 150 124 182" stroke={accent} strokeWidth="0.9" strokeDasharray="2 3" />
          <path d="M90 36 L90 72" stroke={accent} strokeWidth="0.9" />
          <circle cx="90" cy="52" r="2.2" fill={accent} />
          <path d="M28 164 Q90 176 152 164" stroke={accent} strokeWidth="0.8" />
        </svg>
      );
    case 'lehenga':
      return (
        <svg viewBox="0 0 180 200" className="w-36 h-40 opacity-90" fill="none" aria-hidden="true">
          <path d="M66 26 L78 26 L90 42 L102 26 L114 26 L108 62 L72 62 Z" stroke={stroke} strokeWidth="1.25" />
          <path d="M72 72 L108 72 L152 176 Q90 188 28 176 Z" stroke={stroke} strokeWidth="1.3" />
          <path d="M78 72 L52 179" stroke={accent} strokeWidth="0.85" />
          <path d="M90 72 L90 182" stroke={accent} strokeWidth="0.85" />
          <path d="M102 72 L128 179" stroke={accent} strokeWidth="0.85" />
          <path d="M35 160 Q90 171 145 160" stroke={accent} strokeWidth="1" strokeDasharray="3 3" />
          <path d="M40 148 Q90 158 140 148" stroke={stroke} strokeWidth="0.7" />
        </svg>
      );
    case 'saree':
      return (
        <svg viewBox="0 0 180 200" className="w-36 h-40 opacity-90" fill="none" aria-hidden="true">
          <path d="M46 28 L134 28 L112 176 L34 176 Z" stroke={stroke} strokeWidth="1.2" />
          <path d="M58 28 L122 176" stroke={accent} strokeWidth="1.6" />
          <path d="M66 28 L130 176" stroke={accent} strokeWidth="0.7" />
          <path d="M34 156 L115 156" stroke={accent} strokeWidth="1.4" />
          <path d="M36 164 L114 164" stroke={stroke} strokeWidth="0.8" />
          <path d="M56 76 Q88 94 126 68" stroke={stroke} strokeWidth="0.9" strokeDasharray="2 3" />
        </svg>
      );
    case 'choker':
      return (
        <svg viewBox="0 0 180 180" className="w-36 h-36 opacity-90" fill="none" aria-hidden="true">
          <path d="M36 52 C42 98 62 114 90 114 C118 114 138 98 144 52" stroke={stroke} strokeWidth="1.4" />
          <path d="M46 54 C52 88 68 100 90 100 C112 100 128 88 134 54" stroke={accent} strokeWidth="1" />
          {[56, 70, 84, 96, 110, 124].map((x) => (
            <circle key={x} cx={x} cy={x === 84 || x === 96 ? 107 : x === 70 || x === 110 ? 101 : 88} r="3.5" stroke={stroke} strokeWidth="1" />
          ))}
          <path d="M90 114 L82 128 L90 138 L98 128 Z" stroke={accent} strokeWidth="1.2" />
          <circle cx="90" cy="144" r="2.8" fill={accent} />
        </svg>
      );
    case 'haram':
      return (
        <svg viewBox="0 0 180 190" className="w-36 h-38 opacity-90" fill="none" aria-hidden="true">
          <path d="M52 24 C46 106 60 148 90 154 C120 148 134 106 128 24" stroke={stroke} strokeWidth="1.2" />
          <path d="M62 24 C58 94 70 132 90 138 C110 132 122 94 118 24" stroke={accent} strokeWidth="0.9" />
          {[62, 72, 82, 90, 98, 108, 118].map((x, idx) => (
            <circle
              key={x}
              cx={x}
              cy={138 + Math.sin(((idx) / 6) * Math.PI) * 18}
              r="4.5"
              stroke={accent}
              strokeWidth="1"
            />
          ))}
          <circle cx="90" cy="168" r="3" fill={stroke} />
        </svg>
      );
    case 'polki':
      return (
        <svg viewBox="0 0 180 180" className="w-36 h-36 opacity-90" fill="none" aria-hidden="true">
          <path d="M36 44 C48 102 68 118 90 118 C112 118 132 102 144 44" stroke={stroke} strokeWidth="1.2" />
          <path d="M48 44 C56 84 72 96 90 96 C108 96 124 84 132 44" stroke={accent} strokeWidth="0.9" strokeDasharray="2 3" />
          <polygon points="90,94 98,108 90,122 82,108" stroke={stroke} strokeWidth="1.2" />
          <polygon points="68,88 74,98 68,108 62,98" stroke={accent} strokeWidth="1" />
          <polygon points="112,88 118,98 112,108 106,98" stroke={accent} strokeWidth="1" />
          <circle cx="90" cy="134" r="3" fill={accent} />
          <circle cx="72" cy="120" r="2.2" fill={stroke} />
          <circle cx="108" cy="120" r="2.2" fill={stroke} />
        </svg>
      );
    case 'headpiece':
      return (
        <svg viewBox="0 0 180 160" className="w-36 h-32 opacity-90" fill="none" aria-hidden="true">
          <path d="M26 78 Q58 58 90 78 Q122 58 154 78" stroke={stroke} strokeWidth="1.3" />
          <path d="M34 86 Q58 70 84 86" stroke={accent} strokeWidth="0.9" />
          <path d="M96 86 Q122 70 146 86" stroke={accent} strokeWidth="0.9" />
          <path d="M90 36 L90 78" stroke={accent} strokeWidth="1" />
          <path d="M90 78 L80 96 L90 112 L100 96 Z" stroke={stroke} strokeWidth="1.2" />
          <circle cx="90" cy="120" r="3" fill={accent} />
        </svg>
      );
    case 'jhumka':
      return (
        <svg viewBox="0 0 180 170" className="w-36 h-34 opacity-90" fill="none" aria-hidden="true">
          <g transform="translate(56, 28)">
            <circle cx="0" cy="12" r="9" stroke={stroke} strokeWidth="1.2" />
            <path d="M-16 62 C-16 40 -8 30 0 28 C8 30 16 40 16 62 Z" stroke={stroke} strokeWidth="1.25" />
            <path d="M-18 68 L18 68" stroke={accent} strokeWidth="1.1" />
            {[-12, -4, 4, 12].map((x) => (
              <circle key={x} cx={x} cy="75" r="2.2" fill={accent} />
            ))}
          </g>
          <g transform="translate(124, 34)">
            <circle cx="0" cy="12" r="9" stroke={stroke} strokeWidth="1.2" />
            <path d="M-16 62 C-16 40 -8 30 0 28 C8 30 16 40 16 62 Z" stroke={stroke} strokeWidth="1.25" />
            <path d="M-18 68 L18 68" stroke={accent} strokeWidth="1.1" />
            {[-12, -4, 4, 12].map((x) => (
              <circle key={x} cx={x} cy="75" r="2.2" fill={accent} />
            ))}
          </g>
        </svg>
      );
    case 'bangles':
      return (
        <svg viewBox="0 0 180 170" className="w-36 h-34 opacity-90" fill="none" aria-hidden="true">
          <ellipse cx="78" cy="88" rx="34" ry="42" stroke={stroke} strokeWidth="1.3" />
          <ellipse cx="90" cy="86" rx="34" ry="42" stroke={accent} strokeWidth="1" />
          <ellipse cx="102" cy="84" rx="34" ry="42" stroke={stroke} strokeWidth="1.3" />
          <ellipse cx="112" cy="82" rx="34" ry="42" stroke={accent} strokeWidth="0.9" strokeDasharray="3 3" />
        </svg>
      );
    case 'arch':
    default:
      return (
        <svg viewBox="0 0 180 190" className="w-36 h-38 opacity-90" fill="none" aria-hidden="true">
          <path d="M32 164 L32 94 L90 24 L148 94 L148 164 Z" stroke={stroke} strokeWidth="1.25" />
          <path d="M46 164 L46 98 L90 44 L134 98 L134 164" stroke={accent} strokeWidth="0.85" />
          <line x1="90" y1="24" x2="90" y2="164" stroke={accent} strokeWidth="0.8" strokeDasharray="3 3" />
          <line x1="32" y1="106" x2="148" y2="106" stroke={stroke} strokeWidth="0.8" />
          <circle cx="90" cy="78" r="4" stroke={accent} strokeWidth="1" />
        </svg>
      );
  }
}

export function EditorialVisual({ variant, alt, imageUrl, className = '' }: EditorialVisualProps) {
  const [imageError, setImageError] = useState(false);
  const photoCrop = PHOTO_CROPS[variant];

  useEffect(() => {
    setImageError(false);
  }, [imageUrl, variant]);

  if (imageUrl && !imageError) {
    return (
      <div className={`relative overflow-hidden bg-[#1D1A17] ${className}`}>
        <img
          src={imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141210]/45 via-transparent to-transparent" />
      </div>
    );
  }

  if (photoCrop && !imageError) {
    return (
      <div className={`relative overflow-hidden bg-[#1D1A17] ${className}`}>
        <img
          src={SHOP_PHOTO_URL}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          style={{ objectPosition: photoCrop.objectPosition }}
          className={`h-full w-full object-cover transition-transform duration-500 ease-out ${photoCrop.scaleClass}`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141210]/45 via-transparent to-transparent" />
      </div>
    );
  }

  const fallbackTheme: PlateTheme = {
    bg: 'bg-[#1F1B17]',
    stroke: '#E3B95B',
    accent: '#F2E5C4',
    label: 'Khaz Atelier',
    sublabel: 'Malabar Nikah',
    motif: 'arch',
    textTone: 'light',
  };
  const theme: PlateTheme = PLATE_THEMES[variant] ?? fallbackTheme;
  const isLight = theme.textTone === 'light';

  return (
    <div
      className={`relative flex flex-col items-center justify-between overflow-hidden p-6 transition-transform duration-500 ease-out ${theme.bg} ${className}`}
      role="img"
      aria-label={alt}
    >
      {/* Subtle architectural hairline frame mirroring EWVO A-frame glass facade */}
      <div
        className={`pointer-events-none absolute inset-3 border ${
          isLight ? 'border-[#E3B95B]/25' : 'border-[#1C1917]/10'
        }`}
      />
      <div
        className={`relative z-10 flex w-full items-center justify-between text-[11px] tracking-[0.14em] uppercase ${
          isLight ? 'text-[#E3B95B]/85' : 'text-[#8F6517]'
        }`}
      >
        <span>EWVO</span>
        <span>{theme.sublabel}</span>
      </div>

      <div className="relative z-10 my-2 transition-transform duration-500 ease-out group-hover:-translate-y-1">
        <AtelierMotif motif={theme.motif} stroke={theme.stroke} accent={theme.accent} />
      </div>

      <div
        className={`relative z-10 w-full border-t pt-2.5 text-center font-serif text-base tracking-wide ${
          isLight
            ? 'border-[#E3B95B]/20 text-[#F5F1E8]'
            : 'border-[#1C1917]/12 text-[#26211B]'
        }`}
      >
        {theme.label}
      </div>
    </div>
  );
}
