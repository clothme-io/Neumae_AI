import type { NextConfig } from 'next';
const config: NextConfig = {
  transpilePackages: ['@neumae/brand', '@neumae/contracts', '@neumae/ui', '@neumae/account'],
  poweredByHeader: false,
};
export default config;
