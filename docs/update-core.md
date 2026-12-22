# P0-C updater core: first implementation slice

Status: local update core and DSH Host/Client status-check sources are implemented; remote release transport and real DSH runtime acceptance remain pending.

## Scope

This slice provides the security-sensitive local primitives for separately versioned Skill and Knowledge packages:

- Ed25519 manifest verification over canonical JSON (the entire `signature` field is excluded; object keys are recursively sorted). The caller separately pins the expected trusted `keyId` and public key.
- SHA-256 and optional byte-size verification for every manifest-listed file.
- Path traversal, absolute path, drive-prefix, backslash, NUL, duplicate-path and symbolic-link rejection.
- Immutable versioned release directories.
- Knowledge activation through an atomically replaced `active.json` pointer.
- Skill activation through a staged directory swap, preserving the previous active directory for recovery/rollback.
- Startup recovery of the most recent retained Skill directory if a process was interrupted between directory renames.

No network requests are made by the local core. No release source or signing key is embedded. Callers must supply a trusted Ed25519 public key, its expected `keyId`, a locally staged package directory, and a compatibility context (`pluginApiVersion`, `skillFormatVersion`, `knowledgeSchemaVersion`, `dshVersion`, `gameVersion`). Verification fails closed when compatibility context is missing or incompatible.

## Package manifest

Skill package (skill-manifest.json):

```json
{
  "skillId": "outdoor-planning",
  "skillVersion": "1.2.0",
  "skillFormatVersion": "1",
  "minimumPluginApi": "1.0.0",
  "supportedKnowledgeSchema": "^1.0.0",
  "dshCompatibility": ">=0.3.0-rc.3 <0.4.0",
  "publishedAt": "2026-12-17T00:00:00.000Z",
  "releaseNotes": "Example release.",
  "files": [
    {
      "path": "outdoor-planning/SKILL.md",
      "sha256": "<64 lowercase hex characters>",
      "size": 1234
    }
  ],
  "signature": {
    "algorithm": "Ed25519",
    "keyId": "<trusted-key-id>",
    "value": "<base64 Ed25519 signature>"
  }
}
```

Knowledge package (manifest.json) uses packageId, knowledgeVersion, knowledgeSchemaVersion, gameVersion, publishedAt, sourceRevision, minimumPluginApi, releaseNotes, files and signature. It must not contain executable scripts.

The manifest signature covers every field except the entire signature object. algorithm must be Ed25519, and keyId must exactly match the caller's trusted key identity. The caller supplies both the trusted public key and expected key ID; each listed file is verified by SHA-256 and optional byte size.

## Local data layout

```text
$DSH_HOME/data/petit-planner/
  skills/
    releases/<version>/       # immutable, verified packages
    staging/                  # incomplete install work
    current/                  # DSH customSkillDirs target
    backups/<timestamp-id>/   # previous active Skill directories
  knowledge/
    releases/<version>/       # immutable, verified data packages
    staging/
    active.json               # active version + manifest digest
```

## API

`src/update-core.mjs` exports:

- `verifyPackageDirectory(directory, { publicKey, expectedKeyId, expectedKind, expectedPackageId?, compatibility })`
- `installSkillRelease(options)`
- `activateSkillRelease(options)`
- `rollbackSkillDirectory({ dataDirectory, publicKey, expectedKeyId, expectedPackageId?, compatibility })`
- `recoverSkillDirectory({ dataDirectory, publicKey, expectedKeyId, expectedPackageId?, compatibility })`
- `installKnowledgeRelease(options)`
- `activateKnowledgeRelease(options)`
- `readActiveKnowledge(options)`

Skill activation and explicit rollback are mutating operations. The caller must obtain user confirmation before invoking `activateSkillRelease` or `rollbackSkillDirectory`. Both rollback and interrupted-activation recovery re-verify the retained Skill signature, file hashes, key identity and compatibility context before restoring it. Knowledge activation is also an explicit operation; this core does not schedule or silently install updates.

## Known limitations before the full update loop

1. No release manifest discovery, HTTP download, retry policy, key rotation or production trust-root provisioning.
2. Host startup recovery and per-component update transaction serialization are not yet implemented.
3. The Client currently exposes read-only status and manual Check Updates; user-confirmed install, activation and rollback Remote methods/UI remain pending.
4. Knowledge activation does not yet retain and atomically restore a last-known-good pointer backup after a post-activation health check; no automatic pruning is implemented.
5. Runtime behavior of DSH's official watcher against a real Skill replacement still requires end-to-end testing on DSH 0.3.0-rc.3, including Windows.
6. Release hosting and signing-key custody remain undecided. Do not treat a test key or local package as a production trust root.

## Verification

`npm run test:updater` runs the Node built-in test suite. The main `npm test` command includes these tests after the existing Bundle and exported-map checks.


## P0-C.2.1 Host integration slice (2026-12-17)

Status: Host and Client status-page sources are implemented; real DSH 0.3.0-rc.3 runtime acceptance remains NOT_RUN.

### Host plugin and Remote contract

- Bundle patch now inserts the Host plugin entry `petit-planner-updater` from the existing `dsh-petit-planner` package.
- The Host plugin registers `PetitPlannerUpdater` as a `TypertRemoteService` under service key `petitPlannerUpdater` and namespace `petitPlanner`.
- The shared `src/remote.mjs` defines the explicit DSH Typert contribution and JSON schemas for:
  - `petitPlanner.getStatus()`: local Plugin / Skill / Knowledge version and activation state.
  - `petitPlanner.checkUpdates()`: current release-source availability.
- The DSH package Loader imports `./typert` and registers its strict Host `TYPERT` contribution in `ctx.typert.local`; that contribution reuses the same invocation descriptors as `./remote`. The Client mounts `TYPERT_REMOTE` through `ctx.remote.$mount()`. No custom HTTP endpoint, second RPC channel or source-mode fallback is introduced.
- Both methods are Owner-only. They are read-only in this slice.
- The Client adds a Plugins-page `plugins.row.config` row under `dsh-petit-planner#petit-planner-updater`, showing Plugin / Skill / Knowledge versions, Skill and Knowledge activation states, and release-source availability. It exposes a user-triggered Check Updates action; the Host currently returns `SOURCE_UNAVAILABLE`.
- Since no Skill or Knowledge release channel has been selected, `checkUpdates()` returns `SOURCE_UNAVAILABLE` without making a network request.

### Skill provider roots

The Agent Preset continues to mount DSH's official `skill-filesystem` provider. Its roots now follow the P0-B candidate contract:

- `customSkillDirs`: `dshPath('data', 'petit-planner', 'skills', 'current')` (rank 300).
- `bundledSkillDir`: the package's existing `skills/` directory (rank 600).

The updater writes only into the plugin-owned data directory. DSH remains responsible for discovery, priority resolution and watcher-driven refresh. No custom Skill Registry or watcher is introduced.

### Verification and limits

The static Bundle check now verifies both Host plugin registration and the two Skill roots. CI also syntax-checks the Host entry and Remote contribution.

Not yet implemented or verified:
1. Real DSH 0.3.0-rc.3 runtime acceptance of the Client module, Plugins-page slot, Remote mount and Host-to-Client calls.
2. Skill / Knowledge release discovery, download, production trust-root provisioning and key rotation.
3. User-confirmed install and rollback UI, and the mutation endpoints.
4. DSH watcher refresh after a real Host-side `SKILL.md` replacement on Windows and Linux.

This slice must not be described as a completed Host/Client loop or as an accepted P0-C release manager.


### P0-C.2.2 Client status page and module build (2026-12-17)

- Added `src/client/index.mjs` as the Client entry with plugin name `petit-planner-updater`.
- The Client mounts the shared Typert contribution with `ctx.remote.$mount(TYPERT_REMOTE)` and calls only the two read-only Host methods.
- Added a Plugins-page `plugins.row.config` slot registration keyed to `dsh-petit-planner#petit-planner-updater`.
- The page shows independent Plugin / Skill / Knowledge versions and Skill / Knowledge activation states, release-source configuration, and an explicit Check Updates button.
- Added a reproducible esbuild wrapper that emits `lib/client.js` in the DSH Client ModuleLoader factory format. DSH modules remain external through `dsh.client.external`; the pure Typert `remote-info` protocol layer is bundled inline.
- The CI installs package dependencies, builds the Client module, then runs `npm pack --dry-run` on Ubuntu and Windows.

This remains a status/check UI only. It does not yet expose install, activation, rollback or update-confirmation actions. A successful build does not prove that the module has been loaded by a real DSH UI.


## P0-C.3a：更新事务协调基础（2026-12-22）

Status: implemented as a channel-neutral foundation; not yet wired to mutation Remote methods because those methods and user-confirmation UI are not part of the current read-only P0-C.2 contract.

### Cross-process component locks

- `src/host/transaction-lock.mjs` adds exclusive filesystem locks under `$DSH_HOME/data/petit-planner/locks/`.
- Skill and Knowledge use independent lock names and can proceed concurrently; operations targeting the same component are serialized across Host processes.
- Lock metadata records PID, host, operation ID and acquisition time. Lock release verifies the recorded owner and random token before removing the lock.
- `withComponentLock()` guarantees release in a `finally` path when the operation succeeds or throws.
- A dead local PID or an old lock directory without owner metadata is reported as `STALE` / `ORPHANED`. Stale locks are never removed automatically. The current slice deliberately fails closed and requires a separate, explicit recovery decision; it does not risk deleting a lock that may have been reacquired by another process.
- `PetitPlannerUpdater.runUpdateTransaction(component, operation)` is an internal Host helper for future install/activate/rollback handlers. It is not part of the Remote API and no mutation action is exposed yet.

### Validation

The Node test suite covers same-component exclusion, independent Skill/Knowledge locks, bounded waiting, release after operation failure, stale-lock fail-closed behavior and malformed owner metadata. The existing Ubuntu/Windows CI matrix validates this code on both operating systems.

### Still pending

- Wire the coordinator into future install/activate/rollback transactions and Host startup recovery.
- Add an explicit Owner-confirmed stale-lock recovery flow after defining its UX and audit record.
- Freeze Skill and Knowledge release channels and the production trust-root/keyId mapping before implementing release discovery or download.
- Keep DSH Plugin updates delegated to the native Plugin Manager; do not introduce a second Plugin updater.
- No automatic update, timer, background polling, release source or production key is configured by this slice.
