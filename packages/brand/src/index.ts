export const brand = {
  name: 'Neumae',
  wordmark: 'neumae',
  previewVersion: '0.7.2',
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
