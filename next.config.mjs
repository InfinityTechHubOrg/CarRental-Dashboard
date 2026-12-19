const isProd = process.env.NODE_ENV === 'production';
const basePath = isProd ? '/CarRental-Dashboard' : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(isProd && { output: 'export' }),    // static HTML build into /out (prod only; breaks dynamic routes in next dev)
  basePath,
  assetPrefix: isProd ? '/CarRental-Dashboard/' : '',
  env: { NEXT_PUBLIC_BASE_PATH: basePath }, // .env.production is gitignored, so CI needs this
  images: { unoptimized: true },          // required for static export
  trailingSlash: true,                    // avoids 404s on refresh on Pages
};

export default nextConfig;