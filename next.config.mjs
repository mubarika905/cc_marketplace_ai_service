import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

const preview = process.env.SITES_PREVIEW === "1";
export default (phase) => ({
  ...(preview && phase === PHASE_PRODUCTION_BUILD ? { output: "export" } : {}),
  ...(!preview && {
    async headers() {
      const globalHeaders = [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
        },
        {
          key: "Content-Security-Policy",
          value:
            "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://checkout.stripe.com",
        },
      ];
      return [
        { source: "/:path*", headers: globalHeaders },
        {
          source: "/api/:path*",
          headers: [
            { key: "Cache-Control", value: "private, no-store" },
            { key: "X-Robots-Tag", value: "noindex, nofollow" },
            { key: "Referrer-Policy", value: "no-referrer" },
          ],
        },
        ...[
          "/admin/:path*",
          "/api/admin/:path*",
          "/account/:path*",
          "/track/:path*",
          "/api/service/:path*",
          "/api/maintenance/:path*",
          "/api/account/:path*",
        ].map((source) => ({
          source,
          headers: [
            { key: "Cache-Control", value: "private, no-store" },
            { key: "X-Frame-Options", value: "DENY" },
            {
              key: "Content-Security-Policy",
              value:
                "frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; img-src 'self' blob: data: https://res.cloudinary.com; connect-src 'self'",
            },
            { key: "Referrer-Policy", value: "no-referrer" },
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "X-Robots-Tag", value: "noindex, nofollow" },
          ],
        })),
      ];
    },
  }),
  trailingSlash: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  experimental: { cpus: 3 },
});
