import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { ImagePlus, RotateCcw } from 'lucide-react'

export type Portrait = { name: string; src: string }
export const original = [
  'Dragon',
  'Phoenix',
  'Oni',
  'Viper',
  'Wolf',
  'Tiger',
  'Shogun',
  'Raven',
  'Scorpion',
  'Lion',
  'Bat',
  'Bull',
  'Sun',
  'Moon',
  'Kraken',
  'Cobra',
].map((name, i) => ({ name, src: '/art/' + i + '.webp' }))
export const Deck = createContext(original)

export function Face({ id, tag }: { id: number; tag?: string }) {
  const item = useContext(Deck)[id]
  return (
    <span className="face">
      <img src={item.src} alt="" />
      {tag && <small>{tag}</small>}
      <strong>{item.name}</strong>
    </span>
  )
}

export function Library({
  change,
  inspect,
}: {
  change: (deck: Portrait[]) => void
  inspect: (i: number) => void
}) {
  const deck = useContext(Deck)
  const input = useRef<HTMLInputElement>(null)
  const [status, message] = useState('')
  const [pending, busy] = useState(false)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  async function load(files: File[]) {
    if (!files.length) return
    if (
      files.length > 20 ||
      files.some(
        (f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 6 * 1024 * 1024,
      )
    ) {
      message('Choose up to 20 JPG, PNG or WebP files, each under 6 MB.')
      return
    }
    busy(true)
    const cards = files.map((f) => ({
      src: URL.createObjectURL(f),
      name:
        f.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]/g, ' ')
          .trim()
          .slice(0, 24) || 'Guest',
    }))
    try {
      for (const c of cards) {
        const image = new Image()
        image.src = c.src
        await image.decode()
      }
      if (!live.current) {
        cards.forEach((c) => URL.revokeObjectURL(c.src))
        return
      }
      const labels = new Set<string>()
      const unique = [...cards, ...original.slice(cards.length)].map((item, index) => {
        let name = item.name
        while (labels.has(name.toLowerCase())) name += ' ' + (index + 1)
        labels.add(name.toLowerCase())
        return { ...item, name }
      })
      change(unique)
      message(cards.length + ' custom portraits loaded for this visit.')
    } catch {
      cards.forEach((c) => URL.revokeObjectURL(c.src))
      message('One of those images could not be read. Choose another file.')
    } finally {
      busy(false)
    }
  }
  return (
    <section>
      <div className="section-title">
        <h1>My deck</h1>
        <span>{deck.length} cards</span>
      </div>
      <p>
        Preview the cards or add your own portraits. File names become card names. Imports stay in this tab
        until refresh.
      </p>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          load(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <div className="row">
        <button className="secondary" disabled={pending} onClick={() => input.current?.click()}>
          <ImagePlus />
          {pending ? 'Loading…' : 'Import portraits'}
        </button>
        {deck !== original && (
          <button
            className="bare"
            disabled={pending}
            onClick={() => {
              change(original)
              message('Default deck restored.')
            }}
          >
            <RotateCcw /> Reset
          </button>
        )}
      </div>
      <p role="status">{status}</p>
      <div className="collection">
        {deck.map((card, i) => (
          <button className="tile" key={card.src} onClick={() => inspect(i)}>
            <Face id={i} />
          </button>
        ))}
      </div>
    </section>
  )
}
