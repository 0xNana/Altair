import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

it("resolves transaction links through the same-origin RPC proxy", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_ALTAIR_RPC", "/gno-rpc/");
  const { transactionLink } = await import("./chain");
  const hash = "ab".repeat(32);

  expect(transactionLink(hash)).toBe(
    location.origin + "/gno-rpc/tx?hash=0x" + hash.toUpperCase(),
  );
});
