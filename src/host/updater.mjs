import { dshPath } from '@deepseek-ai/dsh-home-paths'
import { RemoteError, TypertRemoteService, principalOf } from '@deepseek-ai/dsh-typert-protocol'
import { readUpdaterStatus } from './status.mjs'

const PLUGIN_VERSION = '0.1.0'

/** Owner-only local status and release-source reporting for Petit Planner. */
export class PetitPlannerUpdater extends TypertRemoteService {
  static inject = ['typert', 'typertGateway']

  constructor(ctx) {
    super(ctx, 'petitPlannerUpdater', { namespace: 'petitPlanner' })
  }

  assertOwner() {
    if (principalOf(this.ctx.invocation) !== undefined) {
      throw new RemoteError(
        'updater/owner-required',
        'Petit Planner update management is restricted to the local owner.',
        {},
      )
    }
  }

  async getStatus() {
    this.assertOwner()
    return readUpdaterStatus({
      dataRoot: dshPath('data', 'petit-planner'),
      pluginVersion: PLUGIN_VERSION,
    })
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

/** The package Loader registers ./typert before this service is activated. */
export function applyUpdater(ctx) {
  ctx.plugin(PetitPlannerUpdater)
}
