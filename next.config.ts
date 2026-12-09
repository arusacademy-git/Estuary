import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  allowedDevOrigins: ['127.0.0.1'],
  distDir: '.estuary-next',
  async redirects() {
    return [
      { source: '/beta', destination: '/', permanent: true },
      { source: '/beta/:path*', destination: '/:path*', permanent: true },
    ];
  },
  async rewrites() {
    const currentRoutes = [
      'administration',
      'approvals',
      'dashboard',
      'director',
      'finance',
      'payment-records',
      'payment-requests',
      'payment-vouchers',
      'petty-cash',
      'project-manager',
      'recipient',
      'settings',
      'team-records',
    ];

    return {
      beforeFiles: [
        { source: '/', destination: '/beta' },
        ...currentRoutes.map((route) => ({
          source: `/${route}/:path*`,
          destination: `/beta/${route}/:path*`,
        })),
      ],
    };
  },
};

export default nextConfig;
