import { randomUUID } from 'node:crypto'
import { hostname } from 'node:os'
import { lstat, mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const COMPONENTS = new Set(['skill', 'knowledge'])
const OWNER_FILE = 'owner.json'
const DEFAULT_POLL_INTERVAL_MS = 40
const DEFAULT_ORPHAN_GRACE_MS = 30_000

export class UpdaterLockError extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'UpdaterLockError'
    this.code = code
    this.details = details
  }
}

function validateComponent(component) {
  if (!COMPONENTS.has(component)) {
    throw new UpdaterLockError('UPDATER_LOCK_COMPONENT_INVALID', 'Component must be skill or knowledge.', { component })
  }
}

function validateTiming({ timeoutMs, pollIntervalMs, orphanGraceMs }) {
  for (const [name, value] of Object.entries({ timeoutMs, pollIntervalMs, orphanGraceMs })) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new UpdaterLockError('UPDATER_LOCK_ARGUMENT_INVALID', name + ' must be a non-negative safe integer.', { name, value })
    }
  }
  if (pollIntervalMs === 0) {
    throw new UpdaterLockError('UPDATER_LOCK_ARGUMENT_INVALID', 'pollIntervalMs must be greater than zero.')
  }
}

async function ensureRealDirectory(directory) {
  await mkdir(directory, { recursive: true })
  const stat = await lstat(directory)
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw new UpdaterLockError('UPDATER_LOCK_PATH_INVALID', 'Updater lock path must be a real directory.', { directory })
  }
}

function processIsAlive(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return undefined
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    if (error?.code === 'ESRCH') return false
    if (error?.code === 'EPERM') return true
    return undefined
  }
}

async function readLockState(lockDirectory, { orphanGraceMs = DEFAULT_ORPHAN_GRACE_MS } = {}) {
  let directoryStat
  try {
    directoryStat = await lstat(lockDirectory)
  } catch (error) {
    if (error?.code === 'ENOENT') return { state: 'FREE' }
    throw error
  }
  if (!directoryStat.isDirectory() || directoryStat.isSymbolicLink()) {
    throw new UpdaterLockError('UPDATER_LOCK_PATH_INVALID', 'Updater lock entry is not a real directory.', { lockDirectory })
  }

  const ownerPath = path.join(lockDirectory, OWNER_FILE)
  let owner
  try {
    const ownerStat = await lstat(ownerPath)
    if (!ownerStat.isFile() || ownerStat.isSymbolicLink()) {
      throw new UpdaterLockError('UPDATER_LOCK_OWNER_INVALID', 'Updater lock owner must be a regular file.', { ownerPath })
    }
    owner = JSON.parse(await readFile(ownerPath, 'utf8'))
  } catch (error) {
    if (error?.code === 'ENOENT') {
      const ageMs = Math.max(0, Date.now() - directoryStat.mtimeMs)
      return {
        state: ageMs >= orphanGraceMs ? 'ORPHANED' : 'INITIALIZING',
        stale: ageMs >= orphanGraceMs,
        ageMs,
        owner: undefined,
      }
    }
    if (error instanceof SyntaxError) {
      throw new UpdaterLockError('UPDATER_LOCK_OWNER_INVALID', 'Updater lock owner metadata is not valid JSON.', { ownerPath })
    }
    throw error
  }
  if (owner === null || typeof owner !== 'object' || Array.isArray(owner)
    || !Number.isSafeInteger(owner.pid) || owner.pid <= 0
    || typeof owner.host !== 'string'
    || typeof owner.token !== 'string' || owner.token.length === 0
    || typeof owner.operationId !== 'string' || owner.operationId.length === 0
    || typeof owner.acquiredAt !== 'string'
    || Number.isNaN(Date.parse(owner.acquiredAt))) {
    throw new UpdaterLockError('UPDATER_LOCK_OWNER_INVALID', 'Updater lock owner metadata is malformed.', { ownerPath })
  }

  const sameHost = owner.host === hostname()
  const alive = sameHost ? processIsAlive(owner.pid) : undefined
  return {
    state: sameHost && alive === false ? 'STALE' : 'HELD',
    stale: sameHost && alive === false,
    owner: {
      pid: owner.pid,
      host: owner.host,
      acquiredAt: owner.acquiredAt,
      operationId: owner.operationId,
    },
  }
}

/** Inspect a Skill or Knowledge transaction lock without changing it. */
export async function inspectComponentLock({ dataDirectory, component, orphanGraceMs = DEFAULT_ORPHAN_GRACE_MS }) {
  validateComponent(component)
  const lockRoot = path.join(path.resolve(dataDirectory), 'locks')
  try {
    const stat = await lstat(lockRoot)
    if (!stat.isDirectory() || stat.isSymbolicLink()) {
      throw new UpdaterLockError('UPDATER_LOCK_PATH_INVALID', 'Updater lock root must be a real directory.', { lockRoot })
    }
  } catch (error) {
    if (error?.code === 'ENOENT') return { state: 'FREE' }
    throw error
  }
  return readLockState(path.join(lockRoot, component + '.lock'), { orphanGraceMs })
}

/**
 * Acquire an exclusive cross-process lock for one update component.
 * Stale/orphaned locks are reported but never removed automatically; clearing
 * one is a recovery decision and must not race a new owner.
 */
export async function acquireComponentLock({
  dataDirectory,
  component,
  operationId = randomUUID(),
  timeoutMs = 0,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  orphanGraceMs = DEFAULT_ORPHAN_GRACE_MS,
  signal,
}) {
  validateComponent(component)
  validateTiming({ timeoutMs, pollIntervalMs, orphanGraceMs })
  if (typeof operationId !== 'string' || operationId.length === 0) {
    throw new UpdaterLockError('UPDATER_LOCK_ARGUMENT_INVALID', 'operationId must be a non-empty string.')
  }

  const lockRoot = path.join(path.resolve(dataDirectory), 'locks')
  await ensureRealDirectory(lockRoot)
  const lockDirectory = path.join(lockRoot, component + '.lock')
  const token = randomUUID()
  const owner = {
    pid: process.pid,
    host: hostname(),
    token,
    operationId,
    acquiredAt: new Date().toISOString(),
  }
  const deadline = Date.now() + timeoutMs

  while (true) {
    if (signal?.aborted) {
      throw new UpdaterLockError('UPDATER_LOCK_ABORTED', 'Waiting for the updater lock was aborted.', { component })
    }
    try {
      await mkdir(lockDirectory)
      try {
        await writeFile(path.join(lockDirectory, OWNER_FILE), JSON.stringify(owner, null, 2) + '\n', {
          flag: 'wx',
          mode: 0o600,
        })
      } catch (error) {
        await rm(lockDirectory, { recursive: true, force: true })
        throw error
      }

      let released = false
      return async function release() {
        if (released) return
        const state = await readLockState(lockDirectory, { orphanGraceMs })
        if (state.state !== 'HELD' || state.owner?.pid !== owner.pid || state.owner?.host !== owner.host) {
          throw new UpdaterLockError('UPDATER_LOCK_OWNERSHIP_LOST', 'Updater lock ownership changed before release.', {
            component,
            operationId,
            state,
          })
        }
        const ownerPath = path.join(lockDirectory, OWNER_FILE)
        const ownerFile = JSON.parse(await readFile(ownerPath, 'utf8'))
        if (ownerFile.token !== token) {
          throw new UpdaterLockError('UPDATER_LOCK_OWNERSHIP_LOST', 'Updater lock token does not match the current owner.', {
            component,
            operationId,
          })
        }
        await rm(ownerPath)
        await rmdir(lockDirectory)
        released = true
      }
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
      const state = await readLockState(lockDirectory, { orphanGraceMs })
      if (state.state === 'STALE' || state.state === 'ORPHANED') {
        throw new UpdaterLockError(
          'UPDATER_LOCK_STALE',
          'A stale updater lock needs explicit recovery; it was not removed automatically.',
          { component, operationId, state },
        )
      }
      if (Date.now() >= deadline) {
        throw new UpdaterLockError('UPDATER_LOCKED', 'Another ' + component + ' update transaction is already running.', {
          component,
          operationId,
          state,
        })
      }
      await new Promise((resolve, reject) => {
        if (signal?.aborted) {
          reject(new UpdaterLockError('UPDATER_LOCK_ABORTED', 'Waiting for the updater lock was aborted.', { component }))
          return
        }
        let onAbort
        const timer = setTimeout(() => {
          if (signal && onAbort) signal.removeEventListener('abort', onAbort)
          resolve()
        }, pollIntervalMs)
        if (signal) {
          onAbort = () => {
            clearTimeout(timer)
            signal.removeEventListener('abort', onAbort)
            reject(new UpdaterLockError('UPDATER_LOCK_ABORTED', 'Waiting for the updater lock was aborted.', { component }))
          }
          signal.addEventListener('abort', onAbort, { once: true })
        }
      })
    }
  }
}

/** Run one update transaction while holding its component's cross-process lock. */
export async function withComponentLock(options, operation) {
  if (typeof operation !== 'function') {
    throw new UpdaterLockError('UPDATER_LOCK_ARGUMENT_INVALID', 'operation must be a function.')
  }
  const release = await acquireComponentLock(options)
  try {
    return await operation()
  } finally {
    await release()
  }
}
