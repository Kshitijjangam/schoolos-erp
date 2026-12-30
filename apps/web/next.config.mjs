/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@schoolos/types'],
  async rewrites() {
    const backend = process.env.API_INTERNAL_URL || 'http://127.0.0.1:4000';
    return [
      {
        source: '/api/v1/:path*',
        destination: `${backend}/api/v1/:path*`,
      },
      {
        source: '/api/docs',
        destination: `${backend}/api/docs`,
      },
      {
        source: '/api/docs/:path*',
        destination: `${backend}/api/docs/:path*`,
      },
    ];
  },
};

export default nextConfig;
