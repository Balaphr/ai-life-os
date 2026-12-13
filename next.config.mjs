/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // pdfjs-dist is only imported from client components (dynamic import), so it must be bundled for
  // the browser. Keeping it out of serverExternalPackages avoids the Node build being marked as ESM
  // legacy at runtime ("Please use the `legacy` build in Node.js environments" warning).
  serverExternalPackages: ["better-sqlite3", "pdf-lib"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
