import {
  createHash,
  randomUUID,
  verify as verifySignature,
} from 'node:crypto'
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'
import path from 'node:path'
import semver from 'semver'

const { gte, satisfies, valid } = semver

const MANIFEST_NAMES = Object.freeze({ skill: 'skill-manifest.json', knowledge: 'manifest.json' })
const VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const SHA256_PATTERN = /^[a-f0-9]{64}$/

function fail(message) {
  throw new Error(`petit-planner-updater: ${message}`)
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function sortJson(value) {
  if (Array.isArray(value)) return value.map(sortJson)
  if (!isRecord(value)) return value
  return Object.fromEntries(
    Object.keys(value).sort().map((key) => [key, sortJson(value[key])]),
  )
}

function canonicalManifest(manifest) {
  const { signature: _signature, ...unsigned } = manifest
  return Buffer.from(JSON.stringify(sortJson(unsigned)), 'utf8')
}

function validateRelativePath(relativePath) {
  if (typeof relativePath !== 'string' || relativePath.length === 0) fail('manifest file path must be a non-empty string')
  if (relativePath.includes('\\') || relativePath.includes('\0') || path.posix.isAbsolute(relativePath)) {
    fail(`unsafe manifest path: ${relativePath}`)
  }
  const segments = relativePath.split('/')
  if (segments.some((part) => part === '' || part === '.' || part === '..' || part.includes(':'))) {
    fail(`unsafe manifest path: ${relativePath}`)
  }
  if (Object.values(MANIFEST_NAMES).includes(relativePath)) fail('a package manifest must not list itself as a payload file')
  return segments
}

async function regularFileUnder(root, relativePath) {
  const segments = validateRelativePath(relativePath)
  let current = root
  for (let index = 0; index < segments.length; index += 1) {
    current = path.join(current, segments[index])
    const stat = await lstat(current)
    if (stat.isSymbolicLink()) fail(`symbolic links are not allowed: ${relativePath}`)
    if (index < segments.length - 1 && !stat.isDirectory()) fail(`non-directory path component: ${relativePath}`)
    if (index === segments.length - 1 && !stat.isFile()) fail(`payload is not a regular file: ${relativePath}`)
  }
  return current
}

function validateManifest(manifest, {
  expectedKind,
  expectedPackageId,
  expectedKeyId,
} = {}) {
  if (!isRecord(manifest)) fail('manifest root must be an object')
  if (!Object.hasOwn(MANIFEST_NAMES, expectedKind)) fail('expectedKind must be skill or knowledge')

  const identity = expectedKind === 'skill' ? manifest.skillId : manifest.packageId
  const version = expectedKind === 'skill' ? manifest.skillVersion : manifest.knowledgeVersion
  if (typeof identity !== 'string' || identity.length === 0) {
    fail(expectedKind === 'skill' ? 'skillId is required' : 'packageId is required')
  }
  if (expectedPackageId && identity !== expectedPackageId) fail('unexpected package identity: ' + identity)
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) fail(expectedKind + ' version must be a semantic version')

  if (expectedKind === 'skill') {
    if (typeof manifest.skillFormatVersion !== 'string') fail('skillFormatVersion is required')
    if (typeof manifest.minimumPluginApi !== 'string') fail('minimumPluginApi is required')
    if (typeof manifest.supportedKnowledgeSchema !== 'string') fail('supportedKnowledgeSchema is required')
    if (typeof manifest.dshCompatibility !== 'string') fail('dshCompatibility is required')
  } else {
    if (typeof manifest.knowledgeSchemaVersion !== 'string') fail('knowledgeSchemaVersion is required')
    if (typeof manifest.gameVersion !== 'string') fail('gameVersion is required')
    if (typeof manifest.sourceRevision !== 'string') fail('sourceRevision is required')
    if (typeof manifest.minimumPluginApi !== 'string') fail('minimumPluginApi is required')
  }

  if (typeof manifest.publishedAt !== 'string' || Number.isNaN(Date.parse(manifest.publishedAt))) {
    fail('publishedAt must be a valid date string')
  }
  if (typeof manifest.releaseNotes !== 'string') fail('releaseNotes is required')
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) fail('manifest files must be a non-empty array')
  if (!isRecord(manifest.signature) || manifest.signature.algorithm !== 'Ed25519'
    || typeof manifest.signature.keyId !== 'string'
    || typeof manifest.signature.value !== 'string') fail('Ed25519 signature metadata is required')
  if (typeof expectedKeyId !== 'string' || expectedKeyId.length === 0) fail('a trusted signing keyId is required')
  if (manifest.signature.keyId !== expectedKeyId) fail('unexpected signing keyId')

  if (expectedKind === 'skill'
    && !manifest.files.some((entry) => entry?.path === manifest.skillId + '/SKILL.md')) {
    fail('Skill package must include ' + manifest.skillId + '/SKILL.md')
  }

  const seen = new Set()
  for (const entry of manifest.files) {
    if (!isRecord(entry)) fail('each manifest file entry must be an object')
    validateRelativePath(entry.path)
    if (seen.has(entry.path)) fail('duplicate manifest path: ' + entry.path)
    seen.add(entry.path)
    if (typeof entry.sha256 !== 'string' || !SHA256_PATTERN.test(entry.sha256)) fail('invalid SHA-256 for ' + entry.path)
    if (entry.size !== undefined && (!Number.isSafeInteger(entry.size) || entry.size < 0)) fail('invalid file size for ' + entry.path)
  }
}

function assertCompatibility(manifest, expectedKind, compatibility) {
  if (!isRecord(compatibility)) fail('a compatibility context is required before package activation')
  const { pluginApiVersion } = compatibility
  if (!valid(pluginApiVersion) || !valid(manifest.minimumPluginApi)) {
    fail('valid pluginApiVersion and minimumPluginApi are required')
  }
  if (!gte(pluginApiVersion, manifest.minimumPluginApi)) fail('package requires a newer Plugin API')

  if (expectedKind === 'skill') {
    if (typeof compatibility.skillFormatVersion !== 'string'
      || compatibility.skillFormatVersion !== manifest.skillFormatVersion) {
      fail('Skill format is not supported by this Plugin')
    }
    if (!valid(compatibility.knowledgeSchemaVersion)
      || !satisfies(compatibility.knowledgeSchemaVersion, manifest.supportedKnowledgeSchema, { includePrerelease: true })) {
      fail('Skill does not support the active Knowledge schema')
    }
    if (!valid(compatibility.dshVersion)
      || !satisfies(compatibility.dshVersion, manifest.dshCompatibility, { includePrerelease: true })) {
      fail('Skill is incompatible with the installed DSH version')
    }
    return
  }

  if (compatibility.knowledgeSchemaVersion !== manifest.knowledgeSchemaVersion) {
    fail('Knowledge schema is incompatible with this Plugin')
  }
  if (!valid(compatibility.gameVersion)
    || !satisfies(compatibility.gameVersion, manifest.gameVersion, { includePrerelease: true })) {
    fail('Knowledge package is incompatible with the configured game version')
  }
}

async function readManifest(directory, expectedKind) {
  if (!Object.hasOwn(MANIFEST_NAMES, expectedKind)) fail('expectedKind must be skill or knowledge')
  const root = path.resolve(directory)
  const rootStat = await lstat(root)
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) fail('package root must be a real directory')
  const manifestFileName = MANIFEST_NAMES[expectedKind]
  const manifestPath = path.join(root, manifestFileName)
  const manifestStat = await lstat(manifestPath)
  if (!manifestStat.isFile() || manifestStat.isSymbolicLink()) fail(manifestFileName + ' must be a regular file')
  let manifest
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  } catch (error) {
    fail('cannot parse ' + manifestFileName + ': ' + (error instanceof Error ? error.message : String(error)))
  }
  return { root, manifest, manifestFileName }
}

/**
 * Verify a signed Skill or Knowledge directory without mutating it.
 * Signature input is canonical JSON with the signature property omitted.
 */
export async function verifyPackageDirectory(directory, {
  publicKey,
  expectedKind,
  expectedPackageId,
  expectedKeyId,
  compatibility,
} = {}) {
  if (!publicKey) fail('a trusted Ed25519 public key is required')
  const { root, manifest, manifestFileName } = await readManifest(directory, expectedKind)
  validateManifest(manifest, { expectedKind, expectedPackageId, expectedKeyId })
  assertCompatibility(manifest, expectedKind, compatibility)

  let signature
  try {
    signature = Buffer.from(manifest.signature.value, 'base64')
  } catch {
    fail('signature is not valid base64')
  }
  if (signature.length !== 64 || !verifySignature(null, canonicalManifest(manifest), publicKey, signature)) {
    fail('manifest signature verification failed')
  }

  const files = []
  for (const entry of manifest.files) {
    const absolutePath = await regularFileUnder(root, entry.path)
    const bytes = await readFile(absolutePath)
    const digest = createHash('sha256').update(bytes).digest('hex')
    if (digest !== entry.sha256) fail(`SHA-256 mismatch: ${entry.path}`)
    if (entry.size !== undefined && bytes.length !== entry.size) fail(`file size mismatch: ${entry.path}`)
    files.push({ path: entry.path, absolutePath, size: bytes.length, sha256: digest })
  }

  return {
    kind: expectedKind,
    version: expectedKind === 'skill' ? manifest.skillVersion : manifest.knowledgeVersion,
    manifest,
    manifestFileName,
    manifestSha256: createHash('sha256').update(canonicalManifest(manifest)).digest('hex'),
    files,
    sourceDirectory: root,
  }
}

async function copyVerifiedPackage(verified, destination) {
  await mkdir(destination, { recursive: true })
  await copyFile(path.join(verified.sourceDirectory, verified.manifestFileName), path.join(destination, verified.manifestFileName))
  for (const file of verified.files) {
    const target = path.join(destination, ...validateRelativePath(file.path))
    await mkdir(path.dirname(target), { recursive: true })
    await copyFile(file.absolutePath, target)
  }
}

async function installRelease(verified, releasesDirectory, stagingDirectory) {
  await mkdir(releasesDirectory, { recursive: true })
  await mkdir(stagingDirectory, { recursive: true })
  const releasePath = path.join(releasesDirectory, verified.version)
  try {
    await lstat(releasePath)
    fail(`release already exists: ${verified.version}`)
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  const stagePath = path.join(stagingDirectory, `${verified.kind}-${verified.version}-${randomUUID()}`)
  try {
    await copyVerifiedPackage(verified, stagePath)
    await rename(stagePath, releasePath)
  } catch (error) {
    await rm(stagePath, { recursive: true, force: true })
    throw error
  }
  return releasePath
}

/** Verify and store an immutable Knowledge release. It does not activate it. */
export async function installKnowledgeRelease({
  sourceDirectory,
  dataDirectory,
  publicKey,
  expectedPackageId = 'petit-planner-knowledge',
  expectedKeyId,
  compatibility,
}) {
  const verified = await verifyPackageDirectory(sourceDirectory, {
    publicKey,
    expectedKind: 'knowledge',
    expectedPackageId,
    expectedKeyId,
    compatibility,
  })
  const root = path.resolve(dataDirectory)
  const releasePath = await installRelease(
    verified,
    path.join(root, 'knowledge', 'releases'),
    path.join(root, 'knowledge', 'staging'),
  )
  return { version: verified.version, releasePath, manifestSha256: verified.manifestSha256 }
}

/** Activate only a previously installed and re-verified Knowledge release. */
export async function activateKnowledgeRelease({
  dataDirectory,
  version,
  publicKey,
  expectedPackageId = 'petit-planner-knowledge',
  expectedKeyId,
  compatibility,
}) {
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) fail('invalid Knowledge version')
  const root = path.resolve(dataDirectory)
  const releasePath = path.join(root, 'knowledge', 'releases', version)
  const verified = await verifyPackageDirectory(releasePath, {
    publicKey,
    expectedKind: 'knowledge',
    expectedPackageId,
    expectedKeyId,
    compatibility,
  })
  if (verified.version !== version) fail('Knowledge release directory and manifest version differ')
  const pointer = {
    version,
    manifestSha256: verified.manifestSha256,
    activatedAt: new Date().toISOString(),
  }
  const pointerPath = path.join(root, 'knowledge', 'active.json')
  await mkdir(path.dirname(pointerPath), { recursive: true })
  const temporary = `${pointerPath}.${randomUUID()}.tmp`
  await writeFile(temporary, `${JSON.stringify(pointer, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
  try {
    await rename(temporary, pointerPath)
  } catch (error) {
    await rm(temporary, { force: true })
    throw error
  }
  return pointer
}

/** Read the active pointer and verify that it still names an intact release. */
export async function readActiveKnowledge({
  dataDirectory,
  publicKey,
  expectedPackageId = 'petit-planner-knowledge',
  expectedKeyId,
  compatibility,
}) {
  const pointerPath = path.join(path.resolve(dataDirectory), 'knowledge', 'active.json')
  let pointer
  try {
    pointer = JSON.parse(await readFile(pointerPath, 'utf8'))
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined
    fail(`cannot read active Knowledge pointer: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (!isRecord(pointer) || typeof pointer.version !== 'string' || !VERSION_PATTERN.test(pointer.version)
    || typeof pointer.manifestSha256 !== 'string' || !SHA256_PATTERN.test(pointer.manifestSha256)) {
    fail('active Knowledge pointer is malformed')
  }
  const verified = await verifyPackageDirectory(
    path.join(path.dirname(pointerPath), 'releases', pointer.version),
    { publicKey, expectedKind: 'knowledge', expectedPackageId, expectedKeyId, compatibility },
  )
  if (verified.version !== pointer.version) fail('active Knowledge directory and manifest version differ')
  if (verified.manifestSha256 !== pointer.manifestSha256) fail('active Knowledge manifest no longer matches active.json')
  return { ...pointer, manifest: verified.manifest }
}

/** Store an immutable Skill release; activation is a separate user-confirmed action. */
export async function installSkillRelease({
  sourceDirectory,
  dataDirectory,
  publicKey,
  expectedPackageId = 'outdoor-planning',
  expectedKeyId,
  compatibility,
}) {
  const verified = await verifyPackageDirectory(sourceDirectory, {
    publicKey,
    expectedKind: 'skill',
    expectedPackageId,
    expectedKeyId,
    compatibility,
  })
  const root = path.resolve(dataDirectory)
  const releasePath = await installRelease(
    verified,
    path.join(root, 'skills', 'releases'),
    path.join(root, 'skills', 'staging'),
  )
  return { version: verified.version, releasePath, manifestSha256: verified.manifestSha256 }
}

/**
 * Replace the active Skill directory, retaining the previous one for rollback.
 * The caller must obtain user confirmation before calling this function.
 */
export async function activateSkillRelease({
  dataDirectory,
  version,
  publicKey,
  expectedPackageId = 'outdoor-planning',
  expectedKeyId,
  compatibility,
}) {
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) fail('invalid Skill version')
  const root = path.resolve(dataDirectory)
  const skillRoot = path.join(root, 'skills')
  const releasePath = path.join(skillRoot, 'releases', version)
  const verified = await verifyPackageDirectory(releasePath, {
    publicKey,
    expectedKind: 'skill',
    expectedPackageId,
    expectedKeyId,
    compatibility,
  })
  if (verified.version !== version) fail('Skill release directory and manifest version differ')
  const currentPath = path.join(skillRoot, 'current')
  const stagePath = path.join(skillRoot, `.current-${randomUUID()}`)
  const backupPath = path.join(skillRoot, 'backups', `${Date.now()}-${randomUUID()}`)
  await mkdir(path.dirname(backupPath), { recursive: true })
  try {
    await copyVerifiedPackage(verified, stagePath)
    let hadCurrent = false
    try {
      await lstat(currentPath)
      hadCurrent = true
      await rename(currentPath, backupPath)
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
    try {
      await rename(stagePath, currentPath)
    } catch (error) {
      if (hadCurrent) await rename(backupPath, currentPath)
      throw error
    }
  } catch (error) {
    await rm(stagePath, { recursive: true, force: true })
    throw error
  }
  return {
    version,
    currentPath,
    backupPath: await exists(backupPath) ? backupPath : undefined,
    manifestSha256: verified.manifestSha256,
  }
}


/**
 * Roll back the active Skill directory to the newest retained backup.
 * The caller must obtain explicit user confirmation before invoking this function.
 */
export async function rollbackSkillDirectory({
  dataDirectory,
  publicKey,
  expectedPackageId = 'outdoor-planning',
  expectedKeyId,
  compatibility,
}) {
  const skillRoot = path.join(path.resolve(dataDirectory), 'skills')
  const currentPath = path.join(skillRoot, 'current')
  const backupRoot = path.join(skillRoot, 'backups')
  let backups
  try {
    backups = (await readdir(backupRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
      .reverse()
  } catch (error) {
    if (error?.code === 'ENOENT') fail('no retained Skill backup is available')
    throw error
  }
  if (backups.length === 0) fail('no retained Skill backup is available')
  const selectedBackup = path.join(backupRoot, backups[0])
  await verifyPackageDirectory(selectedBackup, {
    publicKey,
    expectedKind: 'skill',
    expectedPackageId,
    expectedKeyId,
    compatibility,
  })

  const retainedCurrent = path.join(backupRoot, Date.now() + '-rollback-' + randomUUID())
  let hadCurrent = false
  try {
    await lstat(currentPath)
    hadCurrent = true
    await rename(currentPath, retainedCurrent)
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  try {
    await rename(selectedBackup, currentPath)
  } catch (error) {
    if (hadCurrent) await rename(retainedCurrent, currentPath)
    throw error
  }
  return {
    currentPath,
    rolledBackFrom: selectedBackup,
    retainedCurrent: hadCurrent ? retainedCurrent : undefined,
  }
}

/** Restore the most recent retained Skill directory when current/ is absent. */
export async function recoverSkillDirectory({
  dataDirectory,
  publicKey,
  expectedPackageId = 'outdoor-planning',
  expectedKeyId,
  compatibility,
}) {
  const skillRoot = path.join(path.resolve(dataDirectory), 'skills')
  const currentPath = path.join(skillRoot, 'current')
  try {
    await lstat(currentPath)
    return { recovered: false, currentPath }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  const backupRoot = path.join(skillRoot, 'backups')
  let backups
  try {
    backups = (await readdir(backupRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
      .reverse()
  } catch (error) {
    if (error?.code === 'ENOENT') return { recovered: false, currentPath }
    throw error
  }
  if (backups.length === 0) return { recovered: false, currentPath }
  const backupPath = path.join(backupRoot, backups[0])
  await verifyPackageDirectory(backupPath, {
    publicKey,
    expectedKind: 'skill',
    expectedPackageId,
    expectedKeyId,
    compatibility,
  })
  await rename(backupPath, currentPath)
  return { recovered: true, currentPath, backupPath }
}

async function exists(target) {
  try {
    await lstat(target)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
}
