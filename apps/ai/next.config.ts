import type { NextConfig } from 'next';
const config: NextConfig = {
  transpilePackages: ['@neumae/brand', '@neumae/ui', '@neumae/account', '@neumae/contracts'],
  poweredByHeader: false,
};
export default config;
