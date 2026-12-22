import type { Mode } from '../src/game.ts'
import type { Row, Queue } from './rooms.ts'

type Entry = {
  player: string
  expires: number
  peer?: string
  host?: boolean
  result?: string
}

// Local-only equivalent of the database queue. A poll runs synchronously so
// two requests cannot reserve the same ticket or confirm the same pair twice.
export function memoryQueue(rooms: Map<string, Row>, clock = Date.now): Queue {
  const queues: Record<Mode, Map<string, Entry>> = { duel: new Map(), squad: new Map() }

  function release(queue: Map<string, Entry>, entry: Entry) {
    if (entry.peer === undefined) return
    const peer = queue.get(entry.peer)
    if (peer) {
      delete peer.host
      delete peer.peer
    }
    delete entry.peer
    delete entry.host
  }

  return async (mode, ticket, player, cancel, code) => {
    const now = clock()
    for (const [key, room] of rooms) if (room.expires <= now) rooms.delete(key)
    for (const queue of Object.values(queues)) {
      for (const [key, entry] of queue) {
        if (entry.expires > now) continue
        release(queue, entry)
        queue.delete(key)
      }
    }

    const queue = queues[mode]
    const current = queue.get(ticket)
    if (current?.result) return current.result
    if (cancel) {
      if (current) release(queue, current)
      queue.set(ticket, { player, expires: now + 60_000, result: 'cancelled' })
      return 'cancelled'
    }

    const entry = current ?? { player, expires: now + 8000 }
    entry.expires = now + 8000
    queue.set(ticket, entry)

    if (entry.peer !== undefined) {
      // Only the original waiter can confirm. A code collision just defers
      // confirmation to its next poll with a new server-generated code.
      if (!entry.host || rooms.has(code)) return 'connecting'
      const guest = entry.peer
      const peer = queue.get(guest)!
      const expires = now + 900_000
      rooms.set(code, {
        state: {
          host: ticket,
          guest,
          hostKey: entry.player,
          guestKey: peer.player,
          mode,
          quick: true,
          turns: [0, 0],
        },
        version: 1,
        now,
        expires,
      })
      release(queue, entry)
      entry.result = peer.result = code
      entry.expires = peer.expires = expires
      return code
    }

    // Map iteration preserves the original arrival order across heartbeats.
    for (const [key, candidate] of queue) {
      if (candidate.result || candidate.peer !== undefined || candidate.player === entry.player) continue
      candidate.peer = ticket
      candidate.host = true
      entry.peer = key
      return 'connecting'
    }
    return 'waiting'
  }
}
