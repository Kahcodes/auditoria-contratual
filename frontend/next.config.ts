import type { NextConfig } from 'next';

const { CODESPACE_NAME, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN } =
  process.env;
const apiPort = Number(process.env.API_PORT ?? 3001);
const allowedDevOrigins = ['127.0.0.1'];
if (CODESPACE_NAME && GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN) {
  allowedDevOrigins.push(
    `${CODESPACE_NAME}-${process.env.FRONTEND_PORT ?? '3000'}.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`,
  );
}

const nextConfig: NextConfig = {
  allowedDevOrigins,
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `http://127.0.0.1:${apiPort}/:path*`,
      },
    ];
  },
};

export default nextConfig;
