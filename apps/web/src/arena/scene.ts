import * as T from 'three'
import { makeStage } from './stage'
import { makeFighter, type Pose } from './models'
import { effects } from './effects'
import { skills } from '../moves'
import type { Fight, FighterState } from '../combat'

type Frame = { fight: Fight; now: number; stamp: number }
const sat = (x: number) => Math.max(0, Math.min(x, 1))
function grounding(scene: T.Scene, color: string) {
  const texture = document.createElement('canvas')
  texture.width = texture.height = 96
  const c = texture.getContext('2d')!
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#030315ee')
  g.addColorStop(0.54, '#090222a0')
  g.addColorStop(1, '#13082500')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  const group = new T.Group()
  const shade = new T.Mesh(
    new T.PlaneGeometry(1.85, 1.12),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(texture), transparent: true, depthWrite: false }),
  )
  const ring = new T.Mesh(
    new T.RingGeometry(0.586, 0.61, 52),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.83, depthWrite: false }),
  )
  shade.rotation.x = ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.008
  group.add(shade, ring)
  group.position.y = 0.008
  scene.add(group)
  return group
}

function releaseScene(scene: T.Scene) {
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>(),
    textures = new Set<T.Texture>()
  scene.traverse((o) => {
    if ('geometry' in o && o.geometry instanceof T.BufferGeometry) geometries.add(o.geometry)
    if ('material' in o) for (const m of [o.material].flat()) if (m instanceof T.Material) materials.add(m)
  })
  for (const m of materials) {
    for (const value of Object.values(m)) if (value instanceof T.Texture) textures.add(value)
    m.dispose()
  }
  geometries.forEach((g) => g.dispose())
  textures.forEach((t) => t.dispose())
  scene.clear()
}

function getPose(p: FighterState, now: number, time: number): Pose {
  const active = p.action && now < p.until ? p.action : null
  const slot = active?.startsWith('skill') ? Number(active[5]) : -1
  const action: Pose['action'] =
    active === 'guard'
      ? 'guard'
      : active === 'advance' || active === 'retreat' || active === 'tag'
        ? 'dash'
        : active === 'punch' || active === 'kick'
          ? active
          : slot >= 0
            ? 'special'
            : p.hurtUntil > now
              ? 'hurt'
              : 'idle'
  const progress =
    action === 'hurt'
      ? 1 - (p.hurtUntil - now) / 205
      : sat((now - p.since) / Math.max(1, p.until - p.since))
  return {
    action,
    time,
    slot,
    progress,
    form: p.formUntil > now ? p.form : 0,
    variant: p.punches,
    stretch: 0,
    recoil: sat((p.hurtUntil - now) / 205),
  }
}

export function mountScene(host: HTMLDivElement, read: () => Frame, lost: () => void) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const cam = new T.PerspectiveCamera(34, 1, 0.08, 95)
  const stage = makeStage(scene)
  // Only the articulated bodies project onto this matte receiver. The
  // painted floor and the structures behind it stay in the sunset palette.
  const sun = new T.DirectionalLight(0xffe5b0, 0.01)
  sun.position.set(-2.3, 6, -3.6)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 0.5, far: 15 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(768, 768)
  sun.shadow.bias = -0.0006
  const matte = new T.Mesh(
    new T.CircleGeometry(5.46, 64),
    new T.ShadowMaterial({ color: 0x140823, opacity: 0.42, depthWrite: false }),
  )
  matte.rotation.x = -Math.PI / 2
  matte.position.y = 0.003
  matte.receiveShadow = true
  scene.add(sun, matte)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  host.replaceChildren(renderer.domElement, canvas)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const fx = effects(scene, ctx, cam, reduced)
  const bodies = new Map<string, ReturnType<typeof makeFighter>>()
  const actors = [0, 1].map((s) => {
    const root = new T.Group()
    scene.add(root)
    return {
      root,
      base: grounding(scene, s ? '#ff5e3e' : '#44e9ff'),
      x: s ? 1.4 : -1.4,
      scale: 1,
      active: -1,
    }
  })
  const doubles: T.Group[] = []
  function copy(
    body: ReturnType<typeof makeFighter>,
    index: number,
    x: number,
    y: number,
    z: number,
    scale: number,
    alpha: number,
    tint: string,
  ) {
    const key = body.root.uuid + '-' + index
    let group = doubles.find((d) => d.name === key)
    if (!group) {
      group = body.root.clone()
      group.name = key
      const mats = new Map<T.Material, T.MeshBasicMaterial>()
      group.traverse((n) => {
        if (n instanceof T.Mesh) {
          n.castShadow = false
          let mat = mats.get(n.material)
          if (!mat) {
            mat = n.material.clone() as T.MeshBasicMaterial
            mat.transparent = true
            mat.depthWrite = true
            mat.onBeforeCompile = n.material.onBeforeCompile
            mat.color.set(tint)
            mats.set(n.material, mat)
          }
          n.material = mat
        }
      })
      scene.add(group)
      doubles.push(group)
    }
    const sync = (a: T.Object3D, b: T.Object3D) => {
      b.visible = a.visible
      b.position.copy(a.position)
      b.quaternion.copy(a.quaternion)
      b.scale.copy(a.scale)
      if (b instanceof T.Mesh) b.material.opacity = alpha
      a.children.forEach((child, i) => sync(child, b.children[i]))
    }
    sync(body.root, group)
    group.visible = true
    group.position.set(x, y, z)
    group.scale.set(scale, Math.abs(scale), Math.abs(scale))
  }
  let w = 0,
    h = 0,
    last = 0,
    zoom = 0,
    cx = 0,
    raf = 0,
    stopped = false
  const fist = [new T.Vector3(), new T.Vector3()]
  const tips = [new T.Vector3(), new T.Vector3()]
  function resize() {
    w = Math.max(1, host.clientWidth)
    h = Math.max(1, host.clientHeight)
    const dpr = Math.min(1.8, window.devicePixelRatio, Math.sqrt(1660000 / (w * h)))
    zoom = 0
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()
  function draw(stamp: number) {
    if (stopped) return
    const frame = read(),
      f = frame.fight
    const now = Math.min(f.end, frame.now + Math.min(125, Math.max(0, stamp - frame.stamp)))
    const time = (now - f.start) / 1000
    const dt = last ? Math.min(0.18, (stamp - last) / 1000) : 1
    last = stamp
    const smooth = (val: number, target: number, speed: number) =>
      T.MathUtils.lerp(val, target, 1 - Math.exp(-dt * speed))
    stage(time + 8)
    doubles.forEach((d) => (d.visible = false))
    const positions = f.players.map((p, s) => {
      const actor = actors[s],
        dir = s ? -1 : 1
      const card = p.team[p.active],
        id = card.custom ? 16 : card.id
      const key = s + '-' + id
      let body = bodies.get(key)
      if (!body) {
        body = makeFighter(id)
        body.root.traverse((child) => {
          if (child instanceof T.Mesh) child.castShadow = true
        })
        bodies.set(key, body)
        actor.root.add(body.root)
      }
      if (actor.active !== id) {
        actor.root.children.forEach((c) => (c.visible = c === body.root))
        actor.active = id
      }
      const pose = getPose(p, now, time + 10 + s * 0.43)
      if (s && f.botPlan) {
        const { at, from } = f.botPlan
        pose.anticipation = T.MathUtils.smoothstep(now, from, at)
      }
      const skill = skills(id)[pose.slot]
      const casting = pose.action === 'special'
      const cast = p.action
        ? f.events.find((e) => e.kind === 'cast' && e.seat === s && e.at === p.since)
        : null
      if (cast) {
        pose.strideLength = dir * (cast.x - cast.from)
        pose.reachTo = Math.abs(cast.to - cast.x) / actor.scale
        // Briefly settle into contact, then catch up during the follow-through.
        // This only affects the pose, never the match clock or input window.
        const elapsed = now - cast.landing
        if (!reduced && elapsed > 0 && elapsed < 145 && p.lastHit === cast.landing) {
          const freeze = pose.slot >= 0 ? 56 : 30
          pose.progress -=
            (Math.min(freeze, elapsed) * (1 - T.MathUtils.smoothstep(elapsed, freeze, 145))) /
            (p.until - p.since)
        }
      }
      const stretch = cast ? Math.abs(cast.x - cast.to) - 1 : 0
      pose.stretch = casting && id === 0 ? Math.max(0, Math.min(skill.range - 1, stretch)) : 0
      if (p.frozenUntil > now) {
        pose.time = 0
        pose.action = 'guard'
        pose.progress = 0.55
      }
      const titan = id === 11 && pose.form
      // Treat a lunge as planted steps. Knockback is independent and can
      // occur mid-swing, so it is smoothed separately from the attack path.
      const walking = pose.action === 'dash'
      const t = skill?.effect === 'flash' ? 0.16 : walking ? 1 : 0.392
      const travel = cast ? (cast.from - cast.x) * (1 - T.MathUtils.smoothstep(pose.progress, 0, t)) : 0
      const ideal = p.x + travel
      actor.x =
        cast && Math.abs(actor.x - ideal) < 0.8 && p.hurtUntil <= now ? ideal : smooth(actor.x, ideal, 24)
      actor.scale = smooth(actor.scale, titan ? 1.64 : 1, 8)
      const stun = sat((p.hurtUntil - now) / 205)
      actor.root.rotation.z = dir * stun * 0.16
      actor.root.position.set(actor.x - dir * stun * 0.055, 0, 0)
      actor.root.scale.set(dir * actor.scale, actor.scale, actor.scale)
      actor.base.position.x = actor.x
      actor.base.scale.setScalar(actor.scale)
      body.pose(pose)
      body.fist.getWorldPosition(fist[s])
      if (
        body.armed &&
        (pose.action === 'punch' ||
          (casting && ['slash', 'asura', 'crescent', 'flash', 'twister'].includes(skill.effect)))
      ) {
        body.edge.getWorldPosition(tips[s])
      } else tips[s].copy(fist[s])
      if (casting && ['clones', 'asura'].includes(skill.effect)) {
        const clone = skill.effect === 'clones'
        const t = pose.progress
        for (let i = 0; i < (clone ? 3 : 2); i++) {
          const u = sat((t - 0.11 * i) * 1.95)
          const x = clone
            ? T.MathUtils.lerp(actor.x, f.players[1 - s].x - dir * 0.8, u)
            : actor.x - dir * 0.26
          const fly = clone ? 0.6 * Math.sin(Math.PI * u) : 0.08
          copy(
            body,
            i,
            x,
            fly,
            (i - 1) * (clone ? 0.72 : 0.58) - 0.26,
            dir * (clone ? 0.88 : 1.05),
            Math.sin(t * Math.PI) * (clone ? 0.87 : 0.58),
            clone ? '#fffad7' : '#cb81ff',
          )
        }
      } else if (casting && (((id === 9 || id === 10) && pose.slot === 1) || skill.effect === 'flash')) {
        copy(
          body,
          4,
          actor.x - dir * 0.42,
          0.22,
          -0.55,
          dir * 1.13,
          0.7 * Math.sin(pose.progress * Math.PI),
          id === 9 ? '#be84ff' : '#ffe276',
        )
      }
      return actor.x
    })
    const size = Math.max(actors[0].scale, actors[1].scale)
    const gap = positions[1] - positions[0]
    const pad = 1.63 + (size - 1) * 1.3
    const targetHeight = Math.max(
      (gap + pad) / cam.aspect,
      (h < 501 || cam.aspect < 0.95 ? 4.25 : 3.92) * size,
    )
    const intro = reduced ? 0 : sat(-time)
    const target = targetHeight * (1 + intro * 0.06)
    zoom = zoom ? smooth(zoom, target, target > zoom ? 10 : 3.7) : target
    cx = smooth(cx, (positions[0] + positions[1]) * 0.5, 8)
    const hit = f.events
      .slice()
      .reverse()
      .find((e) => e.kind === 'hit')
    const intensity = hit && !reduced ? sat(1 - (now - hit.at) / 210) * Math.min(1, hit.damage / 22) : 0
    const j = Math.sin(time * 147) * intensity
    const z = (zoom / (2 * Math.tan((17 * Math.PI) / 180))) * (1 - 0.043 * intensity)
    const aim = (h > 500 && w <= 730 ? 0.82 : 1.06) * size
    const swing = reduced ? 0 : 0.38 * Math.sin(time * 0.65) + intro * 0.55
    cam.position.set(cx + swing, aim + z * 0.143 + j * 0.052, z)
    cam.lookAt(cx + j * 0.045, aim + j * 0.022, 0)
    // A one-second introduction for each combatant. Shoot from inside
    // the ring so the expression and costume are visible even on phones.
    if (!reduced && time < -1) {
      const s = time < -2 ? 0 : 1
      const dir = s ? -1 : 1
      const beat = sat(time + (s ? 2 : 3))
      const range = Math.max(1.32, 0.97 / cam.aspect) * (1.04 - beat * 0.1)
      const distance = range / (2 * Math.tan((17 * Math.PI) / 180))
      const x = positions[s] + dir * 0.14
      cam.position.set(x + dir * distance * (0.51 - beat * 0.21), 1.55 + beat * 0.16, distance)
      cam.lookAt(x + dir * 0.02, 1.68, 0)
    }
    cam.updateMatrixWorld()
    fx.update(f, now, w, h, positions, fist, tips)
    renderer.render(scene, cam)
  }
  function fail() {
    stopped = true
    lost()
  }
  function frame(t: number) {
    // Avoid redrawing the entire environment at the display refresh rate
    // on high-refresh screens, or while this tab is hidden.
    if (document.hidden || (last && t - last < (reduced ? 32 : 15))) {
      raf = requestAnimationFrame(frame)
      return
    }
    try {
      draw(t)
    } catch (e) {
      console.error(e)
      fail()
      return
    }
    if (!stopped) raf = requestAnimationFrame(frame)
  }
  renderer.domElement.addEventListener('webglcontextlost', fail)
  frame(performance.now())
  return () => {
    stopped = true
    cancelAnimationFrame(raf)
    observer.disconnect()
    renderer.domElement.removeEventListener('webglcontextlost', fail)
    releaseScene(scene)
    sun.shadow.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    host.replaceChildren()
  }
}
