/**
 * Swappable LLM providers for the IF sketch.
 * Default: OpenAI. Mock always available when keys are unset.
 */

export const DEFAULT_PROVIDER = "openai";

export const PROVIDERS = {
  openai: {
    id: "openai",
    label: "OpenAI",
    model: "gpt-4o-mini",
    envKey: "OPENAI_API_KEY",
    isDefault: true,
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    model: "claude-3-5-haiku-latest",
    envKey: "ANTHROPIC_API_KEY",
    isDefault: false,
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    model: "gemini-2.0-flash",
    envKey: "GEMINI_API_KEY",
    isDefault: false,
  },
  mock: {
    id: "mock",
    label: "Mock (offline)",
    model: "local-sample",
    envKey: null,
    isDefault: false,
  },
};

export function listProviders() {
  return Object.values(PROVIDERS).map((p) => ({
    id: p.id,
    label: p.label,
    model: p.model,
    isDefault: Boolean(p.isDefault),
    configured: p.envKey ? Boolean(process.env[p.envKey]) : true,
  }));
}

export function resolveProvider(id) {
  const requested = PROVIDERS[id] || PROVIDERS[DEFAULT_PROVIDER];
  if (requested.id === "mock") {
    return { provider: requested, usedFallback: false, reason: null };
  }
  const hasKey = requested.envKey && process.env[requested.envKey];
  if (hasKey) {
    return { provider: requested, usedFallback: false, reason: null };
  }
  return {
    provider: PROVIDERS.mock,
    usedFallback: true,
    reason: `${requested.label} key unset — using Mock sample text`,
  };
}

const SYSTEM = `You help an interactive-fiction author draft by playing.
Stay in second person. Keep prose short (2–3 short paragraphs).
Return ONLY valid JSON with this shape:
{"meta":"short location/mood tag","body":["paragraph","paragraph"],"choices":[{"id":"a","label":"choice text"},{"id":"b","label":"choice text"}]}
Offer 2 or 3 concrete forks. No markdown fences. No commentary outside JSON.
Tone: harbor dusk, lanterns, unfinished business — light sketch, not epic.`;

function buildUserPrompt({ history, choice }) {
  if (!history?.length) {
    return "Open the draft: player stands at a pier gate at dusk. A note under lantern glass. Generate the opening scene and forks.";
  }
  const prior = history
    .map((turn, i) => {
      const choiceLine = turn.choiceLabel
        ? `Player chose: ${turn.choiceLabel}`
        : "Opening";
      return `Turn ${i + 1}. ${choiceLine}\nScene: ${(turn.body || []).join(" ")}`;
    })
    .join("\n\n");
  return `${prior}\n\nPlayer now chooses: ${choice?.label || "(continue)"}\nWrite the immediate consequence and new forks. Stay in the author-as-player loop.`;
}

function extractJson(text) {
  const trimmed = String(text || "").trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence ? fence[1].trim() : trimmed;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON object in model reply");
  return JSON.parse(raw.slice(start, end + 1));
}

function normalizeTurn(data) {
  const body = Array.isArray(data.body)
    ? data.body.map(String).filter(Boolean).slice(0, 4)
    : [String(data.body || "The lantern holds its breath.")];
  const choices = (Array.isArray(data.choices) ? data.choices : [])
    .slice(0, 3)
    .map((c, i) => ({
      id: String(c.id || String.fromCharCode(97 + i)),
      label: String(c.label || `Path ${i + 1}`),
    }));
  while (choices.length < 2) {
    choices.push({
      id: String.fromCharCode(97 + choices.length),
      label:
        choices.length === 0
          ? "Stay with the note a moment longer."
          : "Leave the lantern behind.",
    });
  }
  return {
    meta: String(data.meta || "Draft · in play"),
    body,
    choices,
  };
}

async function callOpenAI(provider, prompt) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: provider.model,
      temperature: 0.85,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI ${res.status}: ${err.slice(0, 200)}`);
  }
  const json = await res.json();
  return extractJson(json.choices?.[0]?.message?.content);
}

async function callAnthropic(provider, prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: provider.model,
      max_tokens: 700,
      temperature: 0.85,
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Anthropic ${res.status}: ${err.slice(0, 200)}`);
  }
  const json = await res.json();
  const text = (json.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  return extractJson(text);
}

async function callGemini(provider, prompt) {
  const key = process.env.GEMINI_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${provider.model}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: `${SYSTEM}\n\n${prompt}` }] }],
      generationConfig: { temperature: 0.85, responseMimeType: "application/json" },
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini ${res.status}: ${err.slice(0, 200)}`);
  }
  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text).join("\n") || "";
  return extractJson(text);
}

const MOCK_OPENING = {
  meta: "Draft · Harbor road · dusk · sample",
  body: [
    "You’re drafting from the pier gate. The lantern is lit early. A note under the glass already feels like a fork waiting to be tested: Only one of us can go first.",
    "Don’t outline both paths yet. Take one as the player would — then write what that choice demands.",
  ],
  choices: [
    { id: "pier", label: "Play the pier fork — walk out with the note." },
    { id: "path", label: "Play the inland fork — leave the note, climb." },
  ],
};

const MOCK_BY_CHOICE = {
  pier: {
    meta: "Still drafting · pier fork · sample",
    body: [
      "Salt, rope, boats knocking. Because you chose the water, the note can name a boat with a green rail — empty, waiting. That’s the line the fork earned.",
      "You didn’t plan this from a map. You played into it, then wrote the answer.",
    ],
    choices: [
      { id: "board", label: "Board the green-rail boat." },
      { id: "restart", label: "Draft the opening again." },
    ],
  },
  path: {
    meta: "Still drafting · inland fork · sample",
    body: [
      "Lantern light falls away. Wet grass, thyme, a window answering uphill. Because you left the pier, the land gets the patience — and the pier keeps its secret for another pass.",
      "Same stance: you chose like a player, then drafted the consequence while the choice was still warm.",
    ],
    choices: [
      { id: "window", label: "Climb toward the answering window." },
      { id: "restart", label: "Draft the opening again." },
    ],
  },
  board: {
    meta: "Still drafting · aboard · sample",
    body: [
      "The hull answers under your weight. Fog takes the shore. The note’s last line finally makes sense as instruction, not threat.",
      "Write the next beat while the choice is still wet with spray.",
    ],
    choices: [
      { id: "restart", label: "Draft the opening again." },
      { id: "cast", label: "Cast off before anyone calls your name." },
    ],
  },
  window: {
    meta: "Still drafting · hillside · sample",
    body: [
      "The pane is warm. Inside, a second lantern — twin to the pier’s — burns as if waiting for a signal you haven’t written yet.",
      "You still have the author’s pen. You’re just holding it at player speed.",
    ],
    choices: [
      { id: "restart", label: "Draft the opening again." },
      { id: "knock", label: "Knock once, like a player who expects an answer." },
    ],
  },
};

function mockTurn({ history, choice }) {
  if (!history?.length) return structuredClone(MOCK_OPENING);
  if (choice?.id === "restart" || choice?.label?.toLowerCase().includes("opening")) {
    return structuredClone(MOCK_OPENING);
  }
  const keyed = choice?.id && MOCK_BY_CHOICE[choice.id];
  if (keyed) return structuredClone(keyed);
  return {
    meta: "Still drafting · sample continuation",
    body: [
      `You took “${choice?.label || "the unmarked path"}.” The scene leans toward you — unfinished, but willing.`,
      "Mock mode is drafting from local sample beats. Bind an API key to hear a live model answer.",
    ],
    choices: [
      { id: "restart", label: "Draft the opening again." },
      { id: "linger", label: "Linger here one more beat." },
    ],
  };
}

export async function generateTurn({ providerId, history, choice }) {
  const { provider, usedFallback, reason } = resolveProvider(providerId || DEFAULT_PROVIDER);
  let data;
  let error = null;

  try {
    if (provider.id === "mock") {
      data = mockTurn({ history, choice });
    } else {
      const prompt = buildUserPrompt({ history, choice });
      if (provider.id === "openai") data = await callOpenAI(provider, prompt);
      else if (provider.id === "anthropic") data = await callAnthropic(provider, prompt);
      else if (provider.id === "gemini") data = await callGemini(provider, prompt);
      else data = mockTurn({ history, choice });
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    data = mockTurn({ history, choice });
    data.meta = `${data.meta} · recovered`;
  }

  return {
    turn: normalizeTurn(data),
    provider: {
      id: provider.id,
      label: provider.label,
      model: provider.model,
      isDefault: provider.id === DEFAULT_PROVIDER,
    },
    usedFallback: usedFallback || Boolean(error),
    notice: error
      ? `Provider error — mock fallback (${error})`
      : reason,
  };
}
