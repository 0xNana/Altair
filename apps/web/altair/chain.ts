const rpc = import.meta.env.VITE_ALTAIR_RPC?.trim() as string | undefined;
const realm = import.meta.env.VITE_ALTAIR_REALM?.trim() as string | undefined;
export const chainId = import.meta.env.VITE_ALTAIR_CHAIN_ID?.trim() as
  | string
  | undefined;
const realmPattern = /^gno\.land\/r\/[a-z0-9_]+\/[a-z0-9_/]+$/;
export const configured = Boolean(
  rpc &&
  realm &&
  realmPattern.test(realm) &&
  (chainId === "onyx-1" || chainId === "dev"),
);
export const addressPattern = /^g1[023456789acdefghjklmnpqrstuvwxyz]{38}$/;
const hashPattern = /^[\da-fA-F]{64}$/;
export const shopCartKey = `altair-cart:${chainId}:${realm}`;

type WalletResult<T> = {
  code: number;
  status: string;
  message?: string;
  data?: T;
};
type Account = { address: string; chainId: string };
type Call = {
  messages: {
    type: "/vm.m_call";
    value: {
      caller: string;
      send: string;
      pkg_path: string;
      func: string;
      args: string[];
    };
  }[];
};
export type ContractCall = { fn: string; args: string[]; amount: bigint };

interface Adena {
  AddEstablish(name: string): Promise<WalletResult<unknown>>;
  GetAccount(): Promise<WalletResult<Account>>;
  SignArbitrary?(request: { signer: string; data: string }): Promise<
    WalletResult<{
      signature: { pubKey: { value: string }; signature: string };
    }>
  >;
  DoContract(request: Call): Promise<WalletResult<{ hash: string }>>;
}

declare global {
  interface Window {
    adena?: Adena;
  }
}

function wallet() {
  if (!window.adena)
    throw new Error("Install or enable the Adena browser wallet.");
  return window.adena;
}

export async function readAccount() {
  const response = await wallet().GetAccount();
  const account = response.data;
  if (
    response.code !== 0 ||
    !account ||
    !addressPattern.test(account.address)
  ) {
    throw new Error(
      response.message || "Adena did not return a pilot address.",
    );
  }
  return account;
}

export async function connectWallet() {
  const response = await wallet().AddEstablish("Altair");
  if (response.code !== 0)
    throw new Error(response.message || "Wallet connection declined.");
  return readAccount();
}

let networkCheck: Promise<void> | undefined;

function rpcUrl(endpoint: string) {
  if (!rpc) throw new Error("The game server has not been configured.");
  const base = new URL(
    rpc.endsWith("/") ? rpc : rpc + "/",
    window.location.origin,
  );
  return new URL(endpoint, base);
}

class RpcError extends Error {
  constructor(
    message: string,
    readonly missingTransaction: boolean,
  ) {
    super(message);
  }
}

async function rpcResult<T>(
  method: string,
  params: Record<string, string>,
  signal?: AbortSignal,
) {
  if (!configured || !rpc)
    throw new Error("Altair’s game server hasn’t been configured.");
  const url = rpcUrl(method);
  for (const [key, value] of Object.entries(params))
    url.searchParams.set(key, value);
  const requestTimeout = AbortSignal.timeout(8_000);
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, requestTimeout]) : requestTimeout,
    cache: "no-store",
  });
  if (!response.ok) throw new Error("The game server is unavailable.");
  const body = (await response.json()) as {
    result?: T;
    error?: { message?: string; data?: string };
  };
  if (!body.result) {
    const detail =
      body.error?.data ||
      body.error?.message ||
      "The game server returned an unreadable response.";
    throw new RpcError(
      detail,
      method === "tx" && /Could not find tx result for hash/i.test(detail),
    );
  }
  return body.result;
}

async function checkNetwork() {
  networkCheck ??= rpcResult<{ node_info: { network: string } }>("status", {})
    .then(({ node_info }) => {
      if (node_info.network !== chainId)
        throw new Error("The game server is connected to the wrong network.");
    })
    .catch((error: unknown) => {
      networkCheck = undefined;
      throw error;
    });
  return networkCheck;
}

export async function readView(path: string, signal?: AbortSignal) {
  await checkNetwork();
  const { response } = await rpcResult<{
    response: {
      ResponseBase: { Data?: string; Error?: unknown; Log?: string };
    };
  }>(
    "abci_query",
    { path: '"vm/qrender"', data: btoa(realm + ":" + path) },
    signal,
  );
  const result = response.ResponseBase;
  if (result.Error)
    throw new Error(result.Log || "The game server rejected the request.");
  if (!result.Data) return [];
  return atob(result.Data)
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("|"));
}

export async function readNativeBalance(address: string, signal?: AbortSignal) {
  if (!addressPattern.test(address)) throw new Error("Invalid pilot address.");
  await checkNetwork();
  const { response } = await rpcResult<{
    response: { ResponseBase: { Data?: string; Error?: unknown } };
  }>(
    "abci_query",
    { path: JSON.stringify("bank/balances/" + address) },
    signal,
  );
  if (response.ResponseBase.Error)
    throw new Error("Couldn’t check your GNOT balance.");
  const balances = atob(response.ResponseBase.Data ?? "");
  return BigInt(balances.match(/(?:^|[,\s"])(\d+)ugnot\b/)?.[1] ?? "0");
}

export function hashForLink(hash: string) {
  if (hashPattern.test(hash)) return hash.toUpperCase();
  const bytes = atob(hash);
  if (bytes.length !== 32)
    throw new Error("Wallet returned an invalid transaction hash.");
  return [...bytes]
    .map((byte) => byte.charCodeAt(0).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

export function transactionLink(hash: string) {
  return rpc ? rpcUrl("tx?hash=0x" + hashForLink(hash)).href : undefined;
}

export async function sendCalls(address: string, calls: ContractCall[]) {
  const packagePath = realm;
  if (!configured || !packagePath)
    throw new Error("The game network has not been configured.");
  if (!calls.length) throw new Error("There are no items to check out.");
  await checkNetwork();
  const current = await readAccount();
  if (current.address !== address || current.chainId !== chainId) {
    throw new Error(
      "Select the connected pilot and correct network in Adena, then reconnect.",
    );
  }
  const response = await wallet().DoContract({
    messages: calls.map(({ fn, args, amount }) => ({
      type: "/vm.m_call",
      value: {
        caller: address,
        send: amount > 0n ? amount + "ugnot" : "",
        pkg_path: packagePath,
        func: fn,
        args,
      },
    })),
  });
  if (response.code !== 0 || !response.data?.hash) {
    throw new Error(
      response.message || "Adena did not return a transaction hash.",
    );
  }
  return hashForLink(response.data.hash);
}

export class TransactionRejected extends Error {}

export async function checkDelivery(hash: string, signal?: AbortSignal) {
  try {
    const result = await rpcResult<{
      height: string;
      tx_result: { ResponseBase: { Error?: unknown; Log?: string } };
    }>("tx", { hash: "0x" + hashForLink(hash), prove: "false" }, signal);
    const delivery = result.tx_result?.ResponseBase;
    if (!/^[1-9]\d*$/.test(result.height) || !delivery)
      throw new Error("The RPC returned an invalid delivery response.");
    if (delivery.Error)
      throw new TransactionRejected(
        delivery.Log || "The network rejected the transaction.",
      );
    return true;
  } catch (error) {
    if (error instanceof RpcError && error.missingTransaction) return false;
    throw error;
  }
}

export async function submitCall(
  address: string,
  fn: string,
  args: string[],
  amount: bigint,
  pending: (hash: string) => void,
) {
  const hash = await sendCalls(address, [{ fn, args, amount }]);
  pending(hash);
  for (let attempt = 0; attempt < 4; attempt++) {
    if (await checkDelivery(hash)) return true;
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return false;
}

const verifierUrl = import.meta.env.VITE_ALTAIR_DUEL_VERIFIER?.trim() as
  | string
  | undefined;
export const duelVerifierConfigured = Boolean(configured && verifierUrl);
export const weeklyVerifierConfigured = Boolean(configured && verifierUrl);

function verifierEndpoint(path: string) {
  if (!verifierUrl) throw new Error("Score verifier is unavailable.");
  return new URL(
    path,
    new URL(
      verifierUrl.endsWith("/") ? verifierUrl : verifierUrl + "/",
      location.origin,
    ),
  );
}

export async function verifierIsReady(
  signal: AbortSignal,
  mode: "duel" | "weekly" = "duel",
) {
  if (!verifierUrl) return false;
  const response = await fetch(verifierEndpoint("status"), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    cache: "no-store",
  });
  if (!response.ok) return false;
  const body = (await response.json()) as {
    chain?: string;
    realm?: string;
    duel?: boolean;
    weekly?: boolean;
  };
  return body.chain === chainId && body.realm === realm && body[mode] === true;
}

async function sendReplay(mode: "duel" | "weekly", payload: object) {
  const response = await fetch(verifierEndpoint(mode), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(mode === "duel" ? 15000 : 35000),
  });
  const body = await response.json();
  if (!response.ok)
    throw new Error(body?.error || "The verifier rejected the replay.");
  return body;
}

export async function verifyDuel(id: string, pilot: string, frames: string) {
  const body = (await sendReplay("duel", { id, pilot, frames })) as {
    score: number;
    digest: string;
    expiry: number;
    signature: string;
    error?: string;
  };
  if (
    !Number.isSafeInteger(body.score) ||
    !Number.isSafeInteger(body.expiry) ||
    !/^[0-9a-f]{64}$/.test(body.digest) ||
    !/^[0-9a-f]{128}$/.test(body.signature)
  ) {
    throw new Error("The verifier returned invalid evidence.");
  }
  return body;
}

export async function submitWeeklyFlight(
  id: string,
  pilot: string,
  frames: string,
) {
  if (!chainId || !realm || !weeklyVerifierConfigured)
    throw new Error("Weekly flight submission is unavailable.");
  const adena = wallet();
  if (!adena.SignArbitrary)
    throw new Error(
      "Update Adena to a version that supports off-chain message signing.",
    );
  const account = await readAccount();
  if (account.address !== pilot || account.chainId !== chainId) {
    throw new Error(
      "Select the same pilot and network in Adena, then reconnect.",
    );
  }
  const replay = Uint8Array.from(frames.match(/.{2}/g) ?? [], (byte) =>
    Number.parseInt(byte, 16),
  );
  const hash = await crypto.subtle.digest("SHA-256", replay);
  const digest = Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const data = `Authorize Altair weekly flight
Origin: ${location.origin}
Network: ${chainId}
Game: ${realm}
Pilot: ${pilot}
Week: ${id}
Replay: ${digest}`;
  const result = await adena.SignArbitrary({ signer: pilot, data });
  const proof = result.data?.signature;
  if (result.code !== 0 || !proof?.pubKey?.value || !proof.signature) {
    throw new Error(
      result.message || "Weekly flight authorization was declined.",
    );
  }
  const confirmed = (await sendReplay("weekly", {
    id,
    pilot,
    frames,
    proof: { publicKey: proof.pubKey.value, signature: proof.signature },
  })) as { score?: number; digest?: string; hash?: string };
  if (
    confirmed.digest !== digest ||
    !Number.isSafeInteger(confirmed.score) ||
    (confirmed.hash && !hashPattern.test(confirmed.hash))
  ) {
    throw new Error("The verifier did not confirm this flight.");
  }
  return confirmed;
}
