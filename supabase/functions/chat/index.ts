// Bouma AI chat for CourseWise (Supabase Edge Function, deployed with verify_jwt = true).
// Secret: GEMINI_API_KEY (optional GEMINI_MODEL). chat.ts is a copy of ../../../server/chat.ts.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { ChatError, handleChat } from "./chat.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Finds the Gemini key even if the secret was saved under a slightly different name or with the "NAME=" prefix pasted in. */
function geminiKey(): string | undefined {
  const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "").replace(/^GEMINI_API_KEY\s*=\s*/i, "").trim() || undefined;
  const direct = clean(Deno.env.get("GEMINI_API_KEY"));
  if (direct) return direct;
  let all: Record<string, string> = {};
  try { all = Deno.env.toObject(); } catch { /* not permitted */ }
  const name = Object.keys(all).find((k) => /gemini|google.?api/i.test(k));
  return name ? clean(all[name]) : undefined;
}

/** Rate-limit key: the signed-in user's id when present (JWT already verified by the platform), else the client IP. */
function clientKey(req: Request) {
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload?.sub) return `user:${payload.sub}`;
  } catch { /* anon key or malformed */ }
  return `ip:${(req.headers.get("x-forwarded-for") ?? "anon").split(",")[0].trim()}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    return json(await handleChat(body, clientKey(req), { GEMINI_API_KEY: geminiKey(), GEMINI_MODEL: Deno.env.get("GEMINI_MODEL") }));
  } catch (e) {
    const err = e instanceof ChatError ? e : new ChatError("Unexpected server error");
    if (err.status >= 500) console.error("chat error:", err.message);
    return json({ error: err.message }, err.status);
  }
});
