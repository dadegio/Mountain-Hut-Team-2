// MH-276: run Playwright shards against independently seeded application stacks.
// Supports the project's macOS and Linux development / CI environments.
import { spawn } from 'node:child_process'
import { mkdtemp, mkdir, rm, readFile, copyFile } from 'node:fs/promises'
import { openSync, closeSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const client = fileURLToPath(new URL('../', import.meta.url))
const server = resolve(client, '../mountain-hut-server')
const args = process.argv.slice(2)
const shardCount = Number(process.env.E2E_SHARDS ?? (args.length ? 1 : 2))
const npmCli = process.env.npm_execpath
const children = new Set()
let interrupted = false

if (!npmCli || process.platform === 'win32') {
  throw new Error('Run through npm on macOS/Linux: npm run test:e2e')
}
if (!Number.isInteger(shardCount) || shardCount < 1 || shardCount > 4) {
  throw new Error('E2E_SHARDS must be an integer between 1 and 4')
}
if (args.some(arg => /^(-j|--workers|--shard|--fully-parallel|--output|--reporter|--config|-c)(=|$)/.test(arg))) {
  throw new Error('The isolated runner owns workers, sharding, output and config. Use test:e2e:external for custom configuration.')
}

function stop(child, signal = 'SIGTERM') {
  if (!child.pid) return
  try { process.kill(-child.pid, signal) }
  catch (error) { if (error.code !== 'ESRCH') throw error }
}

function interrupt() {
  interrupted = true
  for (const child of children) stop(child)
}
process.on('SIGINT', interrupt)
process.on('SIGTERM', interrupt)

function launch(cwd, env, npmArgs, stdio = 'inherit') {
  if (interrupted) throw new Error('E2E execution interrupted')
  const child = spawn(process.execPath, [npmCli, ...npmArgs], {
    cwd, env, stdio, detached: true,
  })
  children.add(child)
  const done = new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', (code, signal) => resolve(code ?? (signal ? 1 : 0)))
  })
  // Prevent an unhandled rejection while the service starts.
  done.catch(() => {})
  return { child, done }
}

async function run(cwd, env, npmArgs) {
  const { child, done } = launch(cwd, env, npmArgs)
  try {
    const code = await done
    if (code !== 0) throw new Error(`npm ${npmArgs.join(' ')} exited with ${code}`)
  } finally {
    stop(child)
    children.delete(child)
  }
}

// Reserve distinct ports during selection, then release them before startup.
// A concurrent external process taking a port will fail startup, not reuse it.
async function reservePort() {
  const listener = createServer()
  await new Promise((resolve, reject) => {
    listener.once('error', reject)
    listener.listen(0, '0.0.0.0', resolve)
  })
  return listener
}

async function waitForServer(service, url) {
  const end = Date.now() + 30_000
  while (!interrupted && Date.now() < end) {
    if (service.child.exitCode !== null || service.child.signalCode !== null) {
      throw new Error('Backend exited before becoming ready')
    }
    try {
      await fetch(url, { signal: AbortSignal.timeout(1000) })
      if (service.child.exitCode === null && service.child.signalCode === null) return
    } catch { /* not ready */ }
    await delay(200)
  }
  throw new Error('Backend did not become ready')
}

async function shutdown(service) {
  if (!service) return
  stop(service.child)
  await Promise.race([service.done.catch(() => {}), delay(3000)])
  // Also terminate descendants of the npm process (tsx / Node).
  stop(service.child, 'SIGKILL')
  children.delete(service.child)
}

async function shard(id, ports) {
  const dir = await mkdtemp(join(tmpdir(), `mountain-hut-e2e-${id}-`))
  const log = join(dir, 'server.log')
  const diagnosticDir = join(client, 'test-results', 'server-logs')
  const backend = `http://127.0.0.1:${ports.backend}`
  const frontend = `http://127.0.0.1:${ports.frontend}`
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    PORT: String(ports.backend),
    DB_FILE_NAME: `file:${join(dir, 'test.db')}`,
    APP_URL: frontend,
    SMTP_HOST: '127.0.0.1', SMTP_PORT: '1025', SMTP_SECURE: 'false',
    SMTP_USER: '', SMTP_PASS: '', MAIL_REPLY_TO: '',
    MAIL_FROM_NAME: 'Mountain Hut E2E', MAIL_FROM_ADDRESS: 'booking@mountain-hut.test',
    VITE_API_URL: '/api/v1',
    E2E_BACKEND_URL: backend,
    E2E_CLIENT_PORT: String(ports.frontend),
    E2E_VITE_CACHE_DIR: join(dir, 'vite-cache'),
    E2E_SHARD_ID: String(id),
  }
  let service
  const started = Date.now()
  try {
    console.log(`[shard ${id}/${shardCount}] initializing isolated database`)
    await run(server, env, ['run', 'db:init'])
    await run(server, env, ['run', 'db:seed', '--', '--e2e'])
    const fd = openSync(log, 'w')
    try {
      service = launch(server, env, ['run', 'start:tsx'], ['ignore', fd, fd])
    } finally { closeSync(fd) }
    await waitForServer(service, backend)
    console.log(`[shard ${id}/${shardCount}] backend ready; running Playwright`)
    await run(client, env, ['exec', '--', 'playwright', 'test', '--workers=1', `--shard=${id}/${shardCount}`, ...args])
    console.log(`[shard ${id}/${shardCount}] passed in ${((Date.now() - started) / 1000).toFixed(1)}s`)
  } catch (error) {
    console.error(`[shard ${id}/${shardCount}] failed:`, error.message)
    await shutdown(service)
    service = undefined
    try {
      await mkdir(diagnosticDir, { recursive: true })
      await copyFile(log, join(diagnosticDir, `shard-${id}.log`))
      console.error((await readFile(log, 'utf8')).split('\n').slice(-35).join('\n'))
    } catch { /* startup might have failed before the log was created */ }
    throw error
  } finally {
    await shutdown(service)
    await rm(dir, { recursive: true, force: true })
  }
}

const started = Date.now()
const reservations = []
try {
  for (let i = 0; i < shardCount * 2; i++) reservations.push(await reservePort())
  const ports = Array.from({ length: shardCount }, (_, i) => ({
    backend: reservations[2 * i].address().port,
    frontend: reservations[2 * i + 1].address().port,
  }))
  await Promise.all(reservations.map(listener => new Promise(resolve => listener.close(resolve))))
  const results = await Promise.allSettled(ports.map((pair, i) => shard(i + 1, pair)))
  const failures = results.filter(result => result.status === 'rejected')
  console.log(`E2E: ${shardCount - failures.length}/${shardCount} shards passed in ${((Date.now() - started) / 1000).toFixed(1)}s (including setup)`)
  process.exitCode = interrupted ? 130 : failures.length ? 1 : 0
} finally {
  for (const listener of reservations) if (listener.listening) listener.close()
  for (const child of children) stop(child, 'SIGKILL')
  process.off('SIGINT', interrupt)
  process.off('SIGTERM', interrupt)
}
