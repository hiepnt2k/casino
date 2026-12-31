import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  // The Spring Boot server in backend/ answers under the same address, so its cookies just work.
  rewrites: async () => [
    {
      source: '/api/:path*',
      destination: `${process.env.API_URL ?? 'http://localhost:8080'}/api/:path*`,
    },
  ],
};

export default nextConfig;
