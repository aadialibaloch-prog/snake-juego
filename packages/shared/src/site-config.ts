function readRuntimeEnv(key: string): string | undefined {
  const procEnv =
    typeof globalThis !== 'undefined' &&
    'process' in globalThis &&
    typeof (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
      ?.env === 'object'
      ? (globalThis as { process: { env: Record<string, string | undefined> } }).process.env
      : undefined;
  const fromProcess = procEnv?.[key]?.trim();
  if (fromProcess) return fromProcess;

  try {
    const metaEnv = (import.meta as { env?: Record<string, unknown> }).env;
    const raw = metaEnv?.[key];
    return typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
  } catch {
    return undefined;
  }
}

export const BRAND_PLACEHOLDER = 'Jugar Snake';
export const DOMAIN_PLACEHOLDER = 'jugarsnake.com';

export interface NavItem {
  readonly label: string;
  readonly href: string;
}

export interface SiteConfig {
  readonly brandName: string;
  readonly domainDisplay: string;
  readonly siteUrl: string;
  readonly locale: 'es-ES';
  readonly ogLocale: 'es_ES';
  readonly themeColor: string;
  readonly adsenseClient: string;
  readonly gaMeasurementId: string;
  readonly cmpId: string;
  readonly adsEnabled: boolean;
  readonly operator: {
    readonly legalName: string;
    readonly taxId: string;
    readonly address: string;
    readonly contactEmail: string;
    readonly registry: string;
  };
  readonly headerNav: readonly NavItem[];
  readonly footerLinks: readonly NavItem[];
}

export const HEADER_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Jugar a Snake', href: '/' },
  { label: 'Modos de juego', href: '/modos-de-juego/' },
  { label: 'Reto diario', href: '/reto-diario/' },
  { label: '2 Jugadores', href: '/snake-2-jugadores/' },
  { label: 'Cómo jugar', href: '/como-jugar/' },
  { label: 'Trucos', href: '/trucos/' },
];

export const FOOTER_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Modos de juego (22)', href: '/modos-de-juego/' },
  { label: 'Reto diario', href: '/reto-diario/' },
  { label: 'Snake 2 jugadores', href: '/snake-2-jugadores/' },
  { label: 'Mis estadísticas', href: '/mis-estadisticas/' },
  { label: 'Cómo jugar', href: '/como-jugar/' },
  { label: 'Trucos', href: '/trucos/' },
  { label: 'Sobre nosotros', href: '/sobre-nosotros/' },
  { label: 'Contacto', href: '/contacto/' },
  { label: 'Aviso legal', href: '/aviso-legal/' },
  { label: 'Privacidad', href: '/privacidad/' },
  { label: 'Cookies', href: '/cookies/' },
];

const adsenseClient = readRuntimeEnv('PUBLIC_ADSENSE_CLIENT') ?? '';
const cmpId = readRuntimeEnv('PUBLIC_CMP_ID') ?? '';
const enableAdsFlag = readRuntimeEnv('PUBLIC_ENABLE_ADS') === 'true';

export const SITE_CONFIG: SiteConfig = {
  brandName:
    readRuntimeEnv('PUBLIC_BRAND_NAME') ?? readRuntimeEnv('VITE_BRAND_NAME') ?? BRAND_PLACEHOLDER,
  domainDisplay: readRuntimeEnv('PUBLIC_DOMAIN_NAME') ?? DOMAIN_PLACEHOLDER,
  siteUrl:
    readRuntimeEnv('PUBLIC_SITE_URL') ??
    readRuntimeEnv('VITE_SITE_URL') ??
    'https://jugarsnake.com',
  locale: 'es-ES',
  ogLocale: 'es_ES',
  themeColor: '#0E5F57',
  adsenseClient,
  gaMeasurementId: readRuntimeEnv('PUBLIC_GA_MEASUREMENT_ID') ?? '',
  cmpId,
  adsEnabled: Boolean(adsenseClient && enableAdsFlag && cmpId),
  operator: {
    legalName: 'Jugar Snake (proyecto web independiente)',
    taxId: 'No aplicable (proyecto independiente sin actividad comercial activa)',
    address: 'Contacto electrónico disponible en contact@jugarsnake.com',
    contactEmail: readRuntimeEnv('PUBLIC_CONTACT_EMAIL') ?? 'contact@jugarsnake.com',
    registry: 'No aplicable (proyecto independiente)',
  },
  headerNav: HEADER_NAV_ITEMS,
  footerLinks: FOOTER_NAV_ITEMS,
};

export function canonicalUrl(pathname: string, baseUrl = SITE_CONFIG.siteUrl): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanBase}${cleanPath}`;
}
