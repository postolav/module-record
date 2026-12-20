import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Plain static files in out/, no server needed.
  output: 'export',
  trailingSlash: true,
};

export default nextConfig;
