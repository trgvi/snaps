/** @type {import('next').NextConfig} */
export default {
  // Served at tryggvihilmars.com/snaps (the tryggvihilmars project rewrites /snaps/* here).
  basePath: '/snaps',
  // Photos live in content/ (outside public/) so they are only served after login.
  outputFileTracingIncludes: { '/media/[...path]': ['./content/albums/**/*'] },
  poweredByHeader: false,
  // Login is a server action; it arrives through the tryggvihilmars.com rewrite.
  experimental: { serverActions: { allowedOrigins: ['tryggvihilmars.com', 'www.tryggvihilmars.com'] } },
};
