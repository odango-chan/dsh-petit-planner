import { TYPERT_REMOTE } from './remote.mjs'

/**
 * Strict Host invocation contribution. The descriptors are shared with the
 * Client Remote contribution; the Loader registers this artifact in
 * ctx.typert.local before the Host service becomes callable.
 */
export const TYPERT = {
  package: 'dsh-petit-planner',
  face: 'host',
  schemas: [],
  invocations: TYPERT_REMOTE.descriptors,
  model: {
    services: [{
      key: 'petitPlannerUpdater',
      exportName: 'PetitPlannerUpdater',
      tags: [],
      members: [
        {
          kind: 'method',
          name: 'getStatus',
          signature: 'getStatus(): Promise<UpdaterStatus>',
          summary: 'Read the current Plugin, Skill and Knowledge activation status.',
        },
        {
          kind: 'method',
          name: 'checkUpdates',
          signature: 'checkUpdates(): Promise<UpdateCheckResult>',
          summary: 'Check configured release sources without installing or activating packages.',
        },
      ],
      types: [
        {
          name: 'UpdaterStatus',
          declaration: 'interface UpdaterStatus { pluginVersion: string; skillVersion: string | null; knowledgeVersion: string | null; skillState: "ACTIVE_UNVERIFIED" | "NOT_INSTALLED" | "INVALID"; knowledgeState: "ACTIVE_UNVERIFIED" | "NOT_INSTALLED" | "INVALID"; releaseSourceConfigured: boolean }',
        },
        {
          name: 'UpdateCheckResult',
          declaration: 'interface UpdateCheckResult { skill: { state: "SOURCE_UNAVAILABLE" }; knowledge: { state: "SOURCE_UNAVAILABLE" } }',
        },
      ],
    }],
    events: [],
    objects: [],
  },
}

export default TYPERT
