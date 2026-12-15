const nodes = {
  start: {
    meta: "Harbor road · dusk",
    body: [
      "The lantern at the pier gate is already lit, though the sky still holds a little blue. A note is pinned beneath the glass: <em>Only one of us can go first.</em>",
      "Behind you, the town is settling. Ahead, the water ticks against the pilings.",
    ],
    choices: [
      { label: "Take the note and walk the pier.", next: "pier" },
      { label: "Leave it. Follow the inland path.", next: "path" },
    ],
  },
  pier: {
    meta: "On the pier",
    body: [
      "Salt wind, rope, the soft knock of boats. The note names a boat with a green rail — empty, waiting, as if the story expected you.",
      "Somewhere under the boards, a fish turns. You have chosen the water’s side of the fork.",
    ],
    choices: [{ label: "Begin again", next: "start" }],
  },
  path: {
    meta: "Inland path",
    body: [
      "Lantern light falls away. The path climbs into wet grass and the smell of thyme. Another light answers from a window uphill — patient, not urgent.",
      "You have chosen the land’s side of the fork. The pier keeps its secret for another telling.",
    ],
    choices: [{ label: "Begin again", next: "start" }],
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
    if (index === node.body.length - 1 && node.choices.length === 1) {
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
