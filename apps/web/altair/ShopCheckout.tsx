import { useEffect, useState } from "react";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { cosmeticStyles, slotLabels } from "./catalog.mjs";
import {
  checkDelivery,
  sendCalls,
  TransactionRejected,
  transactionLink,
} from "./chain";
import { gnotAmount } from "./model";
import { cartTotal, validateCart, type Cart } from "./shop-cart";
import { Page, message, type Status } from "./views";

export function ShopCheckout({
  cart,
  updateCart,
  pilot,
  status,
  canWrite,
  connect,
  connecting,
}: {
  cart: Cart;
  updateCart: (next: Cart) => void;
  pilot?: string;
  status?: Status;
  canWrite: boolean;
  connect: () => Promise<void>;
  connecting: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<string>();
  const [validation, setValidation] = useState<{
    lines: Cart["lines"];
    pilot?: string;
    problems?: Map<string, string>;
    error?: string;
  }>();
  const pending = cart.checkoutHash;
  const total = cartTotal(cart.lines);
  const current =
    validation?.lines === cart.lines && validation.pilot === pilot
      ? validation
      : undefined;

  useEffect(() => {
    if (!cart.lines.length || pending) return;
    const controller = new AbortController();
    void validateCart(cart.lines, pilot, controller.signal).then(
      (problems) => {
        if (!controller.signal.aborted)
          setValidation({ lines: cart.lines, pilot, problems });
      },
      () => {
        if (!controller.signal.aborted)
          setValidation({
            lines: cart.lines,
            pilot,
            error: "Couldn’t verify the catalog. Reload checkout to try again.",
          });
      },
    );
    return () => controller.abort();
  }, [cart.lines, pending, pilot]);

  useEffect(() => {
    if (!pending) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      if (!pending) return;
      try {
        if (await checkDelivery(pending, controller.signal)) {
          if (controller.signal.aborted) return;
          setReceipt(pending);
          updateCart({ lines: [] });
          return;
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof TransactionRejected) {
          setError(message(error));
          updateCart({ lines: cart.lines });
          return;
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, 2500);
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [cart.lines, pending, updateCart]);

  async function checkout() {
    if (
      !pilot ||
      !canWrite ||
      busy ||
      pending ||
      status?.paused ||
      !current?.problems ||
      current.problems.size
    )
      return;
    setBusy(true);
    setError("");
    try {
      const problems = await validateCart(cart.lines, pilot);
      if (problems.size) {
        setValidation({ lines: cart.lines, pilot, problems });
        setError(
          "The cart changed. Remove the unavailable items before checking out.",
        );
        return;
      }
      const hash = await sendCalls(
        pilot,
        cart.lines.map(({ id, price }) => ({
          fn: "BuyCosmetic",
          args: [id],
          amount: BigInt(price),
        })),
      );
      updateCart({ lines: cart.lines, checkoutHash: hash });
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page
      title="Checkout"
      description="Review your aircraft cosmetics and pay in one Adena transaction."
    >
      <a className="shop-back" href="/app/shop">
        <ArrowLeft size={17} aria-hidden="true" /> Back to aircraft shop
      </a>
      {receipt ? (
        <section className="altair-panel" aria-labelledby="checkout-success">
          <h2 id="checkout-success">Purchase confirmed</h2>
          <p role="status">Your cosmetics are ready to equip in the shop.</p>
          <div className="altair-actions">
            <a className="altair-primary" href="/app/shop">
              Go to shop
            </a>
            <a href={transactionLink(receipt)} target="_blank" rel="noreferrer">
              View transaction
            </a>
          </div>
        </section>
      ) : cart.lines.length ? (
        <div className="shop-checkout-layout">
          <section className="altair-panel" aria-labelledby="cart-items">
            <h2 id="cart-items">Your cart</h2>
            <ul className="shop-cart-items">
              {cart.lines.map((line) => {
                const style = cosmeticStyles[line.style];
                const problem = current?.problems?.get(line.id);
                return (
                  <li key={line.id}>
                    <img
                      src={`/art/liveries/${line.style}.webp`}
                      alt=""
                      width={80}
                      height={50}
                    />
                    <div>
                      <strong>{style.label}</strong>
                      <span className="shop-cart-item-detail">
                        {slotLabels[style.slot]}
                      </span>
                      {problem && (
                        <span className="shop-cart-item-detail">{problem}</span>
                      )}
                    </div>
                    <strong>{gnotAmount(line.price)}</strong>
                    <button
                      type="button"
                      aria-label={`Remove ${style.label}`}
                      disabled={busy || Boolean(pending)}
                      onClick={() => {
                        setError("");
                        updateCart({
                          lines: cart.lines.filter(
                            (item) => item.id !== line.id,
                          ),
                        });
                      }}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <section
            className="altair-panel shop-order-summary"
            aria-labelledby="order-summary"
          >
            <h2 id="order-summary">Order summary</h2>
            <p className="shop-order-total">
              <span>
                Total · {cart.lines.length}{" "}
                {cart.lines.length === 1 ? "item" : "items"}
              </span>
              <strong>{gnotAmount(total)}</strong>
            </p>
            <p>Adena shows network fees separately before you approve.</p>
            {status?.paused && <p role="status">Cosmetic sales are paused.</p>}
            {error && <p role="alert">{error}</p>}
            {pending ? (
              <p role="status">
                Checkout submitted. Waiting for Onyx confirmation.{" "}
                <a
                  href={transactionLink(pending)}
                  target="_blank"
                  rel="noreferrer"
                >
                  View transaction
                </a>
              </p>
            ) : (
              <>
                {current?.error && <p role="alert">{current.error}</p>}
                {!current && (
                  <p role="status">Checking catalog prices and availability…</p>
                )}
                {!!current?.problems?.size && (
                  <p role="status">Remove the flagged items to continue.</p>
                )}
                {pilot ? (
                  <button
                    type="button"
                    className="altair-primary"
                    disabled={
                      !canWrite ||
                      !status ||
                      status.paused ||
                      busy ||
                      !current?.problems ||
                      current.problems.size > 0
                    }
                    onClick={() => void checkout()}
                  >
                    {busy ? "Waiting for Adena…" : "Buy in Adena"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="altair-primary"
                    onClick={() => void connect()}
                    disabled={connecting}
                  >
                    {connecting ? "Connecting…" : "Connect Adena to check out"}
                  </button>
                )}
              </>
            )}
          </section>
        </div>
      ) : (
        <section
          className="altair-panel shop-cart-empty"
          aria-labelledby="checkout-empty"
        >
          <ShoppingCart size={28} aria-hidden="true" />
          <h2 id="checkout-empty">Your cart is empty</h2>
          <a className="altair-primary" href="/app/shop">
            Browse aircraft parts
          </a>
        </section>
      )}
    </Page>
  );
}
