import { defineConfig } from 'vite'
import { memoryProfiles } from './server/memoryProfiles.ts'
import { arenaRequest, type Store, type Row } from './server/rooms.ts'
import { memoryQueue } from './server/memoryQueue.ts'

// The dev server exercises the same two-seat protocol without a database.
// Vercel uses api/room.ts and PostgreSQL instead.
export default defineConfig({
  optimizeDeps: { include: ['three'] },
  plugins: [
    {
      name: 'local-rooms',
      apply: 'serve',
      configureServer(server) {
        const rooms = new Map<string, Row>()
        const profiles = memoryProfiles()
        const memory: Store = {
          ...profiles,
          queue: memoryQueue(rooms),
          async create(code, state) {
            const now = Date.now()
            for (const [key, row] of rooms) if (row.expires <= now) rooms.delete(key)
            if (rooms.has(code)) return null
            const row = { state, version: 1, now, expires: now + 600000 }
            rooms.set(code, row)
            return row
          },
          async read(code) {
            const row = rooms.get(code),
              now = Date.now()
            return row && row.expires > now ? { ...row, now } : null
          },
          async save(code, row, state, extend, before) {
            if (rooms.get(code)?.version !== row.version || Date.now() >= before) return false
            profiles.settle(state)
            rooms.set(code, {
              ...row,
              state,
              version: row.version + 1,
              expires: extend ? Date.now() + 900000 : row.expires,
            })
            return true
          },
        }
        server.middlewares.use('/api/room', async (req, res) => {
          res.setHeader('Content-Type', 'application/json')
          if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) {
            res.statusCode = 405
            res.end('{}')
            return
          }
          try {
            let raw = ''
            for await (const chunk of req) {
              raw += chunk
              if (raw.length > 1024) throw Error()
            }
            res.end(JSON.stringify(await arenaRequest(JSON.parse(raw), memory)))
          } catch {
            res.statusCode = 400
            res.end('{}')
          }
        })
      },
    },
  ],
})
