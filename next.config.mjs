/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "indonesians.id",
      },
      {
        protocol: "https",
        hostname: "www.indonesians.id",
      },
      {
        protocol: "https",
        hostname: "static.promediateknologi.id",
      },
    ],
  },
};

export default nextConfig;
