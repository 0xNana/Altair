import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const root = fileURLToPath(new URL(".", import.meta.url));
const envDir = fileURLToPath(new URL("../../../", import.meta.url));

export default defineConfig(({ mode }) => {
  const { ALTAIR_RPC } = loadEnv(mode, envDir, "ALTAIR_");

  return {
    root,
    publicDir: fileURLToPath(new URL("../public", import.meta.url)),
    envDir: mode === "test" ? false : envDir,
    plugins: [react()],
    test: {
      environment: "jsdom",
      setupFiles: ["../src/test-setup.ts"],
      include: ["*.test.{ts,tsx}", "../src/arcade/*.test.ts"],
    },
    server: {
      port: 5190,
      strictPort: true,
      proxy: ALTAIR_RPC
        ? {
            "/gno-rpc/": {
              target: ALTAIR_RPC,
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/gno-rpc/, ""),
            },
          }
        : undefined,
    },
    build: {
      outDir: fileURLToPath(new URL("./dist", import.meta.url)),
      emptyOutDir: true,
      target: "es2022",
    },
  };
});
