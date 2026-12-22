import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import {
  acquireComponentLock,
  inspectComponentLock,
  UpdaterLockError,
  withComponentLock,
} from '../src/host/transaction-lock.mjs'

test('serializes concurrent transactions for the same component', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-lock-same-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const release = await acquireComponentLock({ dataDirectory: root, component: 'skill', operationId: 'first' })
  try {
    await assert.rejects(
      acquireComponentLock({ dataDirectory: root, component: 'skill', operationId: 'second' }),
      error => error instanceof UpdaterLockError
        && error.code === 'UPDATER_LOCKED'
        && error.details.state.owner.operationId === 'first',
    )
  } finally {
    await release()
  }
  const nextRelease = await acquireComponentLock({ dataDirectory: root, component: 'skill' })
  await nextRelease()
})

test('excludes a competing DSH Host process using the same data directory', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-lock-process-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const marker = path.join(root, 'child-ready')
  const script = `
    import { acquireComponentLock } from './src/host/transaction-lock.mjs'
    import { writeFile } from 'node:fs/promises'
    const [dataDirectory, marker] = process.argv.slice(1)
    const release = await acquireComponentLock({ dataDirectory, component: 'skill', operationId: 'child-process' })
    await writeFile(marker, 'ready')
    await new Promise(resolve => setTimeout(resolve, 350))
    await release()
  `
  const child = spawn(process.execPath, ['--input-type=module', '-e', script, root, marker], {
    cwd: path.resolve('.'),
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let childOutput = ''
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', chunk => { childOutput += chunk })
  try {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      try {
        await access(marker)
        break
      } catch {
        if (child.exitCode !== null) throw new Error('lock worker exited early: ' + childOutput)
        await new Promise(resolve => setTimeout(resolve, 20))
      }
    }
    await access(marker)
    await assert.rejects(
      acquireComponentLock({ dataDirectory: root, component: 'skill' }),
      error => error instanceof UpdaterLockError
        && error.code === 'UPDATER_LOCKED'
        && error.details.state.owner.operationId === 'child-process',
    )
  } finally {
    if (child.exitCode === null) child.kill()
    await new Promise(resolve => {
      if (child.exitCode !== null) resolve()
      else child.once('exit', resolve)
    })
  }
})

test('allows Skill and Knowledge transactions to proceed independently', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-lock-independent-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const skillRelease = await acquireComponentLock({ dataDirectory: root, component: 'skill' })
  const knowledgeRelease = await acquireComponentLock({ dataDirectory: root, component: 'knowledge' })
  await Promise.all([skillRelease(), knowledgeRelease()])
})

test('waits for a released lock and then acquires it', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-lock-wait-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const firstRelease = await acquireComponentLock({ dataDirectory: root, component: 'knowledge' })
  const waiting = acquireComponentLock({
    dataDirectory: root,
    component: 'knowledge',
    timeoutMs: 1000,
    pollIntervalMs: 10,
  })
  await new Promise(resolve => setTimeout(resolve, 40))
  await firstRelease()
  const secondRelease = await waiting
  await secondRelease()
})

test('withComponentLock releases the lock when the operation fails', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-lock-finally-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await assert.rejects(
    withComponentLock({ dataDirectory: root, component: 'skill' }, async () => {
      throw new Error('simulated update failure')
    }),
    /simulated update failure/,
  )
  assert.deepEqual(await inspectComponentLock({ dataDirectory: root, component: 'skill' }), { state: 'FREE' })
})

test('reports dead-owner locks as stale and never removes them implicitly', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-lock-stale-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const lockDirectory = path.join(root, 'locks', 'skill.lock')
  await mkdir(lockDirectory, { recursive: true })
  await writeFile(path.join(lockDirectory, 'owner.json'), JSON.stringify({
    pid: 2147483647,
    host: os.hostname(),
    token: 'dead-owner-token',
    operationId: 'crashed-operation',
    acquiredAt: '2026-12-22T00:00:00.000Z',
  }))
  const state = await inspectComponentLock({ dataDirectory: root, component: 'skill' })
  assert.equal(state.state, 'STALE')
  assert.equal(state.stale, true)
  await assert.rejects(
    acquireComponentLock({ dataDirectory: root, component: 'skill' }),
    error => error instanceof UpdaterLockError && error.code === 'UPDATER_LOCK_STALE',
  )
  assert.match(await readFile(path.join(lockDirectory, 'owner.json'), 'utf8'), /crashed-operation/)
})

test('rejects malformed owner metadata instead of treating it as an empty lock', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'petit-lock-malformed-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const lockDirectory = path.join(root, 'locks', 'knowledge.lock')
  await mkdir(lockDirectory, { recursive: true })
  await writeFile(path.join(lockDirectory, 'owner.json'), '{broken')
  await assert.rejects(
    inspectComponentLock({ dataDirectory: root, component: 'knowledge' }),
    error => error instanceof UpdaterLockError && error.code === 'UPDATER_LOCK_OWNER_INVALID',
  )
})
