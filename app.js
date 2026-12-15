const nodes = {
  start: {
    meta: "Draft · Harbor road · dusk",
    body: [
      "You’re drafting from the pier gate. The lantern is lit early. A note under the glass already feels like a fork waiting to be tested: <em>Only one of us can go first.</em>",
      "Don’t outline both paths yet. Take one as the player would — then write what that choice demands.",
    ],
    choices: [
      { label: "Play the pier fork — walk out with the note.", next: "pier" },
      { label: "Play the inland fork — leave the note, climb.", next: "path" },
    ],
  },
  pier: {
    meta: "Still drafting · pier fork",
    body: [
      "Salt, rope, boats knocking. Because you chose the water, the note can name a boat with a green rail — empty, waiting. That’s the line the fork earned.",
      "You didn’t plan this from a map. You played into it, then wrote the answer.",
    ],
    choices: [{ label: "Draft the opening again", next: "start" }],
  },
  path: {
    meta: "Still drafting · inland fork",
    body: [
      "Lantern light falls away. Wet grass, thyme, a window answering uphill. Because you left the pier, the land gets the patience — and the pier keeps its secret for another pass.",
      "Same stance: you chose like a player, then drafted the consequence while the choice was still warm.",
    ],
    choices: [{ label: "Draft the opening again", next: "start" }],
  },
};

const stage = document.getElementById("stage");

function render(id) {
  const node = nodes[id];
  if (!node || !stage) return;

  const passage = document.createElement("div");
  passage.className = "passage";

  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = node.meta;
  passage.appendChild(meta);

  node.body.forEach((html, index) => {
    const p = document.createElement("p");
    if (index === node.body.length - 1 && id !== "start") {
      p.className = "muted";
    }
    p.innerHTML = html;
    passage.appendChild(p);
  });

  const choices = document.createElement("div");
  choices.className = "choices";

  node.choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn choice";
    button.textContent = choice.label;
    button.addEventListener("click", () => render(choice.next));
    choices.appendChild(button);
  });

  passage.appendChild(choices);
  stage.replaceChildren(passage);
}

render("start");
