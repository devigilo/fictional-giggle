(() => {
  // Pre-filled choice pairs only. Scenarios that would elicit them are withheld.
  const CANDIDATES = [
    {
      tag: "Harbor",
      a: "Slip the note into your coat",
      b: "Leave it under the lantern",
    },
    {
      tag: "Threshold",
      a: "Knock once and wait",
      b: "Push the door without knocking",
    },
    {
      tag: "Tide",
      a: "Tell them the truth about the tide",
      b: "Invent a safer hour",
    },
    {
      tag: "Road",
      a: "Follow the wet footprints inland",
      b: "Stay on the road until dawn",
    },
    {
      tag: "Market",
      a: "Offer the last coin",
      b: "Keep it and walk past",
    },
    {
      tag: "Stranger",
      a: "Ask for their name",
      b: "Pretend you already know it",
    },
    {
      tag: "Archive",
      a: "Read the sealed page aloud",
      b: "Burn it before anyone else can",
    },
    {
      tag: "Bridge",
      a: "Cross while the fog is thick",
      b: "Wait for a clearer span",
    },
  ];

  const INITIAL_COUNT = 5;

  const state = {
    cards: [],
    activeIndex: 0,
    drawOrder: [],
    drawPos: 0,
  };

  const slot = document.getElementById("card-slot");
  const positionEl = document.getElementById("card-position");
  const drawBtn = document.getElementById("draw-card");
  const prevBtn = document.getElementById("prev-card");
  const nextBtn = document.getElementById("next-card");

  function shuffle(list) {
    const order = list.slice();
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  function makeCard(source, id) {
    return {
      id,
      tag: source.tag,
      a: source.a,
      b: source.b,
      scenario: "",
    };
  }

  function seedCards() {
    const order = shuffle(CANDIDATES.map((_, i) => i));
    state.cards = order.slice(0, INITIAL_COUNT).map((idx, n) =>
      makeCard(CANDIDATES[idx], `seed-${n}`)
    );
    state.activeIndex = 0;
    // Draw unused first, then recycle the seeded set
    state.drawOrder = order.slice(INITIAL_COUNT).concat(order.slice(0, INITIAL_COUNT));
    state.drawPos = 0;
  }

  function nextFromPool() {
    if (state.drawPos >= state.drawOrder.length) {
      state.drawOrder = shuffle(CANDIDATES.map((_, i) => i));
      state.drawPos = 0;
    }
    const idx = state.drawOrder[state.drawPos];
    state.drawPos += 1;
    return makeCard(CANDIDATES[idx], `card-${Date.now()}-${state.cards.length}`);
  }

  function updateChrome() {
    const total = state.cards.length;
    const current = total === 0 ? 0 : state.activeIndex + 1;
    positionEl.textContent = `Card ${String(current).padStart(2, "0")} of ${String(total).padStart(2, "0")}`;
    const alone = total <= 1;
    prevBtn.disabled = alone;
    nextBtn.disabled = alone;
  }

  function render() {
    slot.innerHTML = "";
    updateChrome();

    if (state.cards.length === 0) {
      return;
    }

    const index = state.activeIndex;
    const card = state.cards[index];
    const article = document.createElement("article");
    article.className = "candidate";
    article.dataset.id = card.id;

    const head = document.createElement("div");
    head.className = "candidate-head";
    const indexEl = document.createElement("span");
    indexEl.className = "candidate-index";
    indexEl.textContent = `Card ${String(index + 1).padStart(2, "0")}`;
    const tagEl = document.createElement("span");
    tagEl.className = "candidate-tag";
    tagEl.textContent = card.tag;
    head.append(indexEl, tagEl);

    const choices = document.createElement("div");
    choices.className = "choices-block";

    ["a", "b"].forEach((key, choiceIndex) => {
      const field = document.createElement("div");
      field.className = "choice-field";
      const label = document.createElement("label");
      const inputId = `${card.id}-choice-${key}`;
      label.htmlFor = inputId;
      label.textContent = `Choice ${choiceIndex + 1}`;
      const input = document.createElement("input");
      input.id = inputId;
      input.type = "text";
      input.value = card[key];
      input.setAttribute(
        "aria-label",
        `Card ${index + 1} choice ${choiceIndex + 1}`
      );
      input.addEventListener("input", () => {
        card[key] = input.value;
      });
      field.append(label, input);
      choices.appendChild(field);
    });

    const scenario = document.createElement("div");
    scenario.className = "scenario-field";
    const scenarioLabel = document.createElement("label");
    const scenarioId = `${card.id}-scenario`;
    scenarioLabel.htmlFor = scenarioId;
    scenarioLabel.textContent = "Scenario (yours to invent)";
    const textarea = document.createElement("textarea");
    textarea.id = scenarioId;
    textarea.rows = 4;
    textarea.placeholder =
      "What situation would put a player in front of these two choices?";
    textarea.value = card.scenario;
    textarea.setAttribute(
      "aria-label",
      `Card ${index + 1} scenario — invent the eliciting situation`
    );
    textarea.addEventListener("input", () => {
      card.scenario = textarea.value;
    });
    const note = document.createElement("p");
    note.className = "scenario-note";
    note.textContent = "Eliciting scene withheld — write into the blank.";
    scenario.append(scenarioLabel, textarea, note);

    article.append(head, choices, scenario);
    slot.appendChild(article);
  }

  function showRelative(delta) {
    const total = state.cards.length;
    if (total === 0) return;
    state.activeIndex = (state.activeIndex + delta + total) % total;
    render();
  }

  prevBtn.addEventListener("click", () => showRelative(-1));
  nextBtn.addEventListener("click", () => showRelative(1));

  drawBtn.addEventListener("click", () => {
    state.cards.push(nextFromPool());
    state.activeIndex = state.cards.length - 1;
    render();
    slot.querySelector("textarea")?.focus();
  });

  seedCards();
  render();
})();
