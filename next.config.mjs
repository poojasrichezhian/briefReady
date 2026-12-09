const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // Next.js injects inline bootstrap scripts
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'", // the browser only ever talks to our own API; Gemini is called server-side
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    // The dev server needs eval for hot reload, so the CSP is production only.
    if (process.env.NODE_ENV === "production") security.push({ key: "Content-Security-Policy", value: csp });
    return [{ source: "/:path*", headers: security }];
  },
};
export default nextConfig;
