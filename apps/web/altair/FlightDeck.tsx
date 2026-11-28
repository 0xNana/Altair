import {
  ArrowRight,
  ArrowUpRight,
  CircleUserRound,
  Palette,
  Swords,
  Trophy,
} from "lucide-react";
import { configured } from "./chain";
import { amount, date, weeklyFrom } from "./model";
import { useView, type Status } from "./views";

const activities = [
  {
    href: "/app/weekly",
    title: "Weekly League",
    description: "Check your rank and weekly rewards.",
    Icon: Trophy,
  },
  {
    href: "/app/duel",
    title: "Duels",
    description: "Send an invite or look up an existing duel.",
    Icon: Swords,
  },
  {
    href: "/app/shop",
    title: "Shop",
    description: "Browse paint, wings, engines, and tail upgrades.",
    Icon: Palette,
  },
  {
    href: "/app/pilot",
    title: "Pilot Profile",
    description: "Look up scores, duel history, and owned aircraft cosmetics.",
    Icon: CircleUserRound,
  },
];

export function FlightDeck({
  status,
  error,
  revision,
}: {
  status?: Status;
  error?: string;
  revision: number;
}) {
  const open = status && status.first > 0 && status.week >= status.first;
  const league = useView(
    open ? `weekly/${status.week}/0/-` : undefined,
    revision,
    weeklyFrom,
  );

  let leagueMessage;
  if (!configured || error || league.error) {
    leagueMessage = "Live standings are unavailable.";
  } else if (!status || (open && !league.data)) {
    leagueMessage = "Loading weekly league…";
  } else if (!open) {
    leagueMessage = "The league hasn’t opened yet.";
  }

  return (
    <main id="main" tabIndex={-1} className="altair-page deck">
      <h1>Flight Deck</h1>
      <div className="deck-top">
        <section className="deck-feature" aria-labelledby="deck-practice">
          <div>
            <h2 id="deck-practice">Strait Run</h2>
            <p>Unlimited solo practice. No wallet required.</p>
            <a className="altair-primary" href="/app/practice">
              Launch practice <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </section>
        <section className="deck-league" aria-labelledby="deck-league">
          <div className="deck-league-icon">
            <Trophy size={21} aria-hidden="true" />
          </div>
          <h2 id="deck-league">This week</h2>
          {league.data ? (
            <dl>
              <div>
                <dt>Prize pool</dt>
                <dd>{amount(league.data.pool)}</dd>
              </div>
              <div>
                <dt>Closes</dt>
                <dd>{date(league.data.closes)}</dd>
              </div>
            </dl>
          ) : (
            <p role="status">{leagueMessage}</p>
          )}
          <a href="/app/weekly">
            View standings <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </section>
      </div>

      <section className="deck-activities" aria-labelledby="deck-activities">
        <h2 id="deck-activities">Play and compete</h2>
        <div className="deck-grid">
          {activities.map(({ href, title, description, Icon }) => (
            <a className="deck-card" href={href} key={href}>
              <Icon aria-hidden="true" size={21} />
              <ArrowUpRight
                className="deck-arrow"
                size={17}
                aria-hidden="true"
              />
              <h3>{title}</h3>
              <p>{description}</p>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
