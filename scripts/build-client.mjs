import { build } from 'esbuild'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const client = manifest.dsh?.client
if (manifest.private !== true || typeof manifest.name !== 'string') {
  throw new Error('client build requires the private DSH Bundle package manifest')
}
if (client?.platform !== 'web' || client?.immediately !== true
  || !Array.isArray(client.external) || !Array.isArray(client.inject)) {
  throw new Error('package.json must declare dsh.client web platform, immediately, external and inject')
}

const temporary = path.join(root, '.petit-planner-client.cjs')
const output = path.join(root, 'lib', 'client.js')
await mkdir(path.dirname(output), { recursive: true })
try {
  await build({
    entryPoints: [path.join(root, 'src/client/index.mjs')],
    outfile: temporary,
    bundle: true,
    platform: 'browser',
    format: 'cjs',
    target: 'es2022',
    external: client.external,
    packages: 'bundle',
    sourcemap: false,
    minify: false,
    legalComments: 'none',
    logLevel: 'info',
  })
  const bundled = await readFile(temporary, 'utf8')
  const wrapped = [
    'window.__ModuleLoader__.load({',
    `  id: ${JSON.stringify(manifest.name)},`,
    '  factory: (require) => {',
    '    var module = { exports: {} };',
    '    var exports = module.exports;',
    bundled,
    '    return module.exports;',
    '  },',
    '});',
    '',
  ].join('\n')
  await writeFile(output, wrapped, 'utf8')
} finally {
  await rm(temporary, { force: true })
}
