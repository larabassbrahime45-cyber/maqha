import { requireIdentity } from "../../cursor/identity";

export async function requireViewer(request: Request) {
  return requireIdentity(request);
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function badRequest(message: string) {
  return json({ error: message }, 400);
}
