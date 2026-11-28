import { useCallback, useState } from "react";
import { FlightStage } from "../src/arcade/FlightStage";
import { useFlightAudio } from "../src/arcade/flight-audio";
import type { AircraftAppearance } from "../src/arcade/aircraft-appearance";

export function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
    "",
  );
}

export function RankedFlight({
  seed,
  appearance,
  mode = "duel",
  submit,
}: {
  seed: number;
  appearance?: AircraftAppearance;
  mode?: "duel" | "weekly";
  submit: (replay: string) => Promise<void>;
}) {
  const audio = useFlightAudio();
  const [flight, setFlight] = useState<{ appearance?: AircraftAppearance }>();
  const [replay, setReplay] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const capture = useCallback(
    (frames: Uint8Array) => setReplay(bytesToHex(frames)),
    [],
  );

  async function send() {
    if (!replay || busy) return;
    setBusy(true);
    setError("");
    try {
      await submit(replay);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Replay submission failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="altair-practice">
      {flight ? (
        <FlightStage
          launch={1}
          seed={seed}
          appearance={flight.appearance}
          onLaunch={() => {
            setFlight(undefined);
            setReplay("");
          }}
          onReplay={capture}
          audio={audio}
        />
      ) : (
        <button
          onClick={() => {
            audio.unlock();
            setFlight({ appearance });
          }}
        >
          {mode === "weekly" ? "Launch weekly flight" : "Launch duel flight"}
        </button>
      )}
      {replay && (
        <p>
          Replay captured. The realm must confirm the score after verification.
        </p>
      )}
      {replay && (
        <button disabled={busy} onClick={() => void send()}>
          {busy
            ? "Verifying and submitting…"
            : `Verify and submit ${mode} flight`}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
