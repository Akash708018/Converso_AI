/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['jsonwebtoken', 'bcryptjs', 'mongoose', 'sarvamai'],
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals.push('jsonwebtoken', 'bcryptjs', 'mongoose');
    }
    return config;
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "localhost:3001"]
    },
  },
}

module.exports = nextConfig