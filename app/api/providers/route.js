import { listProviders, DEFAULT_PROVIDER } from "../../../lib/providers.js";

export const runtime = "nodejs";

export async function GET() {
  return Response.json({
    defaultProvider: DEFAULT_PROVIDER,
    providers: listProviders(),
  });
}
