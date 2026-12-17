import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { dshPath } from '@deepseek-ai/dsh-home-paths'
import { RemoteError, TypertRemoteService, principalOf } from '@deepseek-ai/dsh-typert-protocol'
import { TYPERT_REMOTE } from '../remote.mjs'

const PLUGIN_VERSION = '0.1.0'
const DATA_ROOT = dshPath('data', 'petit-planner')

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined
    throw error
  }
}

function versionOf(manifest, field) {
  const value = manifest?.[field] ?? manifest?.version
  return typeof value === 'string' ? value : undefined
}

/** Owner-only local status and release-source reporting for Petit Planner. */
export class PetitPlannerUpdater extends TypertRemoteService {
  static inject = ['typert', 'typertGateway']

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
    const [skillManifest, knowledgePointer] = await Promise.all([
      readJson(path.join(DATA_ROOT, 'skills', 'current', 'manifest.json')),
      readJson(path.join(DATA_ROOT, 'knowledge', 'active.json')),
    ])

    let knowledgeManifest
    if (knowledgePointer && typeof knowledgePointer.version === 'string') {
      knowledgeManifest = await readJson(path.join(
        DATA_ROOT, 'knowledge', 'releases', knowledgePointer.version, 'manifest.json',
      ))
    }

    const skillVersion = versionOf(skillManifest, 'skillVersion')
    const knowledgeVersion = versionOf(knowledgeManifest, 'knowledgeVersion') ?? knowledgePointer?.version
    return {
      pluginVersion: PLUGIN_VERSION,
      skillVersion: skillVersion ?? null,
      knowledgeVersion: knowledgeVersion ?? null,
      skillState: skillManifest ? (skillVersion ? 'ACTIVE_UNVERIFIED' : 'INVALID') : 'NOT_INSTALLED',
      knowledgeState: knowledgePointer
        ? (knowledgeManifest && knowledgeVersion ? 'ACTIVE_UNVERIFIED' : 'INVALID')
        : 'NOT_INSTALLED',
      releaseSourceConfigured: false,
    }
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
    scope.effect(() => scope.typert.remotes.register(TYPERT_REMOTE), 'petit-planner: Typert Remote contribution')
  })
  ctx.plugin(PetitPlannerUpdater)
}
