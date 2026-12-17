import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { readUpdaterStatus } from '../src/host/status.mjs'

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`)
}

test('reports both packages as not installed when no updater data exists', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-status-empty-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const status = await readUpdaterStatus({ dataRoot: root, pluginVersion: '0.1.0' })
  assert.deepEqual(status, {
    pluginVersion: '0.1.0',
    skillVersion: null,
    knowledgeVersion: null,
    skillState: 'NOT_INSTALLED',
    knowledgeState: 'NOT_INSTALLED',
    releaseSourceConfigured: false,
  })
})

test('reports selected Skill and Knowledge releases without claiming signature re-verification', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-status-active-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeJson(path.join(root, 'skills/current/skill-manifest.json'), {
    skillId: 'outdoor-planning', skillVersion: '2.1.0', skillFormatVersion: '1',
    minimumPluginApi: '1', supportedKnowledgeSchema: '1', dshCompatibility: '>=0.3.0-rc.3 <0.4.0',
    publishedAt: '2026-12-17T00:00:00.000Z', releaseNotes: 'test',
    files: [{ path: 'outdoor-planning/SKILL.md', sha256: 'a'.repeat(64) }],
  })
  await mkdir(path.join(root, 'skills/current/outdoor-planning'), { recursive: true })
  await writeFile(path.join(root, 'skills/current/outdoor-planning/SKILL.md'), `---\nname: outdoor-planning\ndescription: test\n---\n`)
  await writeJson(path.join(root, 'knowledge/active.json'), {
    version: '3.2.0', manifestSha256: 'a'.repeat(64),
  })
  await writeJson(path.join(root, 'knowledge/releases/3.2.0/manifest.json'), {
    packageId: 'petit-planner-knowledge', knowledgeVersion: '3.2.0', knowledgeSchemaVersion: '1',
    gameVersion: '1.x', sourceRevision: 'test-revision', minimumPluginApi: '1',
    publishedAt: '2026-12-17T00:00:00.000Z', releaseNotes: 'test',
    files: [{ path: 'catalog/items.jsonl', sha256: 'a'.repeat(64), size: 1 }],
  })

  const status = await readUpdaterStatus({ dataRoot: root, pluginVersion: '0.1.0' })
  assert.equal(status.skillVersion, '2.1.0')
  assert.equal(status.skillState, 'ACTIVE_UNVERIFIED')
  assert.equal(status.knowledgeVersion, '3.2.0')
  assert.equal(status.knowledgeState, 'ACTIVE_UNVERIFIED')
})

test('rejects a traversal-like Knowledge pointer without reading outside the data root', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-status-traversal-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeJson(path.join(root, 'knowledge/active.json'), {
    version: '../../outside',
  })
  const status = await readUpdaterStatus({ dataRoot: root, pluginVersion: '0.1.0' })
  assert.equal(status.knowledgeVersion, null)
  assert.equal(status.knowledgeState, 'INVALID')
})

test('reports a dangling Knowledge active pointer as invalid', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-status-dangling-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await writeJson(path.join(root, 'knowledge/active.json'), { version: '3.2.0' })
  const status = await readUpdaterStatus({ dataRoot: root, pluginVersion: '0.1.0' })
  assert.equal(status.knowledgeVersion, '3.2.0')
  assert.equal(status.knowledgeState, 'INVALID')
})

test('reports malformed active metadata as invalid rather than active', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-status-malformed-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(path.join(root, 'skills/current'), { recursive: true })
  await writeFile(path.join(root, 'skills/current/skill-manifest.json'), '{broken')
  await mkdir(path.join(root, 'knowledge'), { recursive: true })
  await writeFile(path.join(root, 'knowledge/active.json'), '{broken')

  const status = await readUpdaterStatus({ dataRoot: root, pluginVersion: '0.1.0' })
  assert.equal(status.skillState, 'INVALID')
  assert.equal(status.knowledgeState, 'INVALID')
})
