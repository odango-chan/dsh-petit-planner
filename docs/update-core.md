# P0-C updater core: first implementation slice

Status: implemented as an isolated local core; DSH Host/Client wiring and remote release transport are not yet implemented.

## Scope

This slice provides the security-sensitive local primitives for separately versioned Skill and Knowledge packages:

- Ed25519 manifest verification over canonical JSON (the signature value is omitted, while `algorithm` and `keyId` remain signed; object keys are recursively sorted).
- SHA-256 and optional byte-size verification for every manifest-listed file.
- Path traversal, absolute path, drive-prefix, backslash, NUL, duplicate-path and symbolic-link rejection.
- Immutable versioned release directories.
- Knowledge activation through an atomically replaced `active.json` pointer.
- Skill activation through a staged directory swap, preserving the previous active directory for recovery/rollback.
- Startup recovery of the most recent retained Skill directory if a process was interrupted between directory renames.

No network requests are made. No release source or signing key is embedded. Callers must supply a trusted public key and a locally staged package directory.

## Package manifest

Skill package:

```json
{
  "kind": "skill",
  "packageId": "outdoor-planning",
  "version": "1.2.0",
  "skillFormatVersion": "1",
  "files": [
    {
      "path": "outdoor-planning/SKILL.md",
      "sha256": "<64 lowercase hex characters>",
      "size": 1234
    }
  ],
  "signature": {
    "algorithm": "Ed25519",
    "keyId": "petit-planner-release-2026",
    "value": "<base64 Ed25519 signature>"
  }
}
```

Knowledge package uses `kind: "knowledge"`, `packageId: "petit-planner-knowledge"` and `knowledgeSchemaVersion`. It should also carry its game version, release notes, source revision and full payload file list. The manifest signature covers every manifest field and the signature metadata (`algorithm`, `keyId`), excluding only the signature value itself; each listed file is verified by SHA-256 and optional byte size.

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

- `verifyPackageDirectory(directory, options)`
- `installSkillRelease(options)`
- `activateSkillRelease(options)`
- `rollbackSkillDirectory(dataDirectory)`
- `recoverSkillDirectory(dataDirectory)`
- `installKnowledgeRelease(options)`
- `activateKnowledgeRelease(options)`
- `readActiveKnowledge(options)`

Skill activation is a mutating operation. The caller must obtain explicit user confirmation before invoking `activateSkillRelease`. Knowledge activation is also an explicit operation; this core does not schedule or silently install updates.

## Known limitations before Host integration

1. No release manifest discovery, HTTP download, key rotation or trust-root provisioning.
2. No Host service, DSH Remote API, Client settings page or UI confirmation flow yet.
3. No cleanup/retention policy for old releases; automatic deletion is intentionally absent.
4. Skill directory replacement is a two-rename transaction. If interrupted with `current/` absent, call `recoverSkillDirectory` before registering the Skill root. `rollbackSkillDirectory` swaps the newest retained backup into `current/` and keeps the replaced version as another backup. The previous directories are retained; no automatic pruning occurs.
5. Runtime behavior of DSH's watcher against this directory replacement still requires an end-to-end test on DSH 0.3.0-rc.3, including Windows.
6. Release hosting and signing-key custody remain undecided. Do not treat a test key or local package as a production trust root.

## Verification

`npm run test:updater` runs the Node built-in test suite. The main `npm test` command includes these tests after the existing Bundle and exported-map checks.
