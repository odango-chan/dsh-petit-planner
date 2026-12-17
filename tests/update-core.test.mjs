import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import {
  activateKnowledgeRelease,
  activateSkillRelease,
  installKnowledgeRelease,
  installSkillRelease,
  readActiveKnowledge,
  recoverSkillDirectory,
  rollbackSkillDirectory,
  verifyPackageDirectory,
} from '../src/update-core.mjs'

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted)
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sorted(value[key])]))
  }
  return value
}

function makeManifest({ kind, packageId, version, payloadPath, payload, privateKey }) {
  const files = [{
    path: payloadPath,
    sha256: createHash('sha256').update(payload).digest('hex'),
    size: Buffer.byteLength(payload),
  }]
  const common = {
    publishedAt: '2026-12-17T00:00:00.000Z',
    minimumPluginApi: '1.0.0',
    releaseNotes: 'Test release.',
    files,
  }
  const manifest = kind === 'skill'
    ? {
      skillId: packageId,
      skillVersion: version,
      skillFormatVersion: '1',
      supportedKnowledgeSchema: '^1.0.0',
      dshCompatibility: '>=0.3.0-rc.3 <0.4.0',
      ...common,
    }
    : {
      packageId,
      knowledgeVersion: version,
      knowledgeSchemaVersion: '1.0.0',
      gameVersion: '1.x',
      sourceRevision: 'test-revision',
      ...common,
    }
  const signature = sign(
    null,
    Buffer.from(JSON.stringify(sorted(manifest))),
    privateKey,
  ).toString('base64')
  return {
    ...manifest,
    signature: { algorithm: 'Ed25519', keyId: 'test-key-1', value: signature },
  }
}

async function fixturePackage(root, {
  kind = 'knowledge',
  packageId = 'petit-planner-knowledge',
  version = '1.0.0',
  payloadPath = 'catalog/items.jsonl',
  payload = '{"id":"flower-daisy"}\n',
  privateKey,
} = {}) {
  const directory = path.join(root, `package-${kind}-${version}`)
  await mkdir(directory, { recursive: true })
  if (!payloadPath.split('/').includes('..')) {
    await mkdir(path.join(directory, path.dirname(payloadPath)), { recursive: true })
    await writeFile(path.join(directory, payloadPath), payload)
  }
  const manifest = makeManifest({ kind, packageId, version, payloadPath, payload, privateKey })
  const manifestName = kind === 'skill' ? 'skill-manifest.json' : 'manifest.json'
  await writeFile(path.join(directory, manifestName), `${JSON.stringify(manifest, null, 2)}\n`)
  return directory
}

const keys = generateKeyPairSync('ed25519')
const publicKey = keys.publicKey
const privateKey = keys.privateKey
const expectedKeyId = 'test-key-1'
const compatibility = {
  pluginApiVersion: '1.0.0',
  skillFormatVersion: '1',
  knowledgeSchemaVersion: '1.0.0',
  dshVersion: '0.3.0-rc.3',
  gameVersion: '1.0.0',
}

test('verifies signed package manifest and every listed file', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-verify-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = await fixturePackage(root, { privateKey })
  const verified = await verifyPackageDirectory(directory, {
    publicKey,
    expectedKind: 'knowledge',
    expectedPackageId: 'petit-planner-knowledge',
    expectedKeyId, compatibility,
  })
  assert.equal(verified.manifest.knowledgeVersion, '1.0.0')
  assert.equal(verified.files.length, 1)
})

test('rejects signature metadata tampering', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-key-id-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = await fixturePackage(root, { privateKey })
  const manifestPath = path.join(directory, 'manifest.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  manifest.signature.keyId = 'untrusted-key-id'
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2))
  await assert.rejects(
    verifyPackageDirectory(directory, { publicKey, expectedKind: 'knowledge', expectedKeyId, compatibility }),
    /unexpected signing keyId/,
  )
})

test('rejects Skill releases outside the installed DSH compatibility range', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-dsh-compat-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = await fixturePackage(root, {
    kind: 'skill', packageId: 'outdoor-planning', version: '2.0.0',
    payloadPath: 'outdoor-planning/SKILL.md', payload: 'skill\n', privateKey,
  })
  await assert.rejects(
    verifyPackageDirectory(directory, {
      publicKey, expectedKind: 'skill', expectedPackageId: 'outdoor-planning',
      expectedKeyId, compatibility: { ...compatibility, dshVersion: '0.2.0' },
    }),
    /incompatible with the installed DSH version/,
  )
})

test('rejects Knowledge releases for a different configured game version', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-game-compat-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = await fixturePackage(root, { privateKey })
  await assert.rejects(
    verifyPackageDirectory(directory, {
      publicKey, expectedKind: 'knowledge', expectedPackageId: 'petit-planner-knowledge',
      expectedKeyId, compatibility: { ...compatibility, gameVersion: '2.0.0' },
    }),
    /incompatible with the configured game version/,
  )
})

test('rejects payload tampering even when the manifest signature remains valid', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-tamper-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = await fixturePackage(root, { privateKey })
  await writeFile(path.join(directory, 'catalog/items.jsonl'), '{"id":"tampered"}\n')
  await assert.rejects(
    verifyPackageDirectory(directory, { publicKey, expectedKind: 'knowledge', expectedKeyId, compatibility }),
    /SHA-256 mismatch/,
  )
})

test('rejects path traversal in a signed manifest', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-path-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = await fixturePackage(root, {
    privateKey,
    payloadPath: '../outside.json',
  })
  await assert.rejects(
    verifyPackageDirectory(directory, { publicKey, expectedKind: 'knowledge', expectedKeyId, compatibility }),
    /unsafe manifest path/,
  )
})

test('installs Knowledge as an immutable release and atomically activates its pointer', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-knowledge-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const sourceDirectory = await fixturePackage(root, { privateKey })
  const dataDirectory = path.join(root, 'dsh-data')
  const installed = await installKnowledgeRelease({ sourceDirectory, dataDirectory, publicKey, expectedKeyId, compatibility })
  assert.equal(installed.version, '1.0.0')

  const pointer = await activateKnowledgeRelease({ dataDirectory, version: '1.0.0', publicKey, expectedKeyId, compatibility })
  assert.equal(pointer.version, '1.0.0')
  const active = await readActiveKnowledge({ dataDirectory, publicKey, expectedKeyId, compatibility })
  assert.equal(active.manifest.knowledgeVersion, '1.0.0')
  assert.equal(await readFile(path.join(installed.releasePath, 'catalog/items.jsonl'), 'utf8'), '{"id":"flower-daisy"}\n')

  const nextSource = await fixturePackage(root, { privateKey, version: '1.1.0', payload: '{"id":"flower-rose"}\n' })
  await installKnowledgeRelease({ sourceDirectory: nextSource, dataDirectory, publicKey, expectedKeyId, compatibility })
  await activateKnowledgeRelease({ dataDirectory, version: '1.1.0', publicKey, expectedKeyId, compatibility })
  const nextActive = await readActiveKnowledge({ dataDirectory, publicKey, expectedKeyId, compatibility })
  assert.equal(nextActive.manifest.knowledgeVersion, '1.1.0')
})

test('activates Skill only from a verified release and retains the previous directory', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-skill-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dataDirectory = path.join(root, 'dsh-data')
  const oldSource = await fixturePackage(root, {
    kind: 'skill',
    packageId: 'outdoor-planning',
    version: '1.0.0',
    payloadPath: 'outdoor-planning/SKILL.md',
    payload: 'old skill\n',
    privateKey,
  })
  const currentRoot = path.join(dataDirectory, 'skills', 'current')
  await mkdir(path.dirname(currentRoot), { recursive: true })
  await cp(oldSource, currentRoot, { recursive: true })

  const sourceDirectory = await fixturePackage(root, {
    kind: 'skill',
    packageId: 'outdoor-planning',
    version: '2.0.0',
    payloadPath: 'outdoor-planning/SKILL.md',
    payload: 'new skill\n',
    privateKey,
  })
  const installed = await installSkillRelease({ sourceDirectory, dataDirectory, publicKey, expectedKeyId, compatibility })
  const activated = await activateSkillRelease({ dataDirectory, version: '2.0.0', publicKey, expectedKeyId, compatibility })

  assert.equal(activated.version, '2.0.0')
  assert.equal(JSON.parse(await readFile(path.join(dataDirectory, 'skills', 'current', 'skill-manifest.json'), 'utf8')).skillVersion, '2.0.0')
  assert.equal(await readFile(path.join(dataDirectory, 'skills', 'current', 'outdoor-planning', 'SKILL.md'), 'utf8'), 'new skill\n')
  assert.equal(await readFile(path.join(activated.backupPath, 'outdoor-planning', 'SKILL.md'), 'utf8'), 'old skill\n')
  assert.equal(await readFile(path.join(installed.releasePath, 'outdoor-planning', 'SKILL.md'), 'utf8'), 'new skill\n')
})

test('rolls back to the retained Skill directory and keeps the replaced version', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-rollback-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dataDirectory = path.join(root, 'dsh-data')
  const oldSource = await fixturePackage(root, {
    kind: 'skill',
    packageId: 'outdoor-planning',
    version: '1.0.0',
    payloadPath: 'outdoor-planning/SKILL.md',
    payload: 'old skill\n',
    privateKey,
  })
  const currentRoot = path.join(dataDirectory, 'skills', 'current')
  await mkdir(path.dirname(currentRoot), { recursive: true })
  await cp(oldSource, currentRoot, { recursive: true })

  const sourceDirectory = await fixturePackage(root, {
    kind: 'skill',
    packageId: 'outdoor-planning',
    version: '2.0.0',
    payloadPath: 'outdoor-planning/SKILL.md',
    payload: 'new skill\n',
    privateKey,
  })
  await installSkillRelease({ sourceDirectory, dataDirectory, publicKey, expectedKeyId, compatibility })
  await activateSkillRelease({ dataDirectory, version: '2.0.0', publicKey, expectedKeyId, compatibility })

  const rollback = await rollbackSkillDirectory({ dataDirectory, publicKey, expectedKeyId, compatibility })
  assert.equal(await readFile(path.join(dataDirectory, 'skills', 'current', 'outdoor-planning', 'SKILL.md'), 'utf8'), 'old skill\n')
  assert.equal(await readFile(path.join(rollback.retainedCurrent, 'outdoor-planning', 'SKILL.md'), 'utf8'), 'new skill\n')
})

test('recovers the newest retained Skill directory if activation was interrupted', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-recovery-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dataDirectory = path.join(root, 'dsh-data')
  const backup = path.join(dataDirectory, 'skills', 'backups', '1000-last-known-good')
  const sourceDirectory = await fixturePackage(root, {
    kind: 'skill',
    packageId: 'outdoor-planning',
    version: '1.0.0',
    payloadPath: 'outdoor-planning/SKILL.md',
    payload: 'restored skill\n',
    privateKey,
  })
  await mkdir(path.dirname(backup), { recursive: true })
  await cp(sourceDirectory, backup, { recursive: true })

  const result = await recoverSkillDirectory({ dataDirectory, publicKey, expectedKeyId, compatibility })
  assert.equal(result.recovered, true)
  assert.equal(await readFile(path.join(dataDirectory, 'skills', 'current', 'outdoor-planning', 'SKILL.md'), 'utf8'), 'restored skill\n')
})

test('refuses to recover a tampered retained Skill backup', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-planner-recovery-tamper-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dataDirectory = path.join(root, 'dsh-data')
  const backup = path.join(dataDirectory, 'skills', 'backups', '1000-last-known-good')
  const sourceDirectory = await fixturePackage(root, {
    kind: 'skill',
    packageId: 'outdoor-planning',
    version: '1.0.0',
    payloadPath: 'outdoor-planning/SKILL.md',
    payload: 'known good skill\n',
    privateKey,
  })
  await mkdir(path.dirname(backup), { recursive: true })
  await cp(sourceDirectory, backup, { recursive: true })
  await writeFile(path.join(backup, 'outdoor-planning', 'SKILL.md'), 'tampered skill\n')

  await assert.rejects(
    recoverSkillDirectory({ dataDirectory, publicKey, expectedKeyId, compatibility }),
    /SHA-256 mismatch/,
  )
})

