const isProd = process.env.NODE_ENV === 'production';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',                       // static HTML build into /out
  basePath: isProd ? '/CarRental-Dashboard' : '',
  assetPrefix: isProd ? '/CarRental-Dashboard/' : '',
  images: { unoptimized: true },          // required for static export
  trailingSlash: true,                    // avoids 404s on refresh on Pages
};

export default nextConfig;