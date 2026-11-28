import { lazy, Suspense, useEffect, useState } from "react";
import {
  submitWeeklyFlight,
  transactionLink,
  verifierIsReady,
  weeklyVerifierConfigured,
} from "./chain";
import { amount, date, pageSize, weeklyFrom } from "./model";
import {
  Availability,
  Metric,
  numericParam,
  Page,
  Pager,
  useView,
  type ViewProps,
} from "./views";

const RankedFlight = lazy(() =>
  import("./RankedFlight").then(({ RankedFlight }) => ({
    default: RankedFlight,
  })),
);

const defaultShares = [30, 18, 13, 10, 8, 6, 5, 4, 3, 3];

export function Weekly({
  status,
  appearance,
  pilot,
  revision,
  canWrite,
  action,
  params,
  pilotOnNetwork,
  onRecorded,
  connect,
  connecting,
}: ViewProps & {
  params: URLSearchParams;
  pilotOnNetwork: boolean;
  onRecorded: () => void;
  connect: () => Promise<void>;
  connecting: boolean;
}) {
  const [offset, setOffset] = useState(0);
  const [verifierReady, setVerifierReady] = useState(false);
  const [flying, setFlying] = useState(false);
  const [receipt, setReceipt] = useState<{ score?: number; hash?: string }>();
  useEffect(() => {
    if (!weeklyVerifierConfigured) return;
    const controller = new AbortController();
    const refresh = () => {
      void verifierIsReady(controller.signal, "weekly").then(
        (ready) => {
          if (!controller.signal.aborted) setVerifierReady(ready);
        },
        () => {
          if (!controller.signal.aborted) setVerifierReady(false);
        },
      );
    };
    refresh();
    const timer = setInterval(refresh, 20_000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  const id =
    numericParam(params, "week") ??
    (status?.first ? Math.max(status.first, status.week) : undefined);
  const { data, error } = useView(
    id ? `weekly/${id}/${offset}/${pilot ?? "-"}` : undefined,
    revision,
    weeklyFrom,
  );
  const rewards =
    data?.shares ??
    defaultShares.map((share, index) => ({
      rank: index + 1,
      share: share * 100,
    }));
  return (
    <Page
      title="Weekly League"
      description="Three free ranked flights per address. Your best valid score sets your standing."
    >
      <Availability status={status} error={error} />
      {id && data === null && (
        <p role="status">No published record for week {id}.</p>
      )}
      {data && (
        <>
          <div className="altair-metrics">
            <Metric
              label="Ranked flights used"
              value={
                pilot ? `${data.self?.attempts ?? 0} / 3` : "Connect a pilot"
              }
            />
            <Metric label="Personal best" value={data.self?.best ?? "—"} />
            <Metric
              label={data.finalized ? "Snapshot" : "Current prize pool"}
              value={amount(data.finalized ? data.snapshot : data.pool)}
            />
            <Metric
              label={status && status.now < data.opens ? "Opens" : "Deadline"}
              value={date(
                status && status.now < data.opens ? data.opens : data.closes,
              )}
            />
          </div>
          {status && status.now >= data.opens && status.now < data.closes && (
            <p>{remaining(data.closes - status.now)} left to fly this week.</p>
          )}
          {status &&
            status.week === Number(data.id) &&
            status.now >= data.opens &&
            status.now < data.closes && (
              <section className="altair-panel">
                <h2>Fly this week</h2>
                {receipt && (
                  <p role="status">
                    Score recorded: {receipt.score}.{" "}
                    {receipt.hash && (
                      <a
                        href={transactionLink(receipt.hash)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View transaction
                      </a>
                    )}
                  </p>
                )}
                {(data.self?.attempts ?? 0) >= 3 ? (
                  <p>You’ve used all three weekly flights.</p>
                ) : status.paused ? (
                  <p>Weekly entries are paused.</p>
                ) : !verifierReady ? (
                  <p>Weekly flight sponsorship is unavailable.</p>
                ) : !pilot ? (
                  <button
                    type="button"
                    disabled={connecting}
                    onClick={() => void connect()}
                  >
                    {connecting ? "Connecting…" : "Connect Adena to fly"}
                  </button>
                ) : !pilotOnNetwork ? (
                  <p>Switch Adena to the game network to fly.</p>
                ) : !window.adena?.SignArbitrary ? (
                  <p>
                    Update Adena to a version that supports off-chain signing.
                  </p>
                ) : flying ? (
                  <Suspense
                    fallback={<p role="status">Loading the flight stage…</p>}
                  >
                    <RankedFlight
                      appearance={appearance}
                      seed={data.seed}
                      mode="weekly"
                      submit={async (replay) => {
                        setReceipt(
                          await submitWeeklyFlight(data.id, pilot, replay),
                        );
                        setFlying(false);
                        onRecorded();
                      }}
                    />
                  </Suspense>
                ) : (
                  <button onClick={() => setFlying(true)}>
                    Open weekly flight
                  </button>
                )}
                <p>
                  Approve the replay in Adena. Altair covers the submission
                  fees.
                </p>
              </section>
            )}
          {data.carryPending && (
            <p>Carry-forward updates after the previous week is finalized.</p>
          )}
          {status &&
            id &&
            status.week > id &&
            !data.finalized &&
            id === status.nextSnapshot && (
              <button
                disabled={!canWrite}
                onClick={() => void action("FinalizeWeek", [data.id])}
              >
                Snapshot this week
              </button>
            )}
          {data.self && BigInt(data.self.prize) > 0n && (
            <>
              <p>
                {amount(data.self.prize)} ·{" "}
                {data.self.claimed ? "Claimed" : "Available to claim"}
              </p>
              {!data.self.claimed && (
                <button
                  disabled={!canWrite}
                  onClick={() => void action("ClaimPrize", [data.id])}
                >
                  Claim weekly prize
                </button>
              )}
            </>
          )}
          <section className="altair-panel">
            <h2>Public standings</h2>
            {data.pilots.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Pilot</th>
                      <th>Best score</th>
                      <th>Flights used</th>
                      <th>Prize</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pilots.map((p) => (
                      <tr key={p.owner}>
                        <td>{p.rank}</td>
                        <td>
                          <a
                            href={`/app/pilot?address=${p.owner}&week=${data.id}`}
                          >
                            {p.owner}
                          </a>
                        </td>
                        <td>{p.best}</td>
                        <td>{p.attempts} / 3</td>
                        <td>
                          {p.prize === "0"
                            ? "—"
                            : `${amount(p.prize)} · ${p.claimed ? "Claimed" : "Available"}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No accepted attempts for this page.</p>
            )}
            <Pager
              offset={offset}
              next={offset + pageSize < data.count}
              change={setOffset}
            />
          </section>
          <section className="altair-panel">
            <h2>Pool accounting</h2>
            <div className="altair-metrics">
              <Metric label="Shop proceeds" value={amount(data.shop)} />
              <Metric label="Collected duel fees" value={amount(data.fees)} />
              <Metric
                label="Recorded deductions"
                value={amount(data.deductions)}
              />
              <Metric label="Realized revenue" value={amount(data.realized)} />
              <Metric
                label="Weekly allocation"
                value={amount(data.allocation)}
              />
              <Metric
                label="Retained allocation"
                value={amount(data.retained)}
              />
              <Metric label="Carry-in" value={amount(data.carryIn)} />
              <Metric
                label="Carry-out"
                value={
                  data.finalized ? amount(data.carryOut) : "After snapshot"
                }
              />
            </div>
          </section>
          {status && id && id > status.first && (
            <a className="altair-secondary" href={`/app/weekly?week=${id - 1}`}>
              Previous week
            </a>
          )}
        </>
      )}
      <section className="altair-panel">
        <h2>Flight and prize rules</h2>
        <p>
          Higher score wins. Equal scores favor the earlier accepted best, then
          address order. The weekly boundary is Monday at 00:00 UTC.
        </p>
        <p>
          Half of realized revenue funds the pool, with whole-ugnot rounding and
          unallocated shares carried into the next week. Escrow principal and
          stake refunds are excluded.
        </p>
        <ol className="altair-shares">
          {rewards.map(({ rank, share }) => (
            <li key={rank}>
              <span>Rank {rank}</span>
              <strong>{share / 100}%</strong>
            </li>
          ))}
        </ol>
        <p>
          A trusted verifier replays ranked flights and can misreport scores.
        </p>
      </section>
    </Page>
  );
}

function remaining(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60) % 24;
  if (days) return `${days}d ${hours}h`;
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
