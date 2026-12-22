import { dshPath } from '@deepseek-ai/dsh-home-paths'
import { RemoteError, TypertRemoteService, principalOf } from '@deepseek-ai/dsh-typert-protocol'
import { readUpdaterStatus } from './status.mjs'
import { withComponentLock } from './transaction-lock.mjs'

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

  /** Serialize one future Skill or Knowledge mutation across DSH Host processes. */
  runUpdateTransaction(component, operation, options = {}) {
    return withComponentLock({
      dataDirectory: dshPath('data', 'petit-planner'),
      component,
      operationId: options.operationId,
      timeoutMs: options.timeoutMs ?? 0,
      pollIntervalMs: options.pollIntervalMs,
      signal: options.signal,
    }, operation)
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
