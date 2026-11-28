import { useCallback, useState } from "react";
import { readView, shopCartKey } from "./chain";
import { cosmeticStyles } from "./catalog.mjs";
import { shopFrom } from "./model";

export type CartLine = {
  id: string;
  style: string;
  price: string;
  offset: number;
};

export type Cart = {
  lines: CartLine[];
  checkoutHash?: string;
};

export function useShopCart() {
  const [cart, setCart] = useState<Cart>(() => {
    try {
      const saved: Cart = JSON.parse(
        sessionStorage.getItem(shopCartKey) ?? "{}",
      );
      const lines = Array.isArray(saved?.lines)
        ? saved.lines.filter(
            (line) =>
              line &&
              /^[1-9]\d{0,18}$/.test(line.id) &&
              Object.hasOwn(cosmeticStyles, line.style) &&
              /^[1-9]\d{0,18}$/.test(line.price) &&
              Number.isSafeInteger(line.offset) &&
              line.offset >= 0,
          )
        : [];
      const uniqueLines = [
        ...new Map(lines.map((line) => [line.id, line])).values(),
      ];
      return {
        lines: uniqueLines,
        checkoutHash: /^[0-9a-f]{64}$/i.test(saved?.checkoutHash ?? "")
          ? saved.checkoutHash
          : undefined,
      };
    } catch {
      return { lines: [] };
    }
  });
  const updateCart = useCallback((next: Cart) => {
    setCart(next);
    try {
      sessionStorage.setItem(shopCartKey, JSON.stringify(next));
    } catch {
      // Keep the active cart usable even when browser storage is unavailable.
    }
  }, []);
  return { cart, updateCart };
}

export function cartTotal(lines: CartLine[]) {
  return lines.reduce((total, line) => total + BigInt(line.price), 0n);
}

export async function validateCart(
  lines: CartLine[],
  pilot: string | undefined,
  signal?: AbortSignal,
) {
  const offsets = [...new Set(lines.map((line) => line.offset))];
  const pages = await Promise.all(
    offsets.map(async (offset) =>
      shopFrom(await readView(`shop/${offset}/${pilot ?? "-"}`, signal)),
    ),
  );
  const listings = new Map(pages.flat().map((item) => [item.id, item]));
  const problems = new Map<string, string>();
  for (const line of lines) {
    const current = listings.get(line.id);
    if (current?.buyer) problems.set(line.id, "Already owned");
    else if (!current?.available) problems.set(line.id, "No longer on sale");
    else if (line.price !== current.price || line.style !== current.style)
      problems.set(line.id, "Listing changed. Add it again from the shop.");
  }
  return problems;
}
