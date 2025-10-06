/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:8000/api/:path*' // Proxy to backend in development
      },
      {
        source: '/api/fetch_image',
        destination: 'http://localhost:8000/api/fetch_image'
      }
    ]
  },
  // Increase timeout for API routes
  experimental: {
    proxyTimeout: 180000, // 2 minutes
  },
  // Configure server timeouts
  serverRuntimeConfig: {
    apiTimeout: 180000, // 2 minutes
  }
}
module.exports = nextConfig
