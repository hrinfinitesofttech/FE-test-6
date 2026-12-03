/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  compress: true,
  poweredByHeader: false,
  experimental: {
    // Tree-shake icon / chart / date libraries so each route ships only what it uses
    optimizePackageImports: ['lucide-react', 'recharts', 'date-fns', 'framer-motion'],
  },
  async redirects() {
    return [
      {
        source: '/purchase/bills',
        destination: '/purchase/dashboard',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
