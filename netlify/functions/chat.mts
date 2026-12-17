// Netlify Function: POST /api/chat (same handler as the Vite dev server and api/chat.ts on Vercel).
// Set GEMINI_API_KEY in Netlify: Site configuration -> Environment variables.
import { ChatError, handleChat } from '../../server/chat'

export default async (req: Request) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const body = await req.json().catch(() => ({}))
    const client = (req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for') ?? 'anon').split(',')[0].trim()
    return json(await handleChat(body, client, { GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL }))
  } catch (e) {
    const err = e instanceof ChatError ? e : new ChatError('Unexpected server error')
    return json({ error: err.message }, err.status)
  }
}

export const config = { path: '/api/chat' }
