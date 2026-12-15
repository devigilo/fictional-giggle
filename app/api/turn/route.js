import { generateTurn, DEFAULT_PROVIDER } from "../../../lib/providers.js";

export const runtime = "nodejs";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const providerId = body.provider || DEFAULT_PROVIDER;
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const choice = body.choice && typeof body.choice === "object" ? body.choice : null;

  const result = await generateTurn({ providerId, history, choice });
  return Response.json(result);
}
