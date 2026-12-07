// Controle HTTP du build sous la base /kuhn-poker-bayes/.
// Local (defaut) : lance `vite preview` sur le dist/ et interroge http://127.0.0.1:4174/kuhn-poker-bayes/.
// En ligne : `node scripts/check-dist.mjs --url <base>` applique les memes controles de ressources a un site publie.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE_PATH = '/kuhn-poker-bayes/'
// 127.0.0.1 explicite : vite preview lie sinon localhost en IPv6 seul, et fetch de Node resout localhost en IPv4.
const HOST = '127.0.0.1'
const PORT = 4174
const WEB_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(WEB_DIR, 'dist')

const failures = []
const fail = (msg) => failures.push(`ECHEC ${msg}`)

async function status(url, redirect = 'follow') {
  try {
    const res = await fetch(url, { redirect })
    await res.arrayBuffer()
    return res.status
  } catch {
    return 0
  }
}

async function waitFor(url, timeoutMs) {
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    if ((await status(url)) === 200) return true
    await new Promise((r) => setTimeout(r, 250))
  }
  return false
}

function listFiles(dir) {
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(p))
    else out.push(p)
  }
  return out
}

/** Valeurs src= et href= de index.html, hors data:. */
function resourceRefs(html) {
  const refs = []
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const v = m[1] ?? m[2]
    if (v !== undefined && !v.startsWith('data:')) refs.push(v)
  }
  return refs
}

async function checkResources(origin, html) {
  for (const ref of resourceRefs(html)) {
    if (!ref.startsWith(BASE_PATH)) {
      fail(`ressource hors de la base ${BASE_PATH} : ${ref}`)
      continue
    }
    const code = await status(new URL(ref, origin).href)
    if (code !== 200) fail(`ressource ${ref} repond ${code}`)
  }
}

async function main() {
  const urlIdx = process.argv.indexOf('--url')
  if (urlIdx !== -1) {
    const base = process.argv[urlIdx + 1]
    if (!base) {
      fail('--url demande une base')
    } else {
      const baseUrl = base.endsWith('/') ? base : `${base}/`
      const res = await fetch(baseUrl).catch(() => null)
      if (res === null || res.status !== 200) {
        fail(`${baseUrl} repond ${res === null ? 'aucune reponse' : res.status}`)
      } else {
        await checkResources(new URL(baseUrl).origin, await res.text())
      }
    }
    return
  }

  const indexPath = join(DIST, 'index.html')
  if (!existsSync(indexPath)) {
    fail('web/dist/index.html absent : lancer npm --prefix web run build')
    return
  }
  const bad = listFiles(DIST).filter((f) => f.includes('fixtures'))
  for (const f of bad) fail(`fichier de fixtures dans dist/ : ${f}`)

  const viteBin = join(WEB_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  const preview = spawn(process.execPath, [viteBin, 'preview', '--host', HOST, '--port', String(PORT), '--strictPort'], {
    cwd: WEB_DIR,
    stdio: 'ignore',
  })
  try {
    const origin = `http://${HOST}:${PORT}`
    if (!(await waitFor(`${origin}${BASE_PATH}`, 20000))) {
      fail(`${origin}${BASE_PATH} ne repond pas 200 en 20 s`)
      return
    }
    await checkResources(origin, readFileSync(indexPath, 'utf-8'))
    const root = await status(`${origin}/`, 'manual')
    if (root === 200) fail('la racine / sert la page (elle ne doit etre servie que sous la base)')
  } finally {
    preview.kill()
  }
}

await main()
if (failures.length > 0) {
  for (const f of failures) console.log(f)
  process.exit(1)
}
console.log(`OK dist sous ${BASE_PATH}`)
