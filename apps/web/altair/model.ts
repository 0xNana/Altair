export type Rows = string[][];
export const pageSize = 20;
export const maxStake = 4_611_686_018_427_387_903n;

export function statusFrom(rows: Rows) {
  const [, now, week, first, nextSnapshot, paused, ruleset, denom, duelKey] =
    rows.find(([kind]) => kind === "status") ?? [];
  if (!now || !week || denom !== "ugnot" || ruleset !== "strait-run-v1") {
    throw new Error("The game server returned an incompatible status.");
  }
  return {
    now: Number(now),
    week: Number(week),
    first: Number(first),
    nextSnapshot: Number(nextSnapshot),
    paused: paused === "true",
    ruleset,
    duelKey,
  };
}

export function weeklyFrom(rows: Rows) {
  const header = rows.find(([kind]) => kind === "weekly");
  if (!header) return null;
  const [
    ,
    id,
    opens,
    closes,
    seed,
    finalized,
    pool,
    snapshot,
    carryIn,
    carryOut,
    shop,
    fees,
    deductions,
    realized,
    allocation,
    retained,
    reserved,
    claimed,
    count,
    carryPending,
  ] = header;
  const pilots = rows.filter(([kind]) => kind === "pilot").map(pilotFrom);
  const self = rows.find(([kind]) => kind === "self");
  return {
    id,
    opens: Number(opens),
    closes: Number(closes),
    seed: Number(seed),
    finalized: Number(finalized),
    pool,
    snapshot,
    carryIn,
    carryOut,
    shop,
    fees,
    deductions,
    realized,
    allocation,
    retained,
    reserved,
    claimed,
    count: Number(count),
    carryPending: carryPending === "true",
    pilots,
    self: self && pilotFrom(self),
    shares: rows
      .filter(([kind]) => kind === "share")
      .map(([, rank, share]) => ({ rank, share: Number(share) })),
    flights: rows.filter(([kind]) => kind === "flight").map(flightFrom),
  };
}

function pilotFrom(row: string[]) {
  const [, owner, rank, attempts, best, acceptedAt, prize, claimed] = row;
  return {
    owner,
    rank: Number(rank),
    attempts: Number(attempts),
    best,
    acceptedAt: Number(acceptedAt),
    prize,
    claimed: claimed === "true",
  };
}

function flightFrom(row: string[]) {
  const [, owner, seed, score, digest, verifier, expiry, acceptedAt] = row;
  return {
    owner,
    seed: Number(seed),
    score,
    digest,
    verifier,
    expiry: Number(expiry),
    acceptedAt: Number(acceptedAt),
  };
}

export function duelsFrom(rows: Rows) {
  return rows
    .filter(([kind]) => kind === "duel")
    .map((row) => {
      const [
        ,
        id,
        creator,
        rival,
        stake,
        seed,
        join,
        deadline,
        joined,
        settled,
        outcome,
        winner,
        fee,
        creatorCredit,
        rivalCredit,
        creatorClaimed,
        rivalClaimed,
      ] = row;
      return {
        id,
        creator,
        rival,
        stake,
        seed: Number(seed),
        join: Number(join),
        deadline: Number(deadline),
        joined: joined === "true",
        settled: Number(settled),
        outcome,
        winner,
        fee,
        creatorCredit,
        rivalCredit,
        creatorClaimed: creatorClaimed === "true",
        rivalClaimed: rivalClaimed === "true",
      };
    });
}

export function duelFlightsFrom(rows: Rows) {
  return rows.filter(([kind]) => kind === "duel-flight").map(flightFrom);
}

export function shopFrom(rows: Rows) {
  return rows
    .filter(([kind]) => kind === "item")
    .map(([, id, style, price, start, end, available, equipped]) => {
      const [, , buyer, paid, , bought] =
        rows.find(([kind, item]) => kind === "purchase" && item === id) ?? [];
      return {
        id,
        style,
        price,
        start: Number(start),
        end: Number(end),
        available: available === "true",
        buyer,
        paid,
        bought: Number(bought),
        equipped: equipped === "true",
      };
    });
}

export function stakeFrom(text: string) {
  if (!/^[1-9]\d{0,18}$/.test(text)) return null;
  const stake = BigInt(text);
  return stake <= maxStake ? stake : null;
}

export function duelPayout(stake: bigint) {
  const pot = stake * 2n;
  const fee = pot / 10n;
  return { fee, payout: pot - fee };
}

export function amount(number: string | bigint) {
  return BigInt(number).toLocaleString("en-US") + " ugnot";
}

export function date(seconds: number) {
  return (
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(seconds * 1000) + " UTC"
  );
}

export const liveryStyles: Record<string, { label: string; paint: number }> = {
  azure: { label: "Azure livery", paint: 0x65bee8 },
  ember: { label: "Ember livery", paint: 0xe99366 },
  frost: { label: "Frost livery", paint: 0xd4e8ed },
};

export function liveryFrom(rows: Rows) {
  const style = rows.find(([kind]) => kind === "livery")?.[2];
  return style ? liveryStyles[style] : undefined;
}
