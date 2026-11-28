import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { RotateCcw, ShoppingBag } from "lucide-react";
import {
  cosmeticSlots,
  cosmeticStyles,
  slotLabels,
  stockAppearance,
  stockStyles,
  type CosmeticSlot,
} from "./catalog.mjs";
import { gnotAmount, loadoutFrom, pageSize, shopFrom } from "./model";
import { Availability, Pager, useView, type ViewProps } from "./views";
import { ShopCheckout } from "./ShopCheckout";
import { cartTotal, useShopCart } from "./shop-cart";

const HangarPreview = lazy(() => import("./HangarPreview"));

type ShopItem = ReturnType<typeof shopFrom>[number];
type Selection = { id: string; style?: string; item?: ShopItem };

export function Shop({
  checkout,
  status,
  pilot,
  revision,
  canWrite,
  action,
  connect,
  connecting,
}: ViewProps & {
  checkout: boolean;
  connect: () => Promise<void>;
  connecting: boolean;
}) {
  const { cart, updateCart } = useShopCart();
  const [category, setCategory] = useState<CosmeticSlot>();
  const [active, setActive] = useState<CosmeticSlot>("paint");
  const [offset, setOffset] = useState(0);
  const [purchases, refreshPurchases] = useState(0);
  const purchased = useCallback(
    () => refreshPurchases((value) => value + 1),
    [],
  );
  const [signing, setSigning] = useState(false);
  const [previews, setPreviews] = useState<
    Partial<Record<CosmeticSlot, Selection>>
  >({});
  const { data, error } = useView(
    `shop/${offset}/${pilot ?? "-"}`,
    revision + purchases,
    shopFrom,
  );
  const { data: loadout } = useView(
    pilot ? "livery/" + pilot : undefined,
    revision + purchases,
    loadoutFrom,
  );
  const locked = signing || Boolean(cart.checkoutHash);
  const appearance = { ...stockAppearance };
  const selected = Object.fromEntries(
    cosmeticSlots.map((slot) => {
      const queued = cart.lines
        .filter((line) => cosmeticStyles[line.style].slot === slot)
        .at(-1);
      const selection = queued ??
        previews[slot] ?? {
          id: loadout?.selected[slot] ?? "0",
          style: loadout?.styles[slot],
        };
      appearance[slot] = selection.style
        ? cosmeticStyles[selection.style].value
        : stockAppearance[slot];
      return [slot, selection];
    }),
  ) as Record<CosmeticSlot, Selection>;
  const selectedPart = selected[active];
  const selectedItem =
    data?.find((item) => item.id === selectedPart.id) ?? selectedPart.item;
  const detail = selectedPart.style
    ? cosmeticStyles[selectedPart.style]
    : stockStyles[active];
  const equipped = (loadout?.selected[active] ?? "0") === selectedPart.id;
  const canEquip = selectedPart.id === "0" || Boolean(selectedItem?.buyer);
  const selectedPrice =
    cart.lines.find((line) => line.id === selectedPart.id)?.price ??
    selectedItem?.price;
  const changed = cosmeticSlots.some(
    (slot) => selected[slot].id !== (loadout?.selected[slot] ?? "0"),
  );

  useEffect(() => {
    if (checkout || cart.checkoutHash)
      document.getElementById("hangar-cart")?.scrollIntoView();
    // Keep older checkout links working.
  }, [checkout, cart.checkoutHash]);

  function preview(slot: CosmeticSlot, item?: ShopItem) {
    setActive(slot);
    const lines = cart.lines.filter(
      (line) => cosmeticStyles[line.style].slot !== slot,
    );
    if (item && !item.buyer && item.available) {
      updateCart({
        lines: [
          ...lines,
          { id: item.id, style: item.style, price: item.price, offset },
        ],
      });
      setPreviews((previous) => ({ ...previous, [slot]: undefined }));
    } else {
      updateCart({ lines });
      setPreviews((previous) => ({
        ...previous,
        [slot]: item ? { id: item.id, style: item.style, item } : { id: "0" },
      }));
    }
  }

  return (
    <main className="altair-page hangar-shop" id="main" tabIndex={-1}>
      <header className="hangar-heading">
        <h1>Aircraft hangar</h1>
        <p className="altair-lead">
          Fit out your aircraft for duels and weekly flights.
        </p>
      </header>
      <Availability status={status} error={error} />
      <div className="hangar-layout">
        <section
          className="altair-panel hangar-workbench"
          aria-labelledby="hangar-build"
        >
          <div className="hangar-bay-header">
            <h2 id="hangar-build">Your aircraft</h2>
            {changed && (
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  setPreviews({});
                  setActive("paint");
                  updateCart({ lines: [] });
                }}
              >
                <RotateCcw size={15} aria-hidden="true" /> Reset preview
              </button>
            )}
          </div>
          <Suspense
            fallback={
              <div className="hangar-preview">
                <p>Loading aircraft preview…</p>
              </div>
            }
          >
            <HangarPreview
              build={appearance}
              name={detail.label}
              paintName={
                selected.paint.style
                  ? cosmeticStyles[selected.paint.style].label
                  : stockStyles.paint.label
              }
            />
          </Suspense>
          <dl className="hangar-build" aria-label="Aircraft build preview">
            {cosmeticSlots.map((slot) => (
              <div key={slot}>
                <dt>{slotLabels[slot]}</dt>
                <dd>
                  {selected[slot].style
                    ? cosmeticStyles[selected[slot].style].label
                    : stockStyles[slot].label}
                  {selected[slot].id !== (loadout?.selected[slot] ?? "0") && (
                    <small>Preview</small>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <div className="hangar-selection">
            <div>
              <h3>{detail.label}</h3>
              <p>
                {equipped ? "Equipped" : "Previewing"} · {slotLabels[active]}
                {selectedPart.id === "0"
                  ? " · Stock"
                  : selectedItem?.buyer
                    ? " · Owned"
                    : selectedPrice
                      ? " · " + gnotAmount(selectedPrice)
                      : ""}
              </p>
            </div>
            {pilot && loadout && canEquip && !equipped && (
              <button
                type="button"
                className="altair-primary"
                disabled={!canWrite || locked}
                onClick={() =>
                  void (selectedPart.id === "0"
                    ? action("ResetCosmetic", [active])
                    : action("EquipCosmetic", [selectedPart.id]))
                }
              >
                Equip {detail.label}
              </button>
            )}
          </div>
        </section>
        <section
          className="altair-panel hangar-catalog"
          aria-labelledby="hangar-catalog"
        >
          <h2 id="hangar-catalog">Parts catalog</h2>
          <div
            className="hangar-filters"
            role="group"
            aria-label="Filter parts"
          >
            <button
              type="button"
              aria-pressed={!category}
              onClick={() => {
                setCategory(undefined);
                setOffset(0);
              }}
            >
              All
            </button>
            {cosmeticSlots.map((slot) => (
              <button
                type="button"
                key={slot}
                aria-pressed={category === slot}
                onClick={() => {
                  setCategory(slot);
                  setOffset(0);
                }}
              >
                {slotLabels[slot]}
              </button>
            ))}
          </div>
          {(category ? [category] : cosmeticSlots).map((slot) => (
            <div className="hangar-category" key={slot}>
              <h3>{slotLabels[slot]}</h3>
              <ul className="hangar-parts">
                {[
                  undefined,
                  ...(data ?? []).filter(
                    (item) =>
                      cosmeticStyles[item.style]?.slot === slot &&
                      (item.available || item.buyer),
                  ),
                ].map((item) => {
                  const part = item
                    ? cosmeticStyles[item.style]
                    : stockStyles[slot];
                  const id = item?.id ?? "0";
                  const inCart = cart.lines.some((line) => line.id === id);
                  const label =
                    (loadout?.selected[slot] ?? "0") === id
                      ? "Equipped"
                      : !item
                        ? "Stock"
                        : item.buyer
                          ? "Owned"
                          : gnotAmount(item.price);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-pressed={selected[slot].id === id}
                        disabled={locked}
                        onClick={() => preview(slot, item)}
                      >
                        {slot === "paint" && (
                          <span
                            className="hangar-swatch"
                            aria-hidden="true"
                            style={{
                              backgroundColor:
                                "#" + part.value.toString(16).padStart(6, "0"),
                            }}
                          />
                        )}
                        <strong>{part.label}</strong>
                        <small>{label}</small>
                        {inCart && (
                          <ShoppingBag
                            className="hangar-part-in-cart"
                            size={13}
                            aria-label="In cart"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <Pager
            offset={offset}
            next={data?.length === pageSize}
            change={setOffset}
          />
          {cart.lines.length > 0 && (
            <a
              className="altair-secondary hangar-catalog-cart"
              href="#hangar-cart"
            >
              View build cart · {gnotAmount(cartTotal(cart.lines))}
            </a>
          )}
        </section>
        <ShopCheckout
          cart={cart}
          updateCart={updateCart}
          pilot={pilot}
          status={status}
          canWrite={canWrite}
          connect={connect}
          connecting={connecting}
          setSigning={setSigning}
          onPurchased={purchased}
        />
      </div>
    </main>
  );
}
