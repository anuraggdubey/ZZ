import { neon } from '@neondatabase/serverless'
import { arenaRequest, type Store, type Row } from '../server/rooms.ts'

function postgres(url: string): Store {
  const sql = neon(url)
  const fields = sql`state, version, floor(extract(epoch from clock_timestamp())*1000)::float8 as now,
    floor(extract(epoch from expires_at)*1000)::float8 as expires`
  return {
    async standings(key, edit) {
      const [row] =
        await sql`select arena_standings(${key},${edit?.name ?? null},${edit?.avatar ?? null}) as result`
      return row.result
    },
    async pair(a, b, quickCode) {
      const [row] = await sql`select arena_pair(${a},${b},${quickCode ?? null}) as result`
      return row.result
    },
    async queue(mode, ticket, player, cancel, code) {
      const [row] = await sql`select arena_find(${mode},${ticket},${player},${cancel},${code}) as result`
      return row.result as string
    },
    async create(code, state) {
      const rows = await sql`with cleanup as (
          delete from arena_rooms where code in (select code from arena_rooms where expires_at<=now() limit 32)
        ) insert into arena_rooms (code,state) values (${code},${JSON.stringify(state)}::jsonb)
        on conflict do nothing returning ${fields}`
      return (rows[0] as Row | undefined) ?? null
    },
    async read(code) {
      const rows = await sql`select ${fields} from arena_rooms where code=${code} and expires_at>now()`
      return (rows[0] as Row | undefined) ?? null
    },
    async save(code, row, state, extend, before) {
      if (state.quick && state.players && state.game?.result && !state.changes) {
        const [saved] =
          await sql`select arena_finish(${code},${row.version},${JSON.stringify(state)}::jsonb,${before}) as result`
        if (!saved.result) return false
        Object.assign(state, saved.result)
        return true
      }
      // Optimistic replacement serializes both seats. Recheck the clock under
      // the write so a late bid cannot sneak through while a request is waiting.
      const rows = await sql`update arena_rooms set state=${JSON.stringify(state)}::jsonb,version=version+1,
        expires_at=case when ${extend} then now()+interval '15 minutes' else expires_at end
        where code=${code} and version=${row.version} and expires_at>clock_timestamp()
          and clock_timestamp()<to_timestamp(${before}::float8/1000)
        returning version`
      return rows.length === 1
    },
  }
}

export async function POST(request: Request) {
  const reply = (payload: unknown, status = 200) =>
    Response.json(payload, { status, headers: { 'Cache-Control': 'private, no-store' } })
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    (request.headers.get('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin')
  )
    return reply({ error: 'Invalid request.' }, 403)
  try {
    const body = await request.text()
    if (body.length > 1024) return reply({ error: 'Request too large.' }, 413)
    const data = JSON.parse(body)
    if (!data || typeof data !== 'object') return reply({ error: 'Bad request.' }, 400)
    return reply(await arenaRequest(data, postgres(process.env.DATABASE_URL!)))
  } catch (error) {
    if (error instanceof SyntaxError) return reply({ error: 'Invalid request.' }, 400)
    console.error('Room request failed', error instanceof Error ? error.name : 'Unknown')
    return reply({ error: 'Connection interrupted. Retry shortly.' }, 503)
  }
}
