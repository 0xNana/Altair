import { lazy, Suspense, useEffect, useState } from "react";
import {
  addressPattern,
  duelVerifierConfigured,
  verifierIsReady,
  verifyDuel,
} from "./chain";
import {
  amount,
  date,
  duelFlightsFrom,
  duelPayout,
  duelsFrom,
  pageSize,
  stakeFrom,
  type Rows,
} from "./model";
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
const duelRules =
  "The rival has 24 hours to join. Both pilots then have 24 hours to submit. A winner receives the pot less the 10% fee. Ties and two no-shows refund both stakes without a fee. With one valid run at the deadline, that pilot wins by forfeit. An unmatched invite refunds the creator after the join deadline.";

export function Duel({
  status,
  appearance,
  pilot,
  revision,
  canWrite,
  action,
  params,
}: ViewProps & { params: URLSearchParams }) {
  const id = numericParam(params, "id");
  const [rival, setRival] = useState("");
  const [stakeInput, setStake] = useState("");
  const [review, setReview] = useState<{
    rival: string;
    stake: bigint;
    reference: string;
  }>();
  const [joinReview, setJoinReview] = useState(false);
  const [verifierReady, setVerifierReady] = useState(false);
  const [flying, setFlying] = useState(false);
  useEffect(() => {
    if (!duelVerifierConfigured) return;
    const controller = new AbortController();
    function refresh() {
      void verifierIsReady(controller.signal)
        .then((ready) => {
          if (!controller.signal.aborted) setVerifierReady(ready);
        })
        .catch(() => {
          if (!controller.signal.aborted) setVerifierReady(false);
        });
    }
    refresh();
    const timer = setInterval(refresh, 20_000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, []);
  const depositsAvailable = verifierReady && Boolean(status?.duelKey);
  const { data, error } = useView(
    id ? `duel/${id}` : undefined,
    revision,
    duelPageFrom,
  );
  const duel = data?.duel;
  const stake = stakeFrom(stakeInput);
  const isParticipant =
    duel && (pilot === duel.creator || pilot === duel.rival);
  const credit =
    duel && (pilot === duel.creator ? duel.creatorCredit : duel.rivalCredit);
  const claimed =
    duel && (pilot === duel.creator ? duel.creatorClaimed : duel.rivalClaimed);
  const allowJoin = Boolean(
    duel &&
    status &&
    pilot === duel.rival &&
    !duel.joined &&
    !duel.settled &&
    status.now < duel.join &&
    !status.paused,
  );
  const ready = Boolean(
    duel &&
    status &&
    !duel.settled &&
    (duel.joined
      ? status.now >= duel.deadline || data?.flights.length === 2
      : status.now >= duel.join),
  );
  return (
    <Page
      title="Staked Duel"
      description="Challenge one rival to Strait Run. Duel flights use a separate allowance."
    >
      {!depositsAvailable && (
        <p role="status">
          Duel deposits are unavailable while the score verifier is offline.
        </p>
      )}
      <Availability status={status} error={error} />
      <div className="altair-grid">
        <section className="altair-panel">
          <h2>Create an invite</h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!stake || !addressPattern.test(rival) || rival === pilot)
                return;
              setReview((current) =>
                current?.rival === rival && current.stake === stake
                  ? current
                  : {
                      rival,
                      stake,
                      reference: crypto.randomUUID().replaceAll("-", ""),
                    },
              );
            }}
          >
            <label>
              Rival pilot address
              <input
                required
                value={rival}
                onChange={(event) => {
                  setRival(event.target.value.trim());
                  setReview(undefined);
                }}
                spellCheck={false}
              />
            </label>
            <label>
              Your stake in ugnot
              <input
                required
                inputMode="numeric"
                value={stakeInput}
                onChange={(event) => {
                  setStake(event.target.value);
                  setReview(undefined);
                }}
              />
            </label>
            <button
              disabled={
                !stake || !addressPattern.test(rival) || rival === pilot
              }
            >
              Review stake
            </button>
          </form>
          {review && (
            <div className="altair-review">
              <h3>Confirm creator deposit</h3>
              <p>
                Rival <code>{review.rival}</code>. Each pilot deposits{" "}
                {amount(review.stake)}.
              </p>
              <DuelAmounts stake={review.stake} />
              <p>{duelRules}</p>
              <button
                disabled={
                  !canWrite ||
                  !depositsAvailable ||
                  !status?.first ||
                  status.week < status.first ||
                  status.paused
                }
                onClick={() =>
                  void action(
                    "CreateDuel",
                    [review.rival, review.stake.toString(), review.reference],
                    review.stake,
                  )
                }
              >
                Confirm in Adena
              </button>
            </div>
          )}
        </section>
        <section className="altair-panel">
          <h2>Find an invite</h2>
          <form action="/app/duel">
            <label>
              Duel ID
              <input
                required
                name="id"
                inputMode="numeric"
                pattern="[1-9][0-9]{0,15}"
                defaultValue={id}
              />
            </label>
            <button>Open invite</button>
          </form>
          {id && data && !duel && <p>Duel {id} was not found.</p>}
          {duel && (
            <>
              <h3>Duel {duel.id}</h3>
              <p>
                Creator <code>{duel.creator}</code>
                <br />
                Rival <code>{duel.rival}</code>
              </p>
              <p>
                Creator deposited {amount(duel.stake)}.{" "}
                {duel.joined
                  ? "The rival’s matching deposit is confirmed."
                  : "Awaiting the rival’s matching deposit."}
              </p>
              <p>
                Join by {date(duel.join)}.
                {duel.deadline > 0 && ` Run deadline ${date(duel.deadline)}.`}
              </p>
              <DuelAmounts stake={BigInt(duel.stake)} />
              {data.flights.map((flight) => (
                <p key={flight.owner}>
                  <code>{flight.owner}</code> scored {flight.score}.
                </p>
              ))}
              {allowJoin && (
                <button onClick={() => setJoinReview((value) => !value)}>
                  Review matching stake
                </button>
              )}
              {allowJoin && joinReview && (
                <div className="altair-review">
                  <h3>Confirm rival deposit</h3>
                  <p>
                    Deposit {amount(duel.stake)} against{" "}
                    <code>{duel.creator}</code>.
                  </p>
                  <p>{duelRules}</p>
                  <button
                    disabled={!canWrite || !depositsAvailable}
                    onClick={() =>
                      void action("JoinDuel", [duel.id], BigInt(duel.stake))
                    }
                  >
                    Confirm in Adena
                  </button>
                </div>
              )}
              {duel.joined &&
                !duel.settled &&
                isParticipant &&
                pilot &&
                status &&
                status.now < duel.deadline &&
                !data.flights.some((flight) => flight.owner === pilot) &&
                (flying ? (
                  <Suspense
                    fallback={<p role="status">Loading the flight stage…</p>}
                  >
                    <RankedFlight
                      appearance={appearance}
                      seed={duel.seed}
                      submit={async (frames) => {
                        const attested = await verifyDuel(
                          duel.id,
                          pilot,
                          frames,
                        );
                        await action("SubmitDuel", [
                          duel.id,
                          String(duel.seed),
                          status.ruleset,
                          String(attested.score),
                          attested.digest,
                          String(attested.expiry),
                          attested.signature,
                        ]);
                      }}
                    />
                  </Suspense>
                ) : (
                  <button
                    disabled={!canWrite || !depositsAvailable}
                    onClick={() => setFlying(true)}
                  >
                    Open ranked flight
                  </button>
                ))}
              {ready && (
                <button
                  disabled={!canWrite}
                  onClick={() => void action("SettleDuel", [duel.id])}
                >
                  Settle duel
                </button>
              )}
              {duel.settled > 0 && (
                <p>
                  Settled: {duel.outcome.replaceAll("-", " ")}. Fee collected{" "}
                  {amount(duel.fee)}.
                  {duel.winner && (
                    <>
                      {" "}
                      Winner <code>{duel.winner}</code>.
                    </>
                  )}
                </p>
              )}
              {isParticipant && credit && credit !== "0" && (
                <p>
                  Your credit: {amount(credit)} ·{" "}
                  {claimed ? "Claimed" : "Available"}
                </p>
              )}
              {isParticipant && credit && credit !== "0" && !claimed && (
                <button
                  disabled={!canWrite}
                  onClick={() => void action("ClaimDuel", [duel.id])}
                >
                  Claim duel credit
                </button>
              )}
            </>
          )}
        </section>
      </div>
      <details className="altair-panel duel-rules">
        <summary>Escrow and timeout rules</summary>
        <p>{duelRules}</p>
        <p>
          Both deposits must clear before either pilot can fly. The fee rounds
          down to a whole ugnot. Adena shows network and storage fees
          separately.
        </p>
      </details>
      <DuelHistory pilot={pilot} revision={revision} />
    </Page>
  );
}

function duelPageFrom(rows: Rows) {
  return { duel: duelsFrom(rows)[0], flights: duelFlightsFrom(rows) };
}

export function DuelAmounts({ stake }: { stake: bigint }) {
  const { fee, payout } = duelPayout(stake);
  return (
    <div className="altair-metrics">
      <Metric label="Stake per pilot" value={amount(stake)} />
      <Metric label="10% duel fee" value={amount(fee)} />
      <Metric label="Winner payout" value={amount(payout)} />
    </div>
  );
}

export function DuelHistory({
  pilot,
  revision,
}: {
  pilot?: string;
  revision: number;
}) {
  const [offset, setOffset] = useState(0);
  const { data, error } = useView(
    pilot ? `duels/${pilot}/${offset}` : undefined,
    revision,
    duelsFrom,
  );
  if (!pilot) return null;
  return (
    <section className="altair-panel">
      <h2>Duel record</h2>
      {error ? (
        <p role="alert">{error}</p>
      ) : data?.length ? (
        <ul>
          {data.map((duel) => (
            <li key={duel.id}>
              <a href={`/app/duel?id=${duel.id}`}>Duel {duel.id}</a> ·{" "}
              {duel.settled
                ? duel.outcome.replaceAll("-", " ")
                : duel.joined
                  ? "Escrow funded"
                  : "Awaiting rival"}
            </li>
          ))}
        </ul>
      ) : (
        <p>{data ? "No duels on this page." : "Loading duel record…"}</p>
      )}
      <Pager
        offset={offset}
        next={data?.length === pageSize}
        change={setOffset}
      />
    </section>
  );
}
