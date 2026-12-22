import * as T from 'three'
import type { Fight, FightEvent } from '../combat'
import { skills } from '../moves'

const tau = Math.PI * 2
const sat = (n: number) => Math.max(0, Math.min(1, n))
const wave = (t: number) => Math.sin(Math.PI * sat(t))
const slot = (e: FightEvent) => (e.input.startsWith('skill') ? Number(e.input[5]) : -1)
const tint = ['#4feaff', '#ff7764']
const rand = (n: number) => Math.abs((Math.sin(n * 745.817) * 411.427) % 1)

// Reuse meshes for shock fronts, debris, beams and barriers. The canvas above
// the WebGL surface adds screen-space ink, sparks and text at projected joints.
export function effects(
  scene: T.Scene,
  c: CanvasRenderingContext2D,
  cam: T.PerspectiveCamera,
  reduced: boolean,
) {
  const shapes = {
    ring: new T.TorusGeometry(1, 0.024, 5, 48),
    orb: new T.SphereGeometry(1, 24, 14),
    stone: new T.DodecahedronGeometry(1),
    shard: new T.OctahedronGeometry(1),
    box: new T.BoxGeometry(1, 1, 1),
    disc: new T.RingGeometry(0.87, 1, 48),
    beam: new T.CylinderGeometry(1, 1, 1, 14),
  }
  const pool = new Map<string, T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[]>()
  const count = new Map<string, number>()
  function mesh(
    kind: keyof typeof shapes,
    color: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    opacity = 1,
    add = true,
  ) {
    const n = count.get(kind) ?? 0
    count.set(kind, n + 1)
    let items = pool.get(kind)
    if (!items) {
      items = []
      pool.set(kind, items)
    }
    if (!items[n]) {
      const m = new T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>(
        shapes[kind],
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }),
      )
      scene.add(m)
      items.push(m)
    }
    const obj = items[n]
    obj.visible = true
    obj.material.color.set(color)
    obj.material.opacity = sat(opacity)
    obj.material.blending = add ? T.AdditiveBlending : T.NormalBlending
    obj.position.set(x, y, z)
    obj.scale.set(sx, sy, sz)
    obj.rotation.set(0, 0, 0)
    return obj.rotation
  }
  let w = 0,
    h = 0,
    u = 0
  const vec = new T.Vector3()
  function project(x: number, y: number, z = 0) {
    vec.set(x, y, z).project(cam)
    return [((vec.x + 1) * w) / 2, ((1 - vec.y) * h) / 2] as const
  }
  function glow(x: number, y: number, r: number, color: string, strength: number) {
    const grad = c.createRadialGradient(x, y, 0, x, y, Math.max(0.01, r))
    grad.addColorStop(0, color)
    grad.addColorStop(0.32, color + '91')
    grad.addColorStop(1, color + '00')
    c.save()
    c.globalAlpha *= sat(strength)
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = grad
    c.fillRect(x - r, y - r, r * 2, r * 2)
    c.restore()
  }
  function stroke(x: number, y: number, a: number, b: number, color: string, r: number) {
    c.strokeStyle = color
    c.lineWidth = r
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.stroke()
  }
  function bolt(x: number, y: number, dx: number, dy: number, col: string, seed: number, dark = false) {
    let a = x,
      b = y
    for (let j = 1; j <= 8; j++) {
      const off = j === 8 ? 0 : rand(seed + j) * 0.21 - 0.105
      const xx = x + (dx * j) / 8 + dy * off,
        yy = y + (dy * j) / 8 - dx * off
      stroke(a, b, xx, yy, col, Math.max(2, u * 0.052) * (1 - j * 0.074))
      stroke(a, b, xx, yy, dark ? '#1b091e' : '#fffde8', Math.max(1, u * 0.02) * (1 - j * 0.068))
      a = xx
      b = yy
    }
  }
  function label(x: number, y: number, str: string, color: string, px: number) {
    c.save()
    c.translate(x, y)
    c.transform(1, 0, -0.13, 1, 0, 0)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = px + 'px Anton, Impact, sans-serif'
    c.lineJoin = 'round'
    c.lineWidth = px * 0.19
    c.strokeStyle = '#100b23'
    c.strokeText(str, 0, 2)
    c.fillStyle = color
    c.fillText(str, 0, 0)
    c.restore()
  }
  function burst(x: number, y: number, r: number, color: string, t: number, seed: number) {
    c.save()
    c.globalAlpha *= sat(1 - t)
    glow(x, y, r * 0.92, color, 1.2)
    for (let i = 0; i < (reduced ? 7 : 21); i++) {
      const a = i * 2.399 + seed
      const d = (0.45 + 0.82 * rand(seed * 51 + i)) * r
      const near = d * t,
        far = d * (t + 0.42 * (1 - t))
      const dx = Math.cos(a),
        dy = Math.sin(a)
      c.fillStyle = i % 3 ? color : '#fffdf4'
      const s = Math.max(1, 0.052 * r * (1 - t))
      c.beginPath()
      c.moveTo(x + near * dx - dy * s, y + near * dy + dx * s)
      c.lineTo(x + far * dx, y + far * dy)
      c.lineTo(x + near * dx + dy * s, y + near * dy - dx * s)
      c.fill()
    }
    c.restore()
  }
  function fire(x: number, y: number, dir: number, t: number, color: string) {
    glow(x, y, u * 1.25, color, 0.88)
    for (let i = 0; i < 26; i++) {
      const p = (rand(i) + t * 1.7) % 1
      const a = x - dir * u * p * 0.85,
        b = y + u * (rand(43 + i) * 0.46 - 0.22 - p * p * 0.86)
      const r = u * (1 - p) * (0.09 + 0.22 * rand(i + 6))
      c.beginPath()
      c.moveTo(a + r, b)
      c.quadraticCurveTo(a - r * 1.6, b + r * 1.6, a - r, b - r * 0.3)
      c.quadraticCurveTo(a - r, b - r, a + Math.sin(t * 40 + i) * r * 1.8, b - r * 2.8)
      c.quadraticCurveTo(a + r * 1.5, b - r, a + r, b)
      c.fillStyle = ['#230d39', '#3e104a', color, '#ff7150', '#fff2bb'][i % 5]
      c.fill()
    }
  }
  function cast(e: FightEvent, age: number, fist: T.Vector3) {
    const m = skills(e.card)[slot(e)]
    const kind = m?.effect ?? e.input
    const color = m?.color ?? tint[e.seat]
    const sign = e.seat ? -1 : 1
    const contact = Math.max(135, e.landing - e.at)
    const impact = age - contact
    const progress = sat(age / contact)
    const fade = sat(1 - impact / 470)
    const dist = Math.min(Math.abs(e.to - e.x), m?.range || 6)
    const to = e.x + sign * dist
    const travel = sat((progress - 0.4) / 0.6)
    const pos = T.MathUtils.lerp(e.x + sign * 0.57, to, travel)
    const [px, py] = project(pos, 1.2)
    const [tx, ty] = project(to, 1.2)
    const [ax, ay] = project(e.x, 1.16)
    const [fx, fy] = project(fist.x, fist.y, fist.z)
    const intensity = wave(age / (contact + 470))
    if (m && age < contact) glow(fx, fy, u * (0.24 + progress * 0.36), color, 0.62)
    c.save()
    c.globalAlpha = fade
    if (kind === 'beam') {
      const size = 0.22 + 0.085 * Math.sin(age * 0.055)
      const length = Math.abs(pos - e.x)
      if (travel > 0) {
        for (const [r, a] of [
          [size * 1.5, 0.38],
          [size, 0.8],
          [size * 0.54, 1],
        ]) {
          mesh('beam', a === 1 ? '#ffffff' : color, (pos + e.x) / 2, 1.18, 0.15, r, length, r, a * fade).z =
            Math.PI / 2
        }
        for (let i = 0; i < 5; i++) {
          const k = (age / 470 + i * 0.2) % 1
          mesh('ring', color, e.x + (pos - e.x) * k, 1.18, 0.12, 0.33, 0.45, 0.4, fade).y = 1.37
        }
      }
      glow(px, py, u * 0.88, color, 1)
      mesh('orb', '#eaffff', pos, 1.18, 0.2, 0.29, 0.26, 0.26, fade)
    } else if (['red', 'purple', 'double', 'shock', 'star'].includes(kind)) {
      const r = (kind === 'purple' ? 0.54 : 0.32) * sat(progress * 3)
      mesh('orb', color, pos, 1.24, 0.22, r, r, r, fade, false)
      mesh('orb', '#fcefff', pos, 1.24, 0.25, r * 0.74, r * 0.74, r * 0.92, fade)
      for (let i = 0; i < 3; i++) {
        const rot = mesh('ring', color, pos, 1.24, 0.2, r * 1.5, r * 1.5, r, fade)
        rot.set(age * 0.009 + i, age * 0.006 + i, 0.62 * i)
      }
      glow(px, py, 2.1 * r * u, color, 0.72)
      if (kind === 'purple')
        for (let j = 0; j < 4; j++)
          bolt(
            px,
            py,
            Math.cos(age * 0.01 + j * 1.56) * u * 0.73,
            Math.sin(age * 0.01 + j * 1.56) * u * 0.73,
            color,
            age + j,
          )
    } else if (kind === 'fire') {
      fire(px, py, sign, age / 1000, color)
      if (impact > 0)
        fire(tx + Math.sin(age * 0.03) * u * 0.25, ty - (u * impact) / 900, sign, age / 850, color)
    } else if (['asura', 'crescent'].includes(kind)) {
      const x = kind === 'crescent' ? px : ax + sign * u * 0.3
      for (let i = 0; i < (kind === 'asura' ? 3 : 1); i++) {
        c.save()
        c.translate(x, ay)
        c.scale(sign, 1)
        c.rotate(-0.35 + i * 2.1)
        for (const [line, width] of [
          [color, 0.16],
          ['#ffffff', 0.055],
        ] as const) {
          c.beginPath()
          c.arc(0, 0, u * (0.82 + progress * 0.28), -1.45, 2.95 * progress - 1.44)
          c.strokeStyle = line
          c.lineWidth = u * width
          c.stroke()
        }
        c.restore()
      }
    } else if (kind === 'giant') {
      const r = 0.12 + progress * 0.5
      mesh('orb', '#281227', fist.x, fist.y, 0.29, r, r * 0.82, r, fade, false)
      for (let i = 0; i < 4; i++)
        mesh(
          'orb',
          '#6c112a',
          fist.x + sign * r * 0.55,
          fist.y + (i - 1.5) * r * 0.32,
          0.44,
          r * 0.4,
          r * 0.22,
          r * 0.62,
          fade,
          false,
        )
      mesh('ring', '#ff3847', fist.x, fist.y, 0.33, r * 1.1, r * 1.1, r, fade).y = 0.8
      for (let i = 0; i < 4; i++)
        bolt(
          fx,
          fy,
          Math.cos(i * 1.56 + age * 0.006) * u,
          Math.sin(i * 1.56 + age * 0.006) * u,
          color,
          i + age,
          true,
        )
    } else if (kind === 'barrage' || kind === 'rubber') {
      const flurry = kind === 'barrage'
      for (let i = 0; i < (flurry ? 8 : 3); i++) {
        const off = (i % 2 ? -1 : 1) * u * (flurry ? rand(i + 8) * 0.45 : 0.12)
        const reach = flurry ? 0.45 + 0.55 * Math.sin(age * 0.038 + i) : 1
        const end = flurry ? T.MathUtils.lerp(ax, tx, reach) : fx
        const yy = flurry ? ay + off : fy + off
        stroke(end - sign * u * 0.38, yy + off * 0.32, end, yy, i % 2 ? color : '#fff8d7', u * 0.014)
        if (flurry) glow(end, yy, u * 0.15, color, 0.9)
      }
    } else if (kind === 'wave' || kind === 'twister') {
      for (let i = 0; i < 14; i++) {
        const k = (i / 14 + age / 830) % 1,
          r = 0.24 + 0.6 * k
        const rot = mesh(
          'ring',
          i % 3 ? color : '#ffffff',
          pos + 0.17 * Math.sin(k * 6),
          k * 2.5,
          0,
          r,
          r,
          r,
          fade * (1 - k * 0.5),
        )
        rot.x = 1.3
        rot.y = Math.cos(age * 0.019 + i) * 0.28
        rot.z = i
        if (kind === 'wave')
          mesh(
            'orb',
            color,
            pos - 0.62 * sign * (1 - k),
            k * 1.75,
            Math.sin(i) * 0.5,
            0.25,
            0.44,
            0.5,
            fade * 0.32,
          )
      }
    } else if (kind === 'coffin') {
      mesh('box', '#120b2b', to, 1.26, 0, 1.22, 2.6 * intensity, 1.3, fade * 0.8, false)
      for (let i = 0; i < 6; i++)
        mesh(
          'shard',
          color,
          to + Math.cos(i * 1.047) * 0.69,
          1,
          Math.sin(i * 1.047) * 0.69,
          0.04,
          2 * intensity,
          0.04,
          fade,
        )
    } else if (kind === 'knives' || kind === 'light') {
      for (let i = -2; i <= 2; i++) {
        if (kind === 'light') {
          const dx = to + i * 0.26
          mesh('beam', color, dx, 2.9, 0, 0.037, 5.8 * progress, 0.037, fade).z = i * 0.09
          glow(...project(dx, 0.1), u * 0.58, color, 1)
        } else {
          const blade = mesh(
            'shard',
            '#fffeda',
            pos - i * sign * 0.08,
            1.1 + i * 0.29,
            0.3,
            0.35,
            0.06,
            0.09,
            fade,
            false,
          )
          blade.z = i * 0.09
        }
      }
    } else if (kind === 'time') {
      const r = 0.45 + progress * 1.33
      mesh('ring', color, e.x, 1, 0, r, r, r, fade)
      mesh('orb', color, e.x, 1, 0, r, r, r, fade * 0.12)
      for (let i = 0; i < 12; i++) {
        const a = (i * tau) / 12
        stroke(
          ax + u * r * 0.84 * Math.cos(a),
          ay + u * r * 0.84 * Math.sin(a),
          ax + u * r * Math.cos(a),
          ay + u * r * Math.sin(a),
          color,
          3,
        )
      }
    } else if (['quake', 'smash', 'titan', 'armor'].includes(kind)) {
      const x = kind === 'titan' || kind === 'armor' ? e.x : to
      if (kind === 'titan') bolt(ax, 0, 0, ay, '#ffce37', Math.floor(age * 0.02))
      for (let i = 0; i < 9; i++) {
        const k = rand(i + 21),
          height = wave(age / (contact + 440))
        const rot = mesh(
          'stone',
          '#533953',
          x + (k - 0.5) * 2.72,
          0.03 + height * (0.4 + rand(i + 2) * 0.65),
          Math.sin(i * 3),
          0.15,
          0.28,
          0.15,
          fade,
          false,
        )
        rot.set(i + age * 0.008, i, 3 * i + age * 0.01)
      }
      mesh('ring', color, x, 0.095, 0, progress * 1.7, progress * 1.7, 0.84, fade).x = Math.PI / 2
    } else if (kind === 'black') {
      for (let i = 0; i < 6; i++)
        bolt(fx, fy, u * Math.cos(i * 1.047), u * Math.sin(i * 1.047), '#ff142c', age + i, true)
    } else if (['flash', 'advance', 'retreat', 'tag'].includes(kind)) {
      for (let i = 0; i < 9; i++) {
        const y = ay + u * (rand(i + 7) - 0.5) * 1.5
        stroke(
          ax - sign * (kind === 'retreat' ? -1 : 1) * u * (0.15 + rand(i + 5)),
          y,
          ax,
          y,
          color,
          1 + (i % 2),
        )
      }
    } else if (!['guard', 'punch', 'kick', 'slash'].includes(kind)) {
      const r = 0.2 + progress * 1.18
      mesh('disc', color, e.x, 0.075, 0, r, r, 1, fade * 0.62).x = Math.PI / 2
      glow(ax, ay, u, color, 0.36)
    }
    c.restore()
  }
  // A ribbon samples the actual blade, knuckle or ankle in world space.
  // Reproject old samples through the current camera to keep the trail
  // attached during dolly moves and shake, even on a low refresh screen.
  type Trail = { a: T.Vector3; b: T.Vector3; now: number; action: number }
  const trails: Trail[][] = [[], []]
  function trail(s: number, now: number, p: Fight['players'][number], fist: T.Vector3, tip: T.Vector3) {
    if (reduced) return
    const points = trails[s],
      blade = tip.distanceToSquared(fist) > 0.01
    const basic = p.action === 'punch' || p.action === 'kick'
    const skill = p.action?.startsWith('skill')
      ? skills(p.team[p.active].custom ? 16 : p.team[p.active].id)[Number(p.action[5])]
      : null
    const show = basic || (skill?.power && !skill.ranged && !skill.form)
    const progress = (now - p.since) / Math.max(p.until - p.since, 1)
    const lifetime = blade ? 155 : 110
    while (points.length && (now - points[0].now > lifetime || points[0].action !== p.since)) points.shift()
    if (show && progress > 0.1 && progress < (skill?.strikes ? 0.92 : 0.57)) {
      const b = tip.clone()
      const a = blade ? fist.clone().lerp(tip, 0.28) : tip.clone().add(new T.Vector3(0, 0.125, 0))
      if (!blade) b.y -= 0.065
      points.push({ a, b, now, action: p.since })
    }
    const color = skill?.color ?? tint[s]
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      const k = sat(1 - (now - a.now) / lifetime)
      const start = project(a.b.x, a.b.y, a.b.z),
        end = project(b.b.x, b.b.y, b.b.z)
      const top = project(a.a.x, a.a.y, a.a.z),
        bottom = project(b.a.x, b.a.y, b.a.z)
      c.globalAlpha = k * k * 0.46
      c.fillStyle = color
      c.beginPath()
      c.moveTo(...top)
      c.lineTo(...start)
      c.lineTo(...end)
      c.lineTo(...bottom)
      c.closePath()
      c.fill()
      c.globalAlpha = k * 0.8
      stroke(start[0], start[1], end[0], end[1], '#fffef5', 1.7 * k)
    }
    c.restore()
  }
  function update(
    f: Fight,
    now: number,
    width: number,
    height: number,
    xs: number[],
    fists: T.Vector3[],
    tips: T.Vector3[],
  ) {
    w = width
    h = height
    u = Math.abs(project(0, 0)[1] - project(0, 1)[1])
    c.clearRect(0, 0, w, h)
    pool.forEach((list) => list.forEach((m) => (m.visible = false)))
    count.clear()
    for (const [s, p] of f.players.entries()) {
      const x = xs[s],
        at = project(x, 1)
      trail(s, now, p, fists[s], tips[s])
      const card = p.team[p.active]
      const form = skills(card.custom ? 16 : card.id).find((m) => m.form === p.form)
      const frozen = p.frozenUntil > now
      const blocking = p.guardUntil > now
      if (frozen || blocking || (form && p.formUntil > now)) {
        const color = frozen ? '#a9daff' : blocking ? '#a3fbff' : form!.color
        if (
          blocking ||
          frozen ||
          ['infinity', 'counter', 'absorb', 'instinct'].includes(form?.effect ?? '')
        ) {
          mesh('orb', color, x, 1, 0, 0.91, 1.17, 0.87, 0.105)
          for (let i = 0; i < 3; i++) {
            const rot = mesh('ring', color, x, 1, 0, 0.94, 1.18, 1, 0.72)
            rot.y = i * 1.05 + now * 0.003
            rot.x = i * 0.2
          }
        } else {
          const scale = card.id === 11 ? 1.55 : 1
          for (let i = 0; i < 13; i++) {
            const k = (now / 980 + i * 0.618) % 1
            const a = i * 2.4 + now * 0.0015
            mesh(
              'shard',
              color,
              x + scale * Math.cos(a) * 0.53,
              k * 1.82 * scale,
              Math.sin(a) * 0.42,
              0.046,
              0.18,
              0.057,
              wave(k) * 0.75,
            )
          }
          mesh('ring', color, x, 0.07, 0, 0.76, 0.76, 0.76, 0.95).x = Math.PI / 2
        }
        glow(...at, u * 1.16, color, 0.19)
      }
    }
    const labels = new Map<number, number>()
    for (const e of f.events.slice().reverse()) {
      if (e.kind !== 'cast' && now - e.at < 660 && !labels.has(e.target)) labels.set(e.target, e.id)
    }
    for (const e of f.events) {
      const age = now - e.at
      if (age < 0 || age > 1800) continue
      if (e.kind === 'cast') {
        if (now < e.landing + (slot(e) >= 0 ? 470 : 175)) cast(e, age, fists[e.seat])
        continue
      }
      const [x, y] = project(e.to, 1.36)
      const col = e.kind === 'block' ? '#8fefff' : (skills(e.card)[slot(e)]?.color ?? '#ffda55')
      if (age < 325 && e.kind !== 'miss') {
        burst(x, y, u * (e.damage >= 25 ? 0.96 : 0.55), col, age / 325, e.id)
        const r = 0.22 + age * 0.002
        mesh('ring', col, e.to, 1.24, 0.24, r, r, r, 1 - age / 325).y = 0.7
        if (!reduced && e.damage >= 35 && age < 120) {
          c.save()
          c.globalAlpha = (1 - age / 120) * 0.46
          for (let j = 0; j < 55; j++) {
            const a = (tau * j) / 55
            stroke(
              x + w * Math.cos(a),
              y + h * Math.sin(a),
              x + u * (0.9 + rand(j) * 1.8) * Math.cos(a),
              y + u * (0.9 + rand(j) * 1.8) * Math.sin(a),
              col,
              2,
            )
          }
          c.restore()
        }
      }
      if (labels.get(e.target) === e.id) {
        const size = Math.min(36, Math.max(17, u * (e.damage > 25 ? 0.245 : 0.18)))
        const text = e.kind === 'miss' ? 'Miss' : e.kind === 'block' ? 'Block' : String(e.damage)
        c.save()
        c.globalAlpha = sat((660 - age) / 270)
        label(
          Math.max(36, Math.min(w - 36, x + (e.target ? 1 : -1) * u * 0.47)),
          Math.max(h < 501 ? 80 : 148, y - u * (0.22 + 0.55 * Math.sqrt(age / 660))),
          text,
          e.kind === 'miss' ? '#ddd' : e.damage > 25 ? '#ffe959' : '#fff',
          size,
        )
        c.restore()
      }
    }
  }
  return { update }
}
