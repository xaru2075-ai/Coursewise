// Vercel serverless function: POST /api/chat
// Set GEMINI_API_KEY (and optionally GEMINI_MODEL) in the Vercel project's Environment Variables.
import type { IncomingMessage, ServerResponse } from 'node:http'
import { ChatError, handleChat } from '../server/chat'

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json')
  if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ error: 'Method not allowed' })); return }
  try {
    let body = req.body
    if (body === undefined) {
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    }
    const client = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'anon').split(',')[0].trim()
    res.end(JSON.stringify(await handleChat(body, client, process.env)))
  } catch (e) {
    const err = e instanceof ChatError ? e : new ChatError('Unexpected server error')
    res.statusCode = err.status
    res.end(JSON.stringify({ error: err.message }))
  }
}
