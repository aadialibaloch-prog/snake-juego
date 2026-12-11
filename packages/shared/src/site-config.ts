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

export const BRAND_PLACEHOLDER = '[MARCA]';
export const DOMAIN_PLACEHOLDER = '[DOMINIO]';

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
  { label: 'Todo sobre Snake', href: '/todo-sobre-snake/' },
  { label: 'Manual de Snake Juego', href: '/guias/como-jugar/' },
  { label: 'Privacidad', href: '/privacidad/' },
  { label: 'Contacto', href: '/contacto/' },
];

export const FOOTER_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Modos (22)', href: '/modos/' },
  { label: 'Guías', href: '/guias/' },
  { label: 'Personalizar a Chispa', href: '/personalizar/' },
  { label: 'Reto del día', href: '/reto-del-dia/' },
  { label: 'Sobre nosotros', href: '/sobre-nosotros/' },
  { label: 'Cómo verificamos', href: '/como-verificamos/' },
  { label: 'Novedades', href: '/novedades/' },
  { label: 'Aviso legal', href: '/aviso-legal/' },
  { label: 'Privacidad', href: '/privacidad/' },
  { label: 'Cookies', href: '/cookies/' },
  { label: 'Mapa del sitio', href: '/mapa-del-sitio/' },
];

export const SITE_CONFIG: SiteConfig = {
  brandName:
    readRuntimeEnv('PUBLIC_BRAND_NAME') ?? readRuntimeEnv('VITE_BRAND_NAME') ?? BRAND_PLACEHOLDER,
  domainDisplay: readRuntimeEnv('PUBLIC_DOMAIN_NAME') ?? DOMAIN_PLACEHOLDER,
  siteUrl:
    readRuntimeEnv('PUBLIC_SITE_URL') ??
    readRuntimeEnv('VITE_SITE_URL') ??
    'https://dominio-pendiente.example',
  locale: 'es-ES',
  ogLocale: 'es_ES',
  themeColor: '#0E5F57',
  operator: {
    legalName: '[OPERADOR / EMPRESA]',
    taxId: '[NIF / CIF]',
    address: '[DIRECCIÓN POSTAL EN ESPAÑA]',
    contactEmail: `contacto@${readRuntimeEnv('PUBLIC_DOMAIN_NAME') ?? DOMAIN_PLACEHOLDER}`,
    registry: '[DATOS REGISTRALES SI APLICA]',
  },
  headerNav: HEADER_NAV_ITEMS,
  footerLinks: FOOTER_NAV_ITEMS,
};

export function canonicalUrl(pathname: string, baseUrl = SITE_CONFIG.siteUrl): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanBase}${cleanPath}`;
}
