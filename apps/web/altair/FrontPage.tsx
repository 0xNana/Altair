import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";

const modes = [
  {
    title: "Practice",
    description: "Learn the route and fly again as often as you like.",
    href: "/app/practice",
    image: "/art/strait-run-flight.webp",
  },
  {
    title: "Weekly League",
    description:
      "Three ranked flights a week. Your best score sets your place.",
    href: "/app/weekly",
    image: "/art/strait-run-weekly.webp",
  },
  {
    title: "Duels",
    description:
      "Challenge another pilot on the same course with equal stakes.",
    href: "/app/duel",
    image: "/art/strait-run-duel.webp",
  },
];

export function FrontPage() {
  return (
    <main id="main" tabIndex={-1} className="front-page">
      <section className="front-hero" aria-labelledby="front-title">
        <picture className="front-hero-art">
          <source
            media="(max-width: 640px)"
            srcSet="/art/strait-run-hero-mobile.webp"
          />
          <img
            src="/art/strait-run-hero.webp"
            alt=""
            width="1672"
            height="941"
            fetchPriority="high"
          />
        </picture>
        <div className="front-frame front-hero-content">
          <div className="front-brief">
            <p className="altair-kicker">Strait Run</p>
            <h1 id="front-title">
              Own the <em>strait.</em>
            </h1>
            <p className="front-summary">
              A 75-second arcade dogfight through a canyon. Break five waves and
              make it to extraction.
            </p>
            <div className="altair-actions">
              <a className="altair-primary" href="/app">
                Play Altair <ArrowRight size={18} aria-hidden="true" />
              </a>
              <a
                className="altair-secondary front-practice"
                href="/app/practice"
              >
                Launch practice
              </a>
            </div>
          </div>
        </div>
        <div className="front-frame front-hero-footer">
          <a href="#modes">
            <ArrowDown size={15} aria-hidden="true" /> Game modes
          </a>
          <span>Free practice · No wallet required</span>
        </div>
      </section>

      <section
        className="front-frame front-modes"
        id="modes"
        aria-labelledby="modes-title"
      >
        <h2 id="modes-title">Ways to fly</h2>
        <div className="front-mode-grid">
          {modes.map(({ title, description, href, image }) => (
            <a className="front-mode" key={href} href={href}>
              <img src={image} alt="" loading="lazy" />
              <div>
                <h3>{title}</h3>
                <ArrowUpRight size={21} aria-hidden="true" />
                <p>{description}</p>
              </div>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
