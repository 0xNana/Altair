import { useMemo, useState } from "react";
import { FlightStage } from "../src/arcade/FlightStage";
import {
  flightEnvironments,
  type FlightEnvironment,
} from "../src/arcade/flight-environments";
import { useFlightAudio } from "../src/arcade/flight-audio";

export function Practice({ paint }: { paint?: number }) {
  const audio = useFlightAudio();
  const [environment, selectEnvironment] = useState<FlightEnvironment>(
    flightEnvironments.goldenHour,
  );
  const [flight, setFlight] = useState<{
    launch: number;
    environment: FlightEnvironment;
    paint?: number;
  }>({ launch: 0, environment });

  const appearance = useMemo(
    () =>
      flight.paint === undefined
        ? undefined
        : {
            paint: flight.paint,
            wings: 0,
            engines: 0,
            tail: 0,
          },
    [flight.paint],
  );

  function launch() {
    audio.unlock();
    setFlight(({ launch }) => ({ launch: launch + 1, environment, paint }));
  }

  return (
    <main id="main" tabIndex={-1} className="altair-page altair-practice">
      <p className="altair-kicker">Solo practice · Unranked · Unlimited</p>
      <FlightStage
        key={flight.launch}
        launch={flight.launch}
        onLaunch={launch}
        environment={flight.environment}
        appearance={appearance}
        audio={audio}
        practiceOptions={
          <fieldset className="flight-environments">
            <legend>Practice environment</legend>
            {Object.values(flightEnvironments).map((option) => (
              <label className="flight-environment" key={option.name}>
                <input
                  type="radio"
                  name="altair-environment"
                  className="sr-only"
                  checked={environment === option}
                  onChange={() => selectEnvironment(option)}
                />
                <span
                  className="flight-environment-swatch"
                  aria-hidden="true"
                  style={{ backgroundImage: option.sky }}
                />
                {option.name}
              </label>
            ))}
          </fieldset>
        }
      />
      <footer className="arcade-controls" aria-label="Flight controls">
        <span>
          <kbd>WASD</kbd> or <kbd>↑ ← ↓ →</kbd> Steer
        </span>
        <span>
          <kbd>Space</kbd> Fire
        </span>
        <span>
          <kbd>Esc</kbd> Pause
        </span>
        <span className="arcade-controls-mode">
          No wallet needed · No weekly flights used
        </span>
      </footer>
    </main>
  );
}
