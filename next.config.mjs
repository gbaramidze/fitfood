/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['images.unsplash.com', 'images.pexels.com'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async redirects() {
    return [
      // the order builder is a section of the home page
      { source: '/order', destination: '/#order', permanent: false },
      // the old pre-launch pages: their content now lives on the home page
      { source: '/contacts', destination: '/#contacts', permanent: false },
      { source: '/faq', destination: '/#delivery', permanent: false },
      { source: '/quality', destination: '/#about', permanent: false },
      { source: '/quiz', destination: '/#calculator', permanent: false },
      { source: '/checkout', destination: '/#order', permanent: false },
      { source: '/certificates', destination: '/', permanent: false },
      {
        source: '/patrner',
        destination: '/partner',
        permanent: true,
      },
      {
        source: '/partners',
        destination: '/partner',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

