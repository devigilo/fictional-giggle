import DraftBeat from "./components/DraftBeat";

export default function HomePage() {
  return (
    <>
      <div className="atmosphere" aria-hidden="true">
        <div className="fog fog-a" />
        <div className="fog fog-b" />
        <div className="grain" />
      </div>

      <nav className="top-nav" aria-label="Experiment pages">
        <span className="top-nav-current" aria-current="page">
          Writing loop
        </span>
        <a href="/sheet.html">IF Sheet</a>
      </nav>

      <header className="hero">
        <p className="brand">Interactive Fiction Experiment 1</p>
        <h1>Write like you’re already playing.</h1>
        <p className="lede">
          For authors drafting an interactive fiction app: stay inside the scene,
          take a choice as the player would, then write what the story owes them.
          Story beats here are LLM-generated — swap providers below.
        </p>
        <div className="cta-row">
          <a className="btn primary" href="#playwrite">
            Draft a beat
          </a>
          <a className="btn ghost" href="/sheet.html">
            Open IF Sheet
          </a>
        </div>
      </header>

      <main>
        <section id="loop" className="section loop">
          <div className="section-inner">
            <h2>The writing loop</h2>
            <p className="section-lede">
              Same stance as play — inhabit, choose, answer — only now you’re
              drafting the next moment instead of consuming it.
            </p>

            <div className="beats" role="list">
              <article className="beat" role="listitem">
                <span className="beat-index">01</span>
                <h3>Stand in the scene</h3>
                <p>
                  Write from where the player is standing. Mood, pressure, and
                  what’s unfinished come before outlining the whole map.
                </p>
              </article>
              <article className="beat" role="listitem">
                <span className="beat-index">02</span>
                <h3>Choose as they would</h3>
                <p>
                  Offer a few real forks, then take one yourself. Playing the
                  choice tells you which line actually earns its place.
                </p>
              </article>
              <article className="beat" role="listitem">
                <span className="beat-index">03</span>
                <h3>Answer in play</h3>
                <p>
                  Draft the consequence while the choice is still warm. You’re
                  still the author — you’re just writing at player speed.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="playwrite" className="section playwrite">
          <div className="section-inner">
            <h2>Draft a beat</h2>
            <p className="section-lede">
              A tiny play-write pass backed by an LLM. Read as the player, pick a
              fork, then let the model answer from inside that choice. Default
              provider is OpenAI; Anthropic, Gemini, and offline Mock are
              available.
            </p>
            <DraftBeat />
          </div>
        </section>

        <section className="section close">
          <div className="section-inner">
            <h2>Keep it light</h2>
            <p>
              This experiment stays on the surface of the stance: write interactive
              fiction by moving through it. Engines, graphs, and deep tooling can
              wait — first make drafting feel like a turn of play. When API keys
              are unset, Mock sample text keeps the loop playable.
            </p>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="section-inner footer-inner">
          <span>Interactive Fiction Experiment 1</span>
          <span className="dot" aria-hidden="true" />
          <span>Author-as-player · LLM sketch</span>
          <span className="dot" aria-hidden="true" />
          <a href="/sheet.html">IF Sheet</a>
        </div>
      </footer>
    </>
  );
}
