import * as THREE from 'three'
import { celInk, vec, type Ink } from './ink'
import { cloak, costume, gesture, limb, tails, trunk, weapon } from './outfits'
import { portrait, emote } from './portraits'

export type Pose = {
  time: number
  action: 'idle' | 'punch' | 'kick' | 'guard' | 'dash' | 'special' | 'hurt' | 'run' | 'win' | 'lose'
  progress: number
  slot: number
  form: number
  variant: number
  stretch: number
  anticipation?: number
  recoil?: number
  strideLength?: number
  reachTo?: number
}

// Rest poses in fighter order. Near/far wrist x and y, stance width and forward lean.
// Relaxed Aizen and Gojo silhouettes contrast with Yuji's high boxing guard.
const stances = [
  [0.116, 1.288, 0.543, 1.385, 0.405, 0.101],
  [0.128, 1.313, 0.573, 1.404, 0.402, 0.164],
  [0.107, 1.039, 0.553, 1.175, 0.457, 0.109],
  [0.109, 1.205, 0.651, 1.462, 0.445, 0.151],
  [-0.031, 1.006, 0.512, 1.231, 0.31, 0.049],
  [0.051, 1.223, 0.558, 1.361, 0.397, 0.091],
  [0.198, 1.017, 0.458, 1.323, 0.417, 0.159],
  [0.101, 1.025, 0.631, 1.398, 0.42, 0.045],
  [0.145, 1.028, 0.372, 1.091, 0.322, 0.026],
  [0.049, 1.124, 0.604, 1.502, 0.339, 0.005],
  [0.076, 1.311, 0.653, 1.381, 0.364, 0.05],
  [0.056, 1.423, 0.502, 1.477, 0.403, 0.167],
  [0.113, 1.353, 0.621, 1.274, 0.321, 0.035],
  [0.133, 1.073, 0.473, 1.305, 0.45, 0.142],
  [0.064, 1.239, 0.65, 1.52, 0.426, 0.096],
  [0.194, 1.503, 0.512, 1.524, 0.398, 0.193],
  [0.135, 1.26, 0.572, 1.396, 0.377, 0.1],
]
// Use a camera-facing third axis. A shortest-arc rotation from +Y is
// undefined as a shin approaches vertical down and makes a sleeve flip.
const facing = vec(0, 0, 1),
  basis = new THREE.Matrix4(),
  localX = vec(1),
  localZ = vec(0)
const ease = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}
const group = (parent: THREE.Object3D) => {
  const joint = new THREE.Group()
  parent.add(joint)
  return joint
}

// Two bone inverse kinematics. Aim at the wrist/ankle and bend the hinge
// toward the pole vector. A small amount of stretch keeps the feet planted.
function reach(
  a: THREE.Group,
  b: THREE.Group,
  base: THREE.Vector3,
  target: THREE.Vector3,
  pole: THREE.Vector3,
  length: number,
  stretch = 0,
) {
  const axis = target.clone().sub(base)
  const distance = axis.length()
  axis.normalize()
  const reach = Math.max(0.001, Math.min(distance, 1.997 * length + stretch))
  const half = reach * 0.5
  const height = Math.sqrt(Math.max(0.00001, length * length - half * half))
  pole.addScaledVector(axis, -axis.dot(pole)).normalize()
  const hinge = base.clone().addScaledVector(axis, half).addScaledVector(pole, height)
  target.copy(base).addScaledVector(axis, reach)
  function segment(mesh: THREE.Group, from: THREE.Vector3, to: THREE.Vector3) {
    mesh.position.copy(from)
    const bone = to.clone().sub(from)
    mesh.scale.y = bone.length() / length
    bone.normalize()
    localX.crossVectors(bone, facing).normalize()
    localZ.crossVectors(localX, bone)
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(localX, bone, localZ))
  }
  segment(a, base, hinge)
  segment(b, hinge, target)
}

/** The whole rig is in local space. +X is the opponent and +Z is the audience.
 * Root position, direction, scale and world-space combat effects belong to the arena. */
export function makeFighter(index: number) {
  const id = Number.isInteger(index) && index >= 0 && index < 16 ? index : 16
  const [nearX, nearY, farX, farY, width, stanceLean] = stances[id]
  const root = new THREE.Group()
  root.name = 'Fighter ' + id
  const body = group(root),
    head = group(root),
    fist = group(root)
  body.name = 'Spine'
  head.name = 'Head'
  fist.name = 'Contact'
  const material = celInk()
  const forms = id === 11 || id === 1 ? 3 : [3, 4, 8, 13].includes(id) ? 2 : 1
  // Aizen and Meliodas change costume only with their second transformation.
  const costumeIds = [8, 13].includes(id) ? [0, 2] : Array.from({ length: forms }, (_, n) => n)
  const switches: THREE.Object3D[][] = costumeIds.map(() => [])
  function equip(parent: THREE.Group, paint: (form: number) => Ink, alternates: boolean) {
    if (!alternates || forms === 1) paint(0).bake(parent, material)
    else costumeIds.forEach((form, i) => switches[i].push(paint(form).bake(parent, material)))
  }
  const suitChange = [1, 8, 11].includes(id)
  const armChange = [1, 11].includes(id)
  equip(body, (f) => trunk(id, f), suitChange)
  equip(head, (f) => portrait(id, f), forms > 1)
  const mantle = group(body)
  mantle.position.set(0, 0.565, -0.11)
  const caped = [1, 5, 6, 7, 9, 11, 13].includes(id)
  if (caped) equip(mantle, (f) => cloak(id, f), id === 1)
  const armed = [2, 6, 7, 8, 13].includes(id)
  const mouthBlade = id === 2 ? weapon(id).bake(head, material) : null
  if (mouthBlade) {
    mouthBlade.rotation.z = -1.66
    mouthBlade.position.set(0.02, -0.124, 0.185)
    mouthBlade.scale.setScalar(0.75)
  }
  const chakra = id === 1 ? [0, 1, 2].map((fan) => tails(fan).bake(root, material)) : []
  const edge = group(root)
  const sides = ([-1, 1] as const).map((s) => {
    const part = (name: Parameters<typeof limb>[2]) => {
      const joint = group(root)
      joint.name = (s < 0 ? 'Near ' : 'Far ') + name
      equip(joint, (f) => limb(id, f, name, s), armChange)
      return joint
    }
    const sword = armed && (s === -1 || id === 2) ? weapon(id).bake(root, material) : null
    return {
      s,
      upper: part('bicep'),
      lower: part('forearm'),
      hand: part('hand'),
      open: [1, 3, 4, 8, 9, 12].includes(id) ? gesture(id, s).bake(root, material) : null,
      thigh: part('thigh'),
      shin: part('shin'),
      foot: part('boot'),
      sword,
    }
  })

  function pose({
    time,
    progress,
    action,
    slot,
    form,
    variant,
    stretch,
    anticipation = 0,
    recoil = 0,
    strideLength = 0,
    reachTo = 1.1,
  }: Pose) {
    const p = Math.max(0, Math.min(progress, 1))
    const phase = costumeIds.indexOf(form)
    switches.forEach((set, i) => set.forEach((m) => (m.visible = i === Math.max(phase, 0))))
    const { burly, titan } = costume(id, form)
    const breathe = Math.sin(time * 3.4 + id)
    const shuffle = Math.sin(4.6 * time + id * 2.7)
    const gait = Math.sin(p * Math.PI * 2)
    const special = action === 'special'
    const kick = action === 'kick' || (special && id === 15 && slot === 1)
    const punch = action === 'punch'
    const moving = action === 'run' || action === 'dash'
    const dash = action === 'dash'
    const guard = action === 'guard'
    const hit = action === 'hurt' ? Math.sin(Math.PI * Math.sqrt(p)) : recoil * 0.34
    const victory = action === 'win'
    const loss = action === 'lose'
    const powered =
      special &&
      (id === 1 ||
        (id === 3 && slot === 2) ||
        (id === 4 && slot === 0) ||
        (id === 6 && slot === 2) ||
        (id === 8 && slot !== 1) ||
        (id === 11 && slot !== 2) ||
        (id === 12 && slot === 1) ||
        (id === 13 && slot !== 1) ||
        ([9, 10].includes(id) && slot === 2))
    const strike = punch || special || kick
    const stepBeat = ease(p / 0.21) * (1 - ease((p - 0.68) / 0.32))
    const guardWeight = guard ? ease(p / 0.13) * (1 - ease((p - 0.84) / 0.16)) : 0
    const travel = moving ? stepBeat : 0
    // The hips start first, followed by the shoulder and finally the
    // striking limb. Each weight returns to zero at the shared guard pose.
    const wind = strike ? ease(p / 0.17) * (1 - ease((p - 0.17) / 0.225)) : 0
    const hips = strike ? ease((p - 0.105) / 0.26) * (1 - ease((p - 0.49) / 0.47)) : 0
    const follow = strike ? ease((p - 0.34) / 0.23) * (1 - ease((p - 0.57) / 0.38)) : 0
    const drive = strike ? ease((p - 0.198) / 0.222) * (1 - ease((p - 0.475) / 0.425)) : 0
    const spring = strike ? Math.sin(Math.PI * ease((p - 0.635) / 0.365)) : 0
    const blast = special && id === 3 && slot === 1
    const attack = powered ? 0 : drive
    const heavy = special && slot === 2
    const lift = special && id === 5 && slot === 1
    const slam = special && id === 11 && slot === 2
    const blades = special && id === 2
    // The whole rig pivots on the planted foot through Dragon Twister.
    root.rotation.y = blades && slot === 1 ? Math.PI * 2 * ease((p - 0.09) / 0.68) : 0
    const rise = special && (id === 0 || id === 5 || id === 11 || id === 14) && heavy
    const flurry =
      special && (((id === 0 || id === 9 || id === 10) && slot === 1) || (id === 5 && slot === 0))
    const cut =
      armed &&
      special &&
      (id === 2 || (id === 6 && slot !== 2) || (id === 7 && slot === 0) || (id === 13 && slot === 1))
    const hook = punch && variant % 3 === 0
    const lead = variant % 2 !== 0 || special ? -1 : 1
    const turn = lead < 0 ? (hook ? 1.46 : 1.28) : -0.86
    const coil = anticipation * 0.65 + wind
    const offset = punch || kick ? Math.max(0, Math.min(0.27, reachTo - 1.06)) : 0
    const twist =
      0.687 +
      (kick ? -0.88 : powered ? 0.16 : turn) *
        (hips * 0.75 + drive * 0.25 - coil * 0.48 + follow * 0.17 - spring * 0.06) +
      travel * gait * 0.38 +
      shuffle * 0.045 +
      hit * 0.32 +
      guardWeight * 0.33
    const lean =
      stanceLean +
      travel * (dash ? 0.4 : 0.23) +
      guardWeight * 0.1 +
      (kick ? -0.51 : powered ? -0.13 : 0.235) * hips +
      follow * 0.06 -
      coil * (lift ? -0.83 : 0.13) -
      hit * 0.41 +
      (loss ? 0.73 : 0) -
      (victory ? 0.21 : 0)
    body.rotation.set(0, twist, -lean, 'ZYX')
    body.position.set(
      0.016 +
        hips * (kick ? 0.255 : powered ? 0.025 : 0.17) +
        attack * offset -
        spring * 0.026 -
        coil * 0.098 +
        shuffle * 0.021 +
        travel * 0.14 -
        hit * 0.133 +
        (loss ? 0.093 : 0),
      0.899 +
        0.016 * breathe +
        travel * (0.08 * Math.abs(gait) - 0.122) -
        guardWeight * 0.08 -
        coil * (lift ? 0.295 : 0.093) +
        attack * (kick ? 0.075 : slam ? -0.217 : -0.015) -
        follow * 0.025 -
        hit * 0.093 -
        (loss ? 0.345 : 0),
      0,
    )
    body.scale.set(burly, 1 + 0.01 * breathe, Math.sqrt(burly))
    function onSpine(x: number, y: number, z: number) {
      return vec(x, y, z).multiply(body.scale).applyQuaternion(body.quaternion).add(body.position)
    }
    head.position.copy(onSpine(0, 0.819, 0.031))
    emote(
      head,
      time,
      action === 'hurt' || guard ? 'strain' : strike && p > 0.17 && p < 0.64 ? 'shout' : 'idle',
    )
    head.rotation.set(
      0.025 + coil * 0.074 - hit * 0.23 + guardWeight * 0.13 + (loss ? 0.392 : 0) - (victory ? 0.28 : 0),
      0.716 + 0.145 * attack + 0.032 * Math.sin(time * 2) - 0.38 * hit,
      0.021 - lean * 0.31 + (loss ? -0.27 : 0),
      'ZYX',
    )
    head.scale.setScalar(id === 12 || id === 13 ? 1.01 : id === 14 ? 0.9 : 0.943)
    mantle.visible = caped && !titan && (id !== 1 || form === 1) && (id !== 13 || form === 2)
    mantle.rotation.set(
      0.076 + 0.051 * Math.sin(5 * time) + travel * 0.46 + follow * 0.36 + hit * 0.191,
      0.15 + 0.12 * Math.sin(time * 2.7) + 0.27 * wind,
      0.103 * Math.sin(time * 3.6),
    )
    chakra.forEach((fan, i) => {
      fan.visible = form === 2
      if (!fan.visible) return
      fan.position.copy(body.position)
      fan.position.x -= 0.09
      fan.rotation.set(
        0,
        0.095 * Math.sin(time * 4 + i),
        0.073 * Math.sin(time * 4 + i * 0.7) - attack * 0.087,
      )
    })
    for (const { s, upper, lower, hand, thigh, shin, foot, sword, open } of sides) {
      const near = s === -1
      const shoulder = onSpine(0.262 * s, 0.505, 0)
      const active = lead === s
      const wrist = near
        ? vec(nearX, nearY + 0.028 * breathe, 0.338)
        : vec(farX, farY - 0.019 * breathe, -0.127)
      const pole = vec(-0.276, -1, -s * 0.34)
      wrist.x += shuffle * 0.033 + Math.sin(time * 2.1 + s) * 0.022
      wrist.y += 0.025 * Math.sin(3 * time + s * 1.35)
      wrist.lerp(vec(near ? -0.02 : 0.41, near ? 1.11 : 1.56, -s * 0.277), anticipation)
      if (titan) wrist.y -= 0.142
      if (moving) {
        const swing = -gait * s
        wrist.lerp(vec((dash ? -0.25 : 0.23) + 0.44 * swing, 1.12 + 0.31 * swing, -s * 0.292), travel)
      } else if (guard) {
        wrist.lerp(vec(near ? 0.316 : 0.48, near ? 1.554 : 1.641, -0.137 * s), guardWeight)
        pole.lerp(vec(0.444, -1, -s * 0.18), guardWeight)
      } else if (kick) {
        wrist.lerp(vec(near ? 0.38 : 0.55, 1.57, -s * 0.25), wind)
        wrist.lerp(vec(-s * 0.445 - 0.018, 1.317 + s * 0.18, -s * 0.32), hips)
      } else if (powered) {
        wrist.lerp(vec(0.29, 1.455, -s * 0.083), wind)
        wrist.lerp(
          id === 1 ? vec(0.46, 1.449, -s * 0.092) : vec(0.242, 1.412 + s * 0.22, -s * 0.704),
          drive,
        )
      } else if (punch || special) {
        const fire = flurry
          ? ease((p - 0.2) / 0.2) *
            (1 - ease((p - 0.91) / 0.09)) *
            (0.55 + 0.45 * Math.cos((p - 0.42) * Math.PI * 5.88 + (near ? 0 : Math.PI)))
          : active || blast || blades || slam
            ? attack
            : 0
        if (active || blast || flurry || blades || slam) {
          wrist.lerp(
            lift
              ? vec(0.472, 0.087, 0.216)
              : vec(
                  cut ? -0.216 : punch ? -0.05 : -0.348,
                  cut ? 1.855 : rise ? 1.98 : hook ? 1.025 : 1.285,
                  blast ? 0.213 : -s * 0.33,
                ),
            wind,
          )
          wrist.lerp(
            lift
              ? vec(0.578, 2.111, 0.122)
              : vec(
                  punch
                    ? THREE.MathUtils.clamp(reachTo - 0.154, 0.63, hook ? 1.04 : 1.21)
                    : 1.26 + (id === 0 ? stretch : 0),
                  slam
                    ? 0.726
                    : cut
                      ? 1.39 - 0.34 * follow
                      : blast
                        ? 1.464
                        : heavy
                          ? 1.58
                          : hook
                            ? 1.59
                            : 1.446,
                  -s * (0.066 - 0.165 * follow),
                ),
            fire,
          )
          // Sweep around the rib cage instead of interpolating through it.
          const arc = Math.sin(Math.PI * ease((p - 0.155) / 0.309))
          wrist.z -= s * arc * (hook ? 0.43 : cut ? 0.345 : 0.124)
          wrist.y += arc * (cut ? 0.24 : hook ? -0.14 : 0.03) - follow * 0.062
          wrist.x -= spring * 0.065
          pole.lerp(vec(-0.2, hook ? -0.17 : -0.47, -s * 0.87), Math.min(1, wind + fire))
        } else {
          wrist.lerp(vec(0.521, 1.5, -s * 0.176), wind)
          wrist.lerp(vec(0.29, 1.46, -s * 0.251), attack)
        }
      } else if (victory) wrist.set(near ? -0.159 : 0.488, near ? 2.209 : 0.935, -s * 0.322)
      else if (loss) wrist.set(near ? 0.267 : 0.803, 0.1, -s * 0.295)
      else if (hit) wrist.lerp(vec(-0.196, 1.279, -s * 0.697), hit)
      const armLength = id === 0 && active ? Math.max(0, stretch) * attack : 0
      reach(upper, lower, shoulder, wrist, pole, 0.337, armLength)
      for (const bone of [upper, lower]) bone.scale.x = bone.scale.z = burly
      hand.position.copy(wrist)
      const boxing = !sword && !kick
      const angle = Math.atan2(wrist.y - lower.position.y, Math.max(0.02, wrist.x - lower.position.x))
      const cocked = boxing ? THREE.MathUtils.clamp(0.82 * angle + 0.07, -1.12, 1.24) : 0.19
      hand.rotation.set(
        -s * (boxing ? 0.76 : 0.22) + attack * s * 0.46,
        near ? -0.201 : 0.165,
        cocked + guardWeight * 0.14 - attack * (active ? 0.075 : 0.06),
      )
      hand.scale.setScalar(burly + (id === 0 && active && special ? attack * (heavy ? 2.25 : 0.48) : 0))
      if (open) {
        open.visible =
          special &&
          ((id === 1 && slot === 2) ||
            blast ||
            (near && (id === 4 || (id === 9 && slot === 0) || id === 12 || (id === 8 && slot === 1))))
        hand.visible = !open.visible
        if (open.visible) {
          open.position.copy(wrist)
          open.rotation.set(
            id === 1 ? -s * 0.56 : 0,
            near ? 0.16 : -0.18,
            id === 9 || (id === 4 && slot !== 0) ? -1.41 : id === 1 ? s * 0.39 : 0,
          )
        }
      }
      if (active && !kick) fist.position.copy(wrist)
      if (sword) {
        sword.position.copy(wrist)
        const rest = id === 7 ? 0.39 : near ? 1.961 : -0.417
        sword.scale.setScalar(id === 7 ? 0.828 : 1)
        sword.visible = !(open && open.visible)
        if (id === 6 && form) sword.scale.set(0.48, 0.96, 0.75)
        sword.rotation.set(
          near ? 0.147 : -0.207,
          0,
          rest +
            guardWeight * (-0.716 - rest) +
            (cut ? (near ? -1.927 : -1.07) - rest : -0.421) * attack -
            (cut ? 0.54 : 0) * follow +
            (cut ? (near ? 1.228 : -0.728) - rest : 0.397) * wind +
            (id !== 7 ? travel * 0.32 : 0),
          'ZXY',
        )
        if (near)
          edge.position
            .set(0, id === 7 ? 1.67 : id === 6 ? 1.24 : id === 13 ? 0.58 : 1.02, 0)
            .multiply(sword.scale)
            .applyQuaternion(sword.quaternion)
            .add(wrist)
      }

      const hip = onSpine(s * 0.116, -0.031, 0)
      const footX = near ? -width : width * 0.941
      const target = vec(footX, 0.115, -s * 0.149)
      const bend = vec(0.913, 0, -s * 0.456)
      let pitch = near ? 0.025 : 0
      if (moving) {
        const first = strideLength >= 0 !== near
        const step = ease((p - (first ? 0 : 0.31)) / 0.64)
        const lift = Math.sin(Math.PI * step)
        target.x += (step - ease(p)) * strideLength * 0.89
        target.y += 0.23 * lift
        pitch += Math.sin(step * Math.PI * 2) * 0.35
      } else if (kick && near) {
        const chamber = ease((p - 0.035) / 0.215) * (1 - ease((p - 0.645) / 0.32))
        const snap = ease((p - 0.245) / 0.175) * (1 - ease((p - 0.5) / 0.23))
        target.lerp(vec(0.13, 0.88, 0.388), chamber)
        target.lerp(
          vec(THREE.MathUtils.clamp(reachTo - 0.25, 0.71, 1.26), 1.34, 0.104 - follow * 0.16),
          snap,
        )
        bend.lerp(vec(0.43, 1, 0.305), chamber)
        pitch += 0.385 * snap - 0.58 * chamber * (1 - snap)
      } else if (loss) {
        target.set(near ? -0.457 : 0.491, 0.127, -s * 0.18)
        if (near) bend.set(0.4, -1, 0.462)
      } else if (near) {
        target.x += hips * 0.12 + offset * attack
        target.y += hips * 0.085
        pitch -= hips * 0.41
      } else {
        target.x += offset * attack
        target.y += wind * 0.038
      }
      if (strike && !kick && strideLength > 0.06) {
        const transfer = ease((p - (near ? 0.135 : 0)) / (near ? 0.35 : 0.263))
        target.x += THREE.MathUtils.clamp((transfer - ease(p / 0.392)) * strideLength, -0.235, 0.16)
        target.y += Math.sin(Math.PI * transfer) * 0.132
      }
      reach(thigh, shin, hip, target, bend, 0.431, 0.096)
      for (const bone of [thigh, shin]) bone.scale.x = bone.scale.z = Math.sqrt(burly)
      foot.position.copy(target)
      foot.rotation.set(
        0,
        near ? -0.537 + (kick ? 0.51 * hips : 0) : 0.149 + (kick ? hips * 1.06 : -0.15 * hips),
        pitch,
        'YZX',
      )
      if (kick && near) fist.position.copy(target)
    }
  }
  pose({ action: 'idle', progress: 0, time: 0, slot: -1, form: 0, variant: 0, stretch: 0 })
  return { root, pose, fist, edge, armed }
}
