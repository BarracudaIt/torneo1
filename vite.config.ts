import { readdirSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { validateTournament } from './src/shared/schema.ts'

/**
 * Local persistence for dev and preview.
 *
 * The static production build on GitHub Pages stores its data in
 * `public/data.json` (read) and commits to it through the GitHub API (write).
 * On a local server this middleware exposes the same file through `/api/state`
 * and `/data.json`, so nothing is stored only in the browser.
 */
function localTournamentState(): Plugin {
  let dataFile = ''
  const bodyLimit = 512 * 1024

  const middleware = async (
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
    next: () => void,
  ) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname
    const isState = pathname === '/api/state'
    const isData = pathname === '/data.json'
    if (!isState && !isData) return next()

    const send = (status: number, payload: unknown) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify(payload))
    }

    try {
      if ((req.method === 'GET' || req.method === 'HEAD') && (isState || isData)) {
        const raw = await readFile(dataFile, 'utf8')
        const parsed: unknown = JSON.parse(raw)
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        res.end(req.method === 'HEAD' ? undefined : raw)
        void parsed
        return
      }

      if (req.method === 'PUT' && isState) {
        let size = 0
        const chunks: Buffer[] = []
        for await (const chunk of req) {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
          size += buffer.length
          if (size > bodyLimit) {
            send(413, { error: 'I dati da salvare sono troppo grandi.' })
            return
          }
          chunks.push(buffer)
        }
        let parsed: unknown
        try {
          parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        } catch {
          send(400, { error: 'Il contenuto della richiesta non è JSON valido.' })
          return
        }
        const result = validateTournament(parsed)
        if (!result.ok) {
          send(400, { error: result.error })
          return
        }
        const saved = { ...result.state, updatedAt: Date.now() }
        const serialized = `${JSON.stringify(saved, null, 2)}\n`
        const temporary = `${dataFile}.tmp`
        await writeFile(temporary, serialized, 'utf8')
        await rename(temporary, dataFile)
        send(200, saved)
        return
      }

      if (isState) {
        send(405, { error: 'Metodo non supportato.' })
        return
      }
      next()
    } catch (error) {
      if (isData) return next()
      const message =
        error instanceof Error ? error.message : 'Errore di lettura o scrittura.'
      send(500, { error: `Salvataggio locale non riuscito: ${message}` })
    }
  }

  return {
    name: 'trio-arena-local-state',
    configResolved(config) {
      dataFile = resolve(config.root, 'public/data.json')
    },
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

/**
 * Media files accepted in `public/jingle` (any file name).
 * MP3 and MP4 are the main formats; the player also reads the others.
 */
const JINGLE_FILE_PATTERN = /\.(mp3|mp4|m4v|webm|mov|ogg|oga|wav|m4a|aac)$/i

/**
 * Builds `virtual:jingles`: the list of audio/video files inside
 * `public/jingle`. Drop new files in that folder; dev and build pick them up.
 * The local server also exposes the live list at `/api/jingles`.
 */
function jingleManifest(): Plugin {
  const virtualId = 'virtual:jingles'
  const resolvedId = '\0virtual:jingles'
  let jingleDir = ''

  const list = (): string[] => {
    try {
      return readdirSync(jingleDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && JINGLE_FILE_PATTERN.test(entry.name))
        .map((entry) => `./jingle/${encodeURIComponent(entry.name)}`)
        .sort((a, b) => a.localeCompare(b))
    } catch {
      return []
    }
  }

  const jinglesMiddleware = (
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
    next: () => void,
  ) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname
    if (pathname !== '/api/jingles') return next()
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405
      res.end()
      return
    }
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(
      req.method === 'HEAD' ? undefined : JSON.stringify({ jingles: list() }),
    )
  }

  return {
    name: 'torneo-jingle-manifest',
    configResolved(config) {
      jingleDir = resolve(config.root, 'public/jingle')
    },
    resolveId(id) {
      if (id === virtualId) return resolvedId
    },
    load(id) {
      if (id === resolvedId) return `export default ${JSON.stringify(list())}`
    },
    configureServer(server) {
      server.middlewares.use(jinglesMiddleware)
      const refresh = (file: string) => {
        const normalized = file.replace(/\\/g, '/')
        if (!normalized.includes('/public/jingle/')) return
        const mod = server.moduleGraph.getModuleById(resolvedId)
        if (mod) server.moduleGraph.invalidateModule(mod)
        server.ws.send({ type: 'full-reload' })
      }
      server.watcher.on('add', refresh)
      server.watcher.on('unlink', refresh)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), localTournamentState(), jingleManifest()],
})
