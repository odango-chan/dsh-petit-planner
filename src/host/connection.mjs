import { randomUUID } from 'node:crypto'

const TOOL = 'mcp__petitmaker__live_connect'
const PREFIX = 'A PetitMaker tab is connected.'
const WAITING = 'No PetitMaker tab is connected to this server yet.'
const result = (state, url = null) => ({ state, url })

/** Interpret only the pinned PetitMaker MCP response; never pass through arbitrary URLs or raw tool text. */
export function parseConnectionResult(call, wantLink) {
  if (!call || call.isError) return result('UNAVAILABLE')
  const blocks = call.content ?? []
  const text = blocks.filter(b => b.type === 'text').map(b => b.text).join('\n').trim()
  if (text.startsWith(PREFIX)) return result('CONNECTED')
  if (!text.startsWith(WAITING)) return result('UNAVAILABLE')
  if (!wantLink) return result('WAITING')
  const url = text.split(/\r?\n/).map(line => line.trim()).find(line =>
    /^https:\/\/petitmaker\.cc\/#pair=[0-9A-Z]{4}(?:-[0-9A-Z]{4}){3}$/.test(line))
  return url ? result('WAITING', url) : result('UNAVAILABLE')
}

/** Reuse the exact live agent's registered MCP tool via the normal DSH execution pipeline. No model or map operation. */
export async function readConnection(ctx, sessionId, wantLink) {
  let agent = ctx.agents.get(sessionId)
  // Only an explicit user click may resume a cold existing Session.
  if (!agent && wantLink) {
    const resolved = await ctx.sessionController.resolveAgent(sessionId)
    if (!('agent' in resolved)) return result('NOT_READY')
    agent = resolved.agent
  }
  if (!agent) return result('NOT_READY')
  if (ctx.agentPresets.presetForSession(agent.session) !== 'petit-planner') return result('WRONG_MODE')
  if (agent.status === 'running') return result('BUSY')
  if (!ctx.tools.get(TOOL, agent)) return result('NOT_READY')
  const batch = await ctx.tools.execute({
    agent,
    signal: AbortSignal.timeout(15000),
    calls: [{ type: 'tool-call', id: randomUUID(), name: TOOL, arguments: '{}' }],
  })
  // The Session may have been replaced while its read-only call was underway.
  if (ctx.agents.get(sessionId) !== agent) return result('NOT_READY')
  return parseConnectionResult(batch.results[0]?.result, wantLink)
}
