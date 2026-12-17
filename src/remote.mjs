import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import { z } from 'zod'

export const updaterStatusSchema = z.strictObject({
  pluginVersion: z.string(),
  skillVersion: z.string().nullable(),
  knowledgeVersion: z.string().nullable(),
  skillState: z.enum(['ACTIVE_UNVERIFIED', 'NOT_INSTALLED', 'INVALID']),
  knowledgeState: z.enum(['ACTIVE_UNVERIFIED', 'NOT_INSTALLED', 'INVALID']),
  releaseSourceConfigured: z.boolean(),
})

export const updateCheckSchema = z.strictObject({
  skill: z.strictObject({
    state: z.enum(['SOURCE_UNAVAILABLE', 'NOT_CHECKED']),
    message: z.string(),
  }),
  knowledge: z.strictObject({
    state: z.enum(['SOURCE_UNAVAILABLE', 'NOT_CHECKED']),
    message: z.string(),
  }),
})

export const connectionSchema = z.strictObject({
  state: z.enum(['CONNECTED', 'WAITING', 'NOT_READY', 'WRONG_MODE', 'BUSY', 'UNAVAILABLE']),
  url: z.string().nullable(),
})

function codec(schema, typeSymbol, description) {
  return {
    mode: 'strict',
    typeSymbol,
    create: () => schema,
    jsonSchema: z.toJSONSchema(schema),
    description,
  }
}

function parameter(name, schema, description) {
  const value = codec(schema, `dsh-petit-planner/${name}`, description)
  return { name, source: 'json', codec: value, strictCodec: value }
}

export const TYPERT_REMOTE = createTypertRemoteInfo({
  package: 'dsh-petit-planner',
  methods: {
    'petitPlanner/getConnection': {
      service: 'petitPlannerUpdater',
      invocation: { kind: 'direct' },
      parameters: [parameter('sessionId', z.string().min(1).max(256), 'Current Session identity'),
        parameter('wantLink', z.boolean(), 'Return the transient pairing URL only on explicit user action')],
      result: codec(connectionSchema, 'dsh-petit-planner/ConnectionStatus', 'Current connection state'),
      description: 'Read the current PetitMaker MCP connection without changing the map.',
    },
    'petitPlanner/getStatus': {
      service: 'petitPlannerUpdater',
      invocation: { kind: 'direct' },
      parameters: [],
      result: codec(updaterStatusSchema, 'dsh-petit-planner/UpdaterStatus',
        'Read installed Plugin, Skill and Knowledge versions and their local activation state.'),
      description: 'Read local Petit Planner update status. This operation performs no network request and writes no files.',
    },
    'petitPlanner/checkUpdates': {
      service: 'petitPlannerUpdater',
      invocation: { kind: 'direct' },
      parameters: [],
      result: codec(updateCheckSchema, 'dsh-petit-planner/UpdateCheck',
        'Report whether Skill and Knowledge release sources can be checked.'),
      description: 'Check configured Skill and Knowledge release sources. Returns SOURCE_UNAVAILABLE until a release channel is configured.',
    },
  },
}, z)

export default TYPERT_REMOTE
