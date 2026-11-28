import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { cosmeticStyles, slotLabels } from "./catalog.mjs";
import {
  checkDelivery,
  readNativeBalance,
  sendCalls,
  TransactionRejected,
  transactionLink,
} from "./chain";
import { gnotAmount } from "./model";
import { cartTotal, validateCart, type Cart } from "./shop-cart";
import { message, type Status } from "./views";

export function ShopCheckout({
  cart,
  updateCart,
  pilot,
  status,
  canWrite,
  connect,
  connecting,
  setSigning,
  onPurchased,
}: {
  cart: Cart;
  updateCart: (next: Cart) => void;
  pilot?: string;
  status?: Status;
  canWrite: boolean;
  connect: () => Promise<void>;
  connecting: boolean;
  setSigning: (busy: boolean) => void;
  onPurchased: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<string>();
  const [validation, setValidation] = useState<{
    lines: Cart["lines"];
    pilot?: string;
    problems?: Map<string, string>;
    balance?: bigint;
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
    void Promise.all([
      validateCart(cart.lines, pilot, controller.signal),
      pilot ? readNativeBalance(pilot, controller.signal) : undefined,
    ]).then(
      ([problems, balance]) => {
        if (!controller.signal.aborted)
          setValidation({ lines: cart.lines, pilot, problems, balance });
      },
      () => {
        if (!controller.signal.aborted)
          setValidation({
            lines: cart.lines,
            pilot,
            error:
              "Couldn’t verify the cart or wallet balance. Reload to try again.",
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
          onPurchased();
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
  }, [cart.lines, pending, updateCart, onPurchased]);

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
    setSigning(true);
    setReceipt(undefined);
    setError("");
    try {
      const [problems, balance] = await Promise.all([
        validateCart(cart.lines, pilot),
        readNativeBalance(pilot),
      ]);
      if (problems.size || balance < total) {
        setValidation({ lines: cart.lines, pilot, problems, balance });
        return;
      }
      const hash = await sendCalls(
        pilot,
        cart.lines.flatMap(({ id, price }) => [
          { fn: "BuyCosmetic", args: [id], amount: BigInt(price) },
          { fn: "EquipCosmetic", args: [id], amount: 0n },
        ]),
      );
      updateCart({ lines: cart.lines, checkoutHash: hash });
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
      setSigning(false);
    }
  }

  return (
    <section className="altair-panel hangar-cart" aria-labelledby="hangar-cart">
      <h2 id="hangar-cart" tabIndex={-1}>
        Build cart
      </h2>
      {cart.lines.length ? (
        <ul>
          {cart.lines.map((line) => {
            const style = cosmeticStyles[line.style];
            const problem = current?.problems?.get(line.id);
            return (
              <li key={line.id}>
                <span>
                  <strong>{style.label}</strong>
                  <small>{slotLabels[style.slot]}</small>
                  {problem && <small>{problem}</small>}
                </span>
                <span>{gnotAmount(line.price)}</span>
                <button
                  type="button"
                  aria-label={`Remove ${style.label}`}
                  disabled={busy || Boolean(pending)}
                  onClick={() => {
                    setError("");
                    updateCart({
                      lines: cart.lines.filter((item) => item.id !== line.id),
                    });
                  }}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : !receipt ? (
        <p>Select an unowned part to add it to your cart.</p>
      ) : null}
      <p className="hangar-cart-total" aria-live="polite">
        Total <strong>{gnotAmount(total)}</strong>
      </p>
      {receipt && !cart.lines.length && (
        <p role="status">
          Purchase confirmed. New parts are equipped.{" "}
          <a href={transactionLink(receipt)} target="_blank" rel="noreferrer">
            View transaction
          </a>
        </p>
      )}
      {status?.paused && <p role="status">Cosmetic sales are paused.</p>}
      {error && <p role="alert">{error}</p>}
      {pending ? (
        <p role="status">
          Checkout submitted. Waiting for confirmation.{" "}
          <a href={transactionLink(pending)} target="_blank" rel="noreferrer">
            View transaction
          </a>
        </p>
      ) : (
        cart.lines.length > 0 && (
          <>
            {current?.error && <p role="alert">{current.error}</p>}
            {!current && (
              <p role="status">Checking catalog prices and availability…</p>
            )}
            {!!current?.problems?.size && (
              <p role="status">Remove the flagged items to continue.</p>
            )}
            {pilot ? (
              <>
                {current?.balance !== undefined && (
                  <p>Wallet balance {gnotAmount(current.balance)}</p>
                )}
                {current?.balance !== undefined && current.balance < total && (
                  <p role="status">
                    Add {gnotAmount(total - current.balance)} to cover the cart
                    total.
                  </p>
                )}
                <p>Adena shows network fees before approval.</p>
                <button
                  type="button"
                  className="altair-primary hangar-buy"
                  disabled={
                    !canWrite ||
                    !status ||
                    status.paused ||
                    busy ||
                    !current?.problems ||
                    current.balance === undefined ||
                    current.balance < total ||
                    current.problems.size > 0
                  }
                  onClick={() => void checkout()}
                >
                  {busy ? "Waiting for Adena…" : `Pay ${gnotAmount(total)}`}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="altair-primary hangar-buy"
                onClick={() => void connect()}
                disabled={connecting}
              >
                {connecting ? "Connecting…" : "Connect Adena to checkout"}
              </button>
            )}
          </>
        )
      )}
    </section>
  );
}
