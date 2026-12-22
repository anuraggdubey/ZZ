type Cue = 'tick' | 'go' | 'skill' | 'swing' | 'hit' | 'block' | 'miss'

function synthesizer(ctx: AudioContext) {
  // A short common noise bed feeds the impact, parry and air layers.
  const hiss = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.45), ctx.sampleRate)
  const data = hiss.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const bus = ctx.createDynamicsCompressor()
  bus.threshold.value = -12
  bus.knee.value = 6
  bus.ratio.value = 7
  bus.attack.value = 0.002
  bus.release.value = 0.09
  bus.connect(ctx.destination)
  const last = new Map<Cue, number>()
  function voice(
    type: 'air' | 'sine' | 'triangle',
    from: number,
    to: number,
    vol: number,
    length: number,
    delay = 0,
    attack = 0.004,
  ) {
    const at = ctx.currentTime + delay
    const level = ctx.createGain()
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(vol, at + attack)
    level.gain.exponentialRampToValueAtTime(0.0001, at + length)
    level.connect(bus)
    function sweep(frequency: AudioParam) {
      frequency.setValueAtTime(from, at)
      frequency.exponentialRampToValueAtTime(to, at + length * 0.78)
    }
    if (type === 'air') {
      const source = ctx.createBufferSource()
      source.buffer = hiss
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.75
      sweep(filter.frequency)
      source.connect(filter).connect(level)
      source.start(at)
      source.stop(at + length)
    } else {
      const osc = ctx.createOscillator()
      osc.type = type
      sweep(osc.frequency)
      osc.connect(level)
      osc.start(at)
      osc.stop(at + length)
    }
  }
  return (kind: Cue) => {
    // A resumed room may report several contacts at once. Avoid stacking
    // identical transients, especially when two attacks trade on the same tick.
    if (ctx.currentTime - (last.get(kind) ?? -1) < 0.045) return
    last.set(kind, ctx.currentTime)
    const pitch = 0.94 + Math.random() * 0.12
    switch (kind) {
      case 'tick':
        voice('sine', 880, 810, 0.105, 0.13)
        voice('triangle', 1790, 1510, 0.035, 0.06)
        break
      case 'go':
        voice('sine', 1175, 1175, 0.14, 0.57)
        voice('sine', 1760, 1760, 0.07, 0.48, 0.035)
        voice('triangle', 233, 64, 0.23, 0.29)
        voice('air', 2900, 310, 0.14, 0.34)
        break
      case 'skill':
        voice('air', 240, 4810, 0.35, 0.4, 0, 0.105)
        voice('triangle', 151 * pitch, 982, 0.09, 0.37, 0, 0.054)
        voice('sine', 334 * pitch, 1830, 0.065, 0.43, 0.032, 0.073)
        voice('sine', 154, 48, 0.24, 0.23, 0.12)
        break
      case 'swing':
        voice('air', 440, 2700 * pitch, 0.31, 0.21, 0, 0.044)
        voice('triangle', 203, 89, 0.088, 0.16, 0, 0.041)
        break
      case 'hit':
        voice('air', 4700 * pitch, 590, 0.44, 0.103)
        voice('air', 970, 211, 0.48, 0.28, 0.009)
        voice('triangle', 214 * pitch, 52, 0.29, 0.205)
        voice('sine', 98 * pitch, 43, 0.19, 0.29, 0.018)
        break
      case 'block':
        voice('air', 3900, 1010, 0.31, 0.118)
        voice('sine', 1065 * pitch, 954 * pitch, 0.105, 0.31)
        voice('sine', 1820 * pitch, 1790 * pitch, 0.05, 0.23)
        voice('triangle', 270, 109, 0.19, 0.132)
        break
      case 'miss':
        voice('air', 1190 * pitch, 182, 0.19, 0.23, 0, 0.028)
    }
  }
}

let context: AudioContext | undefined
let play: ReturnType<typeof synthesizer> | undefined

/** Called only for enabled sound. Audio availability must never affect combat. */
export function arenaSound(kind: Cue): void {
  try {
    if (!context || context.state === 'closed') {
      context = new AudioContext()
      play = synthesizer(context)
    }
    if (context.state === 'running') {
      play?.(kind)
      return
    }
    // Ignore cues that expired while a browser waited for a player gesture.
    const requested = performance.now()
    void context
      .resume()
      .then(() => {
        if (context?.state === 'running' && performance.now() - requested < 150) play?.(kind)
      })
      .catch(() => {})
  } catch {
    // Some embedded browsers disable Web Audio.
  }
}
