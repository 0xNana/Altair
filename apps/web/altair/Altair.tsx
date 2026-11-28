import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowUpRight, Wallet } from "lucide-react";
import { AppShell, appRoutes } from "./AppShell";
import {
  addressPattern,
  chainId,
  configured,
  connectWallet,
  readAccount,
  submitCall,
  transactionLink,
} from "./chain";
import { Duel } from "./Duel";
import { FlightDeck } from "./FlightDeck";
import { FrontPage } from "./FrontPage";
import { loadoutFrom, statusFrom } from "./model";
import { Profile } from "./Profile";
import { Shop } from "./Shop";
import { message, useView } from "./views";
import { Weekly } from "./Weekly";

const Practice = lazy(() =>
  import("./Practice").then(({ Practice }) => ({ default: Practice })),
);
export function Altair() {
  const path = location.pathname.replace(/\/$/, "") || "/";
  const current =
    appRoutes.find(({ href }) => href.slice(4) === path)?.href ?? path;
  const inApp = current === "/app" || current.startsWith("/app/");
  const practice = current === "/app/practice";
  const usesWallet = inApp && !practice;
  const params = new URLSearchParams(location.search);
  const [account, setAccount] =
    useState<Awaited<ReturnType<typeof connectWallet>>>();
  const [walletError, setWalletError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [revision, setRevision] = useState(0);
  const [transaction, setTransaction] = useState<{
    status: string;
    hash?: string;
    error?: boolean;
  }>();
  const inFlight = useRef(false);
  const chain = useView(
    usesWallet ? "status" : undefined,
    revision,
    statusFrom,
  );
  const pilot = account?.address;
  const flightPilot = practice ? params.get("pilot") : pilot;
  const validFlightPilot = flightPilot && addressPattern.test(flightPilot);
  const loadout = useView(
    (practice || current === "/app/weekly" || current === "/app/duel") &&
      validFlightPilot
      ? "livery/" + flightPilot
      : undefined,
    revision,
    loadoutFrom,
  );
  const canWrite = Boolean(
    configured && pilot && account?.chainId === chainId && !inFlight.current,
  );

  useEffect(() => {
    const title = appRoutes.find(({ href }) => current === href)?.label;
    document.title =
      current === "/" || !title ? "Altair · Strait Run" : title + " · Altair";
    if (!usesWallet || !window.adena) return;
    let active = true;
    void readAccount()
      .then((account) => {
        if (active) setAccount(account);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [current, usesWallet]);

  async function connect() {
    setConnecting(true);
    setWalletError("");
    try {
      setAccount(await connectWallet());
    } catch (error) {
      setWalletError(message(error));
    } finally {
      setConnecting(false);
    }
  }

  async function transact(fn: string, args: string[], sent = 0n) {
    if (!pilot || inFlight.current) return;
    inFlight.current = true;
    let hash: string | undefined;
    setTransaction({ status: "Waiting for Adena approval…" });
    try {
      const confirmed = await submitCall(
        pilot,
        fn,
        args,
        sent,
        (pendingHash) => {
          hash = pendingHash;
          setTransaction({
            status: "Transaction submitted. Checking delivery…",
            hash,
          });
        },
      );
      setTransaction({
        status: confirmed
          ? "Transaction confirmed."
          : "Transaction submitted. Delivery is still pending.",
        hash,
      });
    } catch (error) {
      setTransaction({ status: message(error), error: true, hash });
    } finally {
      inFlight.current = false;
      setRevision((value) => value + 1);
    }
  }

  const skipLink = (
    <a className="skip-link" href="#main">
      Skip to content
    </a>
  );

  if (!inApp) {
    return (
      <>
        {skipLink}
        <header className="altair-header front-header">
          <a className="altair-brand" href="/" aria-label="Altair home">
            <span aria-hidden="true" />
            ALTAIR
          </a>
          <nav aria-label="Primary">
            <a href="#modes">Game modes</a>
            <a className="header-play" href="/app">
              Play now <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </nav>
        </header>
        <FrontPage />
        <footer className="altair-footer">
          <span>Altair · Strait Run</span>
          <a href="/app">
            Open flight deck <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </footer>
      </>
    );
  }

  let body: ReactNode;
  if (practice) {
    body =
      configured && validFlightPilot && !loadout.data && !loadout.error ? (
        <main className="altair-page" id="main" tabIndex={-1} role="status">
          Loading equipped aircraft…
        </main>
      ) : (
        <Suspense
          fallback={
            <main className="altair-page" id="main" tabIndex={-1} role="status">
              Loading Strait Run…
            </main>
          }
        >
          {loadout.error && (
            <p className="altair-feedback" role="status">
              Equipped aircraft unavailable. Practice will use stock parts.
            </p>
          )}
          <Practice appearance={loadout.data?.appearance} />
        </Suspense>
      );
  } else if (current === "/app/weekly") {
    body = (
      <Weekly
        appearance={loadout.data?.appearance}
        connect={connect}
        connecting={connecting}
        pilotOnNetwork={Boolean(pilot && account?.chainId === chainId)}
        onRecorded={() => setRevision((value) => value + 1)}
        status={chain.data}
        pilot={pilot}
        revision={revision}
        canWrite={canWrite}
        action={transact}
        params={params}
      />
    );
  } else if (current === "/app/duel") {
    body = (
      <Duel
        appearance={loadout.data?.appearance}
        status={chain.data}
        pilot={pilot}
        revision={revision}
        canWrite={canWrite}
        action={transact}
        params={params}
      />
    );
  } else if (current === "/app/shop") {
    body = (
      <Shop
        checkout={params.has("checkout")}
        connect={connect}
        connecting={connecting}
        status={chain.data}
        pilot={pilot}
        revision={revision}
        canWrite={canWrite}
        action={transact}
      />
    );
  } else if (current === "/app/pilot") {
    body = (
      <Profile
        status={chain.data}
        connected={pilot}
        revision={revision}
        params={params}
      />
    );
  } else {
    body = (
      <FlightDeck status={chain.data} error={chain.error} revision={revision} />
    );
  }

  const wallet = usesWallet && (
    <button
      className="wallet-button"
      type="button"
      onClick={() => void connect()}
      disabled={connecting}
      title={pilot}
    >
      <Wallet size={17} aria-hidden="true" />
      {connecting
        ? "Connecting…"
        : pilot
          ? pilot.slice(0, 9) + "…" + pilot.slice(-5)
          : "Connect wallet"}
    </button>
  );

  return (
    <>
      {skipLink}
      <AppShell current={current} wallet={wallet}>
        {walletError && (
          <p className="altair-feedback" role="alert">
            {walletError}
          </p>
        )}
        {account && configured && account.chainId !== chainId && (
          <p className="altair-feedback" role="alert">
            Switch Adena to {chainId}, then select the wallet button to refresh.
          </p>
        )}
        {usesWallet && current !== "/app" && chain.error && (
          <p className="altair-feedback" role="alert">
            {chain.error}
          </p>
        )}
        {transaction && (
          <p
            className="altair-feedback"
            role={transaction.error ? "alert" : "status"}
          >
            {transaction.status}{" "}
            {transaction.hash && (
              <a
                href={transactionLink(transaction.hash)}
                target="_blank"
                rel="noreferrer"
              >
                View transaction
              </a>
            )}
          </p>
        )}
        {body}
      </AppShell>
    </>
  );
}
