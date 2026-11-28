import { useState, type CSSProperties } from "react";
import { ShoppingCart } from "lucide-react";
import {
  cosmeticSlots,
  cosmeticStyles,
  slotLabels,
  stockAppearance,
  stockStyles,
  type CosmeticSlot,
} from "./catalog.mjs";
import { date, gnotAmount, loadoutFrom, pageSize, shopFrom } from "./model";
import { Availability, Page, Pager, useView, type ViewProps } from "./views";
import { ShopCheckout } from "./ShopCheckout";
import { cartTotal, useShopCart, type Cart } from "./shop-cart";

type ShopProps = ViewProps & {
  checkout: boolean;
  connect: () => Promise<void>;
  connecting: boolean;
};

export function Shop({ checkout, ...props }: ShopProps) {
  const cartState = useShopCart();
  return checkout ? (
    <ShopCheckout {...props} {...cartState} />
  ) : (
    <Catalog {...props} {...cartState} />
  );
}

function Catalog({
  status,
  pilot,
  revision,
  canWrite,
  action,
  cart,
  updateCart,
}: ViewProps & { cart: Cart; updateCart: (next: Cart) => void }) {
  const [slot, setSlot] = useState<CosmeticSlot>("paint");
  const [offset, setOffset] = useState(0);
  const { data, error } = useView(
    "shop/" + offset + "/" + (pilot ?? "-"),
    revision,
    shopFrom,
  );
  const { data: loadout } = useView(
    pilot ? "livery/" + pilot : undefined,
    revision,
    loadoutFrom,
  );
  const items = data?.filter(
    (item) =>
      (item.available || item.buyer) &&
      cosmeticStyles[item.style]?.slot === slot,
  );
  const stock = stockStyles[slot];
  const stockEquipped = !loadout?.selected[slot];

  return (
    <Page
      title="Aircraft Shop"
      description="Mix paint, wings, engines, and tail. Every part is cosmetic and flight performance is the same."
    >
      <Availability status={status} error={error} />
      <div className="shop-toolbar">
        <div
          className="altair-actions shop-categories"
          role="group"
          aria-label="Aircraft parts"
        >
          {cosmeticSlots.map((category) => (
            <button
              type="button"
              key={category}
              aria-pressed={slot === category}
              onClick={() => {
                setSlot(category);
                setOffset(0);
              }}
            >
              {slotLabels[category]}
            </button>
          ))}
        </div>
        <a
          className="altair-secondary shop-cart-link"
          href="/app/shop?checkout"
        >
          <ShoppingCart size={18} aria-hidden="true" />
          <span aria-live="polite">
            Cart ({cart.lines.length})
            {cart.lines.length > 0 && " · " + gnotAmount(cartTotal(cart.lines))}
          </span>
        </a>
      </div>
      {pilot && loadout && (
        <a href={`/app/practice?pilot=${pilot}`}>Fly your equipped aircraft</a>
      )}
      <div className="livery-grid">
        {offset === 0 && (
          <section className="livery-card" aria-labelledby="shop-stock">
            <ShopPreview
              style="stock"
              label={stock.label}
              paint={stockAppearance.paint}
            />
            <div className="livery-card-details">
              <h2 id="shop-stock">{stock.label}</h2>
              <strong className="livery-price">Included</strong>
              <p className="livery-detail">
                {pilot && !loadout
                  ? "Checking loadout…"
                  : stockEquipped
                    ? "Equipped"
                    : "Ready to equip"}
              </p>
              {pilot && !stockEquipped && (
                <button
                  disabled={!canWrite}
                  onClick={() => void action("ResetCosmetic", [slot])}
                >
                  Equip {stock.label.toLowerCase()}
                </button>
              )}
            </div>
          </section>
        )}
        {items?.map((item) => {
          const style = cosmeticStyles[item.style];
          const label = style.label;
          const price = gnotAmount(item.price);
          const inCart = cart.lines.some((line) => line.id === item.id);

          return (
            <section
              className="livery-card"
              aria-labelledby={`livery-${item.id}`}
              key={item.id}
            >
              <ShopPreview
                style={item.style}
                label={label}
                paint={slot === "paint" ? style.value : stockAppearance.paint}
              />
              <div className="livery-card-details">
                <h2 id={`livery-${item.id}`}>{label}</h2>
                {item.buyer ? (
                  <>
                    <strong className="livery-price">
                      {item.equipped ? "Equipped" : "Owned"}
                    </strong>
                    <p className="livery-detail">
                      Paid {gnotAmount(item.paid)} on {date(item.bought)}.
                    </p>
                    {item.equipped ? (
                      <a
                        className="altair-secondary"
                        href={`/app/practice?pilot=${item.buyer}`}
                      >
                        Fly with this loadout
                      </a>
                    ) : (
                      <button
                        disabled={!canWrite}
                        onClick={() => void action("EquipCosmetic", [item.id])}
                      >
                        Equip {label}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <strong className="livery-price">{price}</strong>
                    <p className="livery-detail">
                      On sale until {date(item.end)}
                    </p>
                    <button
                      type="button"
                      disabled={
                        inCart || Boolean(cart.checkoutHash) || status?.paused
                      }
                      onClick={() =>
                        updateCart({
                          lines: [
                            ...cart.lines,
                            {
                              id: item.id,
                              style: item.style,
                              price: item.price,
                              offset,
                            },
                          ],
                        })
                      }
                    >
                      {inCart ? "In cart" : "Add to cart"}
                    </button>
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {data && !items?.length && (
        <p role="status">
          No other {slotLabels[slot].toLowerCase()} available on this page.
        </p>
      )}
      {status?.paused && <p role="status">Cosmetic sales are paused.</p>}
      <Pager
        offset={offset}
        next={data?.length === pageSize}
        change={setOffset}
      />
    </Page>
  );
}

function ShopPreview({
  style,
  label,
  paint,
}: {
  style: string;
  label: string;
  paint: number;
}) {
  return (
    <div
      className="livery-preview"
      style={
        {
          "--livery-color": "#" + paint.toString(16).padStart(6, "0"),
        } as CSSProperties
      }
    >
      <img
        src={`/art/liveries/${style}.webp`}
        alt={`Aircraft preview for ${label}`}
        width={640}
        height={400}
      />
    </div>
  );
}
