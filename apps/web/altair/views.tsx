import { useEffect, useState, type ReactNode } from "react";
import { configured, readView } from "./chain";
import { pageSize, type statusFrom, type Rows } from "./model";
import type { AircraftAppearance } from "../src/arcade/aircraft-appearance";

type Action = (fn: string, args: string[], amount?: bigint) => Promise<void>;

export type Status = ReturnType<typeof statusFrom>;
export type ViewProps = {
  status?: Status;
  revision: number;
  pilot?: string;
  appearance?: AircraftAppearance;
  canWrite: boolean;
  action: Action;
};

export function useView<T>(
  path: string | undefined,
  revision: number,
  parse: (rows: Rows) => T,
): { data?: T; error?: string } {
  const [state, setState] = useState<{
    path: string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!path || !configured) return;
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (!path || controller.signal.aborted || busy) return;
      busy = true;
      try {
        const rows = await readView(path, controller.signal);
        if (!controller.signal.aborted) setState({ path, data: parse(rows) });
      } catch (error) {
        if (!controller.signal.aborted)
          setState({ path, error: message(error) });
      } finally {
        busy = false;
      }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 20_000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [path, revision, parse]);
  return state?.path === path ? (state ?? {}) : {};
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : "The request failed.";
}

export function Page({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="altair-page" id="main" tabIndex={-1}>
      <h1>{title}</h1>
      <p className="altair-lead">{description}</p>
      {children}
    </main>
  );
}

export function Availability({
  status,
  error,
}: {
  status?: Status;
  error?: string;
}) {
  if (error) return <p role="alert">{error}</p>;
  if (!configured) return <p role="status">Live game data is unavailable.</p>;
  if (!status) return <p role="status">Connecting to the game server…</p>;
  if (!status.first) return <p role="status">The league hasn’t opened yet.</p>;
  return null;
}

export function numericParam(params: URLSearchParams, key: string) {
  const raw = params.get(key);
  if (!raw || !/^[1-9]\d{0,15}$/.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : undefined;
}

export function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="altair-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function Pager({
  offset,
  next,
  change,
}: {
  offset: number;
  next: boolean;
  change: (offset: number) => void;
}) {
  if (!offset && !next) return null;
  return (
    <div className="altair-actions">
      <button disabled={!offset} onClick={() => change(offset - pageSize)}>
        Previous page
      </button>
      <button disabled={!next} onClick={() => change(offset + pageSize)}>
        Next page
      </button>
    </div>
  );
}
