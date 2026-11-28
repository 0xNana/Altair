import { useState } from "react";
import { addressPattern } from "./chain";
import { DuelHistory } from "./Duel";
import { amount, date, pageSize, shopFrom, weeklyFrom } from "./model";
import { cosmeticStyles } from "./catalog.mjs";
import {
  Availability,
  Metric,
  numericParam,
  Page,
  Pager,
  useView,
  type Status,
} from "./views";

export function Profile({
  status,
  connected,
  revision,
  params,
}: {
  status?: Status;
  connected?: string;
  revision: number;
  params: URLSearchParams;
}) {
  const rawAddress = params.get("address");
  const pilot = rawAddress
    ? addressPattern.test(rawAddress)
      ? rawAddress
      : undefined
    : connected;
  const week = numericParam(params, "week") ?? status?.week;
  const weekly = useView(
    pilot && week ? `weekly/${week}/0/${pilot}` : undefined,
    revision,
    weeklyFrom,
  );
  const [shopOffset, setShopOffset] = useState(0);
  const inventory = useView(
    pilot ? `shop/${shopOffset}/${pilot}` : undefined,
    revision,
    shopFrom,
  );
  return (
    <Page
      title="Pilot Profile"
      description="Public run history, duel results, cosmetic ownership, and weekly prizes."
    >
      <Availability status={status} />
      <form action="/app/pilot" className="profile-form">
        <label>
          Pilot address
          <input
            required
            name="address"
            defaultValue={pilot}
            pattern={addressPattern.source}
            spellCheck={false}
          />
        </label>
        <label>
          Week ID
          <input
            name="week"
            inputMode="numeric"
            pattern="[1-9][0-9]{0,15}"
            defaultValue={week}
          />
        </label>
        <button>Find pilot</button>
      </form>
      {rawAddress && !pilot && <p role="alert">Enter a valid pilot address.</p>}
      {pilot && (
        <>
          <p className="pilot-address">
            <code>{pilot}</code>
          </p>
          <section className="altair-panel">
            <h2>Week {week ?? "—"}</h2>
            {weekly.error && <p role="alert">{weekly.error}</p>}
            {weekly.data?.self ? (
              <>
                <div className="altair-metrics">
                  <Metric label="Best score" value={weekly.data.self.best} />
                  <Metric label="Placement" value={weekly.data.self.rank} />
                  <Metric
                    label="Prize"
                    value={amount(weekly.data.self.prize)}
                  />
                  <Metric
                    label="Claim status"
                    value={
                      weekly.data.self.claimed
                        ? "Claimed"
                        : weekly.data.self.prize === "0"
                          ? "No prize recorded"
                          : "Available"
                    }
                  />
                </div>
                <h3>Accepted attempts</h3>
                <ol>
                  {weekly.data.flights.map((flight) => (
                    <li key={flight.digest}>
                      <strong>{flight.score}</strong> ·{" "}
                      {date(flight.acceptedAt)} · Seed {flight.seed}
                      <details>
                        <summary>Verification details</summary>
                        <dl>
                          <dt>Replay digest</dt>
                          <dd>
                            <code>{flight.digest}</code>
                          </dd>
                          <dt>Verifier</dt>
                          <dd>
                            <code>{flight.verifier}</code>
                          </dd>
                          <dt>Attestation expiry</dt>
                          <dd>{date(flight.expiry)}</dd>
                        </dl>
                      </details>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p>No accepted weekly flights to display.</p>
            )}
            {status && week && week > status.first && (
              <a href={`/app/pilot?address=${pilot}&week=${week - 1}`}>
                Previous week
              </a>
            )}
          </section>
          <DuelHistory key={pilot} pilot={pilot} revision={revision} />
          <section className="altair-panel">
            <h2>Owned cosmetics</h2>
            {inventory.error && <p role="alert">{inventory.error}</p>}
            <ul>
              {inventory.data
                ?.filter((item) => item.buyer)
                .map((item) => (
                  <li key={item.id}>
                    {cosmeticStyles[item.style]?.label ?? "Aircraft cosmetic"} ·{" "}
                    {date(item.bought)}
                    {item.equipped && (
                      <>
                        {" "}
                        ·{" "}
                        <a href={`/app/practice?pilot=${pilot}`}>
                          Preview equipped livery
                        </a>
                      </>
                    )}
                  </li>
                ))}
            </ul>
            {inventory.data && !inventory.data.some((item) => item.buyer) && (
              <p>No owned cosmetics on this page.</p>
            )}
            <Pager
              offset={shopOffset}
              next={inventory.data?.length === pageSize}
              change={setShopOffset}
            />
          </section>
        </>
      )}
    </Page>
  );
}
