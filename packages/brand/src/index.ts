export const brand = {
  name: 'Neumae',
  wordmark: 'neumae',
  previewVersion: '0.12.1',
  community: {
    initiative: 'The Community Developed Intelligence Project',
    headline: 'Free, open-source frontier AI. Developed by all of us.',
    tagline: 'Intelligence built by the world, for the world.',
    flagshipName: 'Aurora',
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
