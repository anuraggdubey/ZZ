import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Mode } from './game'

export const title = (mode: Mode) => (mode === 'squad' ? 'Squad War' : 'Duel')
export function Modal({
  children,
  close,
  label,
}: {
  children: ReactNode
  close: () => void
  label: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={label}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal-in">
        <button className="icon close" onClick={close} aria-label="Close">
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export type Summary = {
  rivalName?: string
  matchId?: string
  live?: boolean
  quick?: boolean
  mode: Mode
  when: number
  score: string
  outcome: string
}
export const storeKey = 'zz:history:v1'
export function historyRows(): Summary[] {
  try {
    const items = JSON.parse(localStorage.getItem(storeKey) ?? '[]')
    return items
      .filter(
        (row: Summary) =>
          row.when > Date.now() - 30 * 86400000 &&
          typeof row.score === 'string' &&
          typeof row.outcome === 'string',
      )
      .slice(0, 20)
  } catch {
    return []
  }
}
let audio: AudioContext | undefined
export function sound(pitch = 480) {
  try {
    audio ??= new AudioContext()
    const o = audio.createOscillator(),
      gain = audio.createGain()
    o.type = 'triangle'
    o.frequency.value = pitch
    const time = audio.currentTime
    o.frequency.exponentialRampToValueAtTime(pitch * 1.6, time + 0.12)
    gain.gain.setValueAtTime(0.1, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22)
    o.connect(gain).connect(audio.destination)
    o.start()
    o.stop(time + 0.23)
  } catch {
    /* Audio is optional. */
  }
}
