import { dshPath } from '@deepseek-ai/dsh-home-paths'
import { RemoteError, TypertRemoteService, principalOf } from '@deepseek-ai/dsh-typert-protocol'
import { TYPERT_REMOTE } from '../remote.mjs'
import { readUpdaterStatus } from './status.mjs'
import { readConnection } from './connection.mjs'

const PLUGIN_VERSION = '0.1.3'
/** Owner-only local status and release-source reporting for Petit Planner. */
export class PetitPlannerUpdater extends TypertRemoteService {
  static inject = ['typert', 'typertGateway', 'agents', 'agentPresets', 'tools', 'sessionController']

  constructor(ctx) {
    super(ctx, 'petitPlannerUpdater', { namespace: 'petitPlanner' })
  }

  assertOwner() {
    if (principalOf(this.ctx.invocation) !== undefined) {
      throw new RemoteError('updater/owner-required', 'Petit Planner update management is restricted to the local owner.', {})
    }
  }

  async getStatus() {
    this.assertOwner()
    return readUpdaterStatus({
      dataRoot: dshPath('data', 'petit-planner'),
      pluginVersion: PLUGIN_VERSION,
    })
  }

  async getConnection(sessionId, wantLink) {
    this.assertOwner()
    try { return await readConnection(this.ctx, sessionId, wantLink) }
    catch { return { state: 'UNAVAILABLE', url: null } }
  }

  async checkUpdates() {
    this.assertOwner()
    return {
      skill: {
        state: 'SOURCE_UNAVAILABLE',
        message: 'No Skill release channel has been configured. No network request was made.',
      },
      knowledge: {
        state: 'SOURCE_UNAVAILABLE',
        message: 'No Knowledge release channel has been configured. No network request was made.',
      },
    }
  }
}

/** Register the generated Remote contract and the local updater service. */
export function applyUpdater(ctx) {
  ctx.inject(['typert'], scope => {
    scope.effect(() => scope.typert.register({ package: TYPERT_REMOTE.package, face: 'host', schemas: [],
      model: { services: [], events: [], objects: [] }, invocations: TYPERT_REMOTE.descriptors }), 'petit-planner: Typert Remote contribution')
  })
  ctx.plugin(PetitPlannerUpdater)
}
