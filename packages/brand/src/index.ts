export const brand = {
  name: 'Neumae',
  wordmark: 'neumae',
  previewVersion: '0.12.1',
  community: {
    initiative: 'The Community Developed Intelligence Project',
    headlineOpening: 'Open-source, open-weight,',
    headlineRemainder: 'open-development frontier AI.',
    heroSubtitle: 'Developed with contribution from all of us.',
    tagline: 'Intelligence built by the world, for the world.',
    flagshipName: 'Oba',
    flagshipPublicTitle: 'Our first frontier language model',
  },
  products: {
    labs: 'Labs',
    cloud: 'Cloud',
    personal: 'Personal',
    enterprise: 'Enterprise',
    developer: 'Developers',
    foundation: 'Foundation',
  },
  assets: { symbol: '/brand/neumae-symbol.png', wordmark: '/brand/neumae-wordmark.png' },
} as const;
export function productName(product: keyof typeof brand.products): string {
  return `${brand.name} ${brand.products[product]}`;
}

export type Site = 'foundation' | 'cloud';
export function siteOrigin(site: Site): string | undefined {
  const value =
    site === 'foundation'
      ? process.env.NEXT_PUBLIC_FOUNDATION_URL
      : process.env.NEXT_PUBLIC_CLOUD_URL;
  if (value) {
    try {
      const url = new URL(value);
      if (
        url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
      )
        return url.origin;
    } catch {}
  }
  return process.env.NODE_ENV === 'development'
    ? site === 'foundation'
      ? 'http://localhost:3000'
      : 'http://localhost:3001'
    : undefined;
}
export function siteHref(site: Site, path = '/'): string {
  const origin = siteOrigin(site);
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return origin ?? '/';
  return origin ? origin + path : site === 'cloud' ? '/commercial' : '/community';
}
