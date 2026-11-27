export const config = {
  framework: "vite",
  installCommand: "corepack pnpm install --frozen-lockfile",
  buildCommand: "corepack pnpm build",
  outputDirectory: "apps/web/altair/dist",
  rewrites: [
    "/app",
    "/app/:path*",
    "/practice",
    "/weekly",
    "/duel",
    "/shop",
    "/pilot",
  ].map((source) => ({ source, destination: "/index.html" })),
  headers: [
    {
      source: "/:path*",
      headers: [
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
      ],
    },
  ],
};
