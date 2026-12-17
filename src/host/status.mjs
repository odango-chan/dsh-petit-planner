import { lstat, readFile } from 'node:fs/promises'
import path from 'node:path'

const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const INVALID_JSON = Symbol('invalid-json')

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined
    if (error instanceof SyntaxError) return INVALID_JSON
    throw error
  }
}

function versionOf(manifest, field) {
  const value = manifest?.[field]
  return typeof value === 'string' && VERSION_PATTERN.test(value) ? value : undefined
}

async function hasSkillEntrypoint(dataRoot, manifest) {
  if (manifest?.skillId !== 'outdoor-planning'
    || typeof manifest.skillFormatVersion !== 'string'
    || typeof manifest.minimumPluginApi !== 'string'
    || typeof manifest.supportedKnowledgeSchema !== 'string'
    || typeof manifest.dshCompatibility !== 'string'
    || typeof manifest.publishedAt !== 'string'
    || Number.isNaN(Date.parse(manifest.publishedAt))
    || typeof manifest.releaseNotes !== 'string'
    || !Array.isArray(manifest.files)
    || !manifest.files.some(file => file?.path === 'outdoor-planning/SKILL.md')) return false
  try {
    const stat = await lstat(path.join(dataRoot, 'skills', 'current', 'outdoor-planning', 'SKILL.md'))
    return stat.isFile() && !stat.isSymbolicLink()
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}

/**
 * Read local updater state without network access or mutation.
 * The ACTIVE_UNVERIFIED state means a directory/pointer is selected; it does
 * not claim that the package signature has been re-verified at read time.
 */
export async function readUpdaterStatus({ dataRoot, pluginVersion }) {
  const [skillManifest, knowledgePointer] = await Promise.all([
    readJson(path.join(dataRoot, 'skills', 'current', 'skill-manifest.json')),
    readJson(path.join(dataRoot, 'knowledge', 'active.json')),
  ])

  const skillVersion = skillManifest === undefined || skillManifest === INVALID_JSON
    ? undefined
    : versionOf(skillManifest, 'skillVersion')
  const skillEntrypointPresent = skillVersion !== undefined
    && await hasSkillEntrypoint(dataRoot, skillManifest)

  const pointerVersion = knowledgePointer !== undefined && knowledgePointer !== INVALID_JSON
    && typeof knowledgePointer?.version === 'string' && VERSION_PATTERN.test(knowledgePointer.version)
    ? knowledgePointer.version
    : undefined
  const knowledgeManifest = pointerVersion === undefined
    ? undefined
    : await readJson(path.join(dataRoot, 'knowledge', 'releases', pointerVersion, 'manifest.json'))
  const knowledgeManifestVersion = knowledgeManifest === undefined || knowledgeManifest === INVALID_JSON
    ? undefined
    : versionOf(knowledgeManifest, 'knowledgeVersion')

  const knowledgeManifestShapeValid = knowledgeManifest?.packageId === 'petit-planner-knowledge'
    && typeof knowledgeManifest.knowledgeSchemaVersion === 'string'
    && typeof knowledgeManifest.gameVersion === 'string'
    && typeof knowledgeManifest.sourceRevision === 'string'
    && typeof knowledgeManifest.minimumPluginApi === 'string'
    && typeof knowledgeManifest.publishedAt === 'string'
    && !Number.isNaN(Date.parse(knowledgeManifest.publishedAt))
    && typeof knowledgeManifest.releaseNotes === 'string'
    && Array.isArray(knowledgeManifest.files)

  return {
    pluginVersion,
    skillVersion: skillVersion ?? null,
    knowledgeVersion: knowledgeManifestVersion ?? pointerVersion ?? null,
    skillState: skillManifest === undefined
      ? 'NOT_INSTALLED'
      : skillVersion === undefined || !skillEntrypointPresent ? 'INVALID' : 'ACTIVE_UNVERIFIED',
    knowledgeState: knowledgePointer === undefined
      ? 'NOT_INSTALLED'
      : pointerVersion !== undefined && knowledgeManifestVersion === pointerVersion
        && knowledgeManifestShapeValid ? 'ACTIVE_UNVERIFIED'
        : 'INVALID',
    releaseSourceConfigured: false,
  }
}
