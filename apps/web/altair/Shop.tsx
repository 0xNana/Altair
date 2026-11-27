import { useState } from "react";
import { amount, date, liveryStyles, pageSize, shopFrom } from "./model";
import { Availability, Page, Pager, useView, type ViewProps } from "./views";

export function Shop({ status, pilot, revision, canWrite, action }: ViewProps) {
  const [offset, setOffset] = useState(0);
  const [review, setReview] = useState("");
  const { data, error } = useView(
    "shop/" + offset + "/" + (pilot ?? "-"),
    revision,
    shopFrom,
  );
  const items = data?.filter((item) => item.available || item.buyer);
  return (
    <Page
      title="Cosmetic Shop"
      description="Fixed-price aircraft liveries. Every item changes presentation only."
    >
      <Availability status={status} error={error} />
      {data && !items?.length && (
        <p>No active collection or owned items on this page.</p>
      )}
      <div className="altair-grid">
        {items?.map((item) => (
          <section className="altair-panel" key={item.id}>
            <div
              className="livery-chip"
              aria-hidden="true"
              style={{
                backgroundColor:
                  liveryStyles[item.style] &&
                  "#" +
                    liveryStyles[item.style].paint
                      .toString(16)
                      .padStart(6, "0"),
              }}
            />
            <h2>{liveryStyles[item.style]?.label ?? "Aircraft livery"}</h2>
            <p>
              {amount(item.price)} · {item.buyer ? "Owned" : "Available"}
            </p>
            {item.available && <p>Collection closes {date(item.end)}.</p>}
            {item.buyer ? (
              <>
                <p>
                  Recorded purchase: {amount(item.paid)} on {date(item.bought)}.
                </p>
                {item.equipped ? (
                  <a href={`/app/practice?pilot=${item.buyer}`}>
                    Fly with this livery
                  </a>
                ) : (
                  <button
                    disabled={!canWrite}
                    onClick={() => void action("EquipCosmetic", [item.id])}
                  >
                    Equip livery
                  </button>
                )}
              </>
            ) : review === item.id ? (
              <div className="altair-review">
                <p>
                  Confirm purchase of{" "}
                  {liveryStyles[item.style]?.label ?? "this livery"} for{" "}
                  {amount(item.price)}. Adena displays network charges
                  separately.
                </p>
                <button
                  disabled={!canWrite || status?.paused}
                  onClick={() =>
                    void action("BuyCosmetic", [item.id], BigInt(item.price))
                  }
                >
                  Confirm in Adena
                </button>
                <button onClick={() => setReview("")}>Cancel</button>
              </div>
            ) : (
              <button onClick={() => setReview(item.id)}>
                Review purchase
              </button>
            )}
          </section>
        ))}
      </div>
      <Pager
        offset={offset}
        next={data?.length === pageSize}
        change={setOffset}
      />
    </Page>
  );
}
