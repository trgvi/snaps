/** @type {import('next').NextConfig} */
export default {
  // Photos live in content/ (outside public/) so they are only served after login.
  outputFileTracingIncludes: { '/media/[...path]': ['./content/albums/**/*'] },
  poweredByHeader: false,
};
