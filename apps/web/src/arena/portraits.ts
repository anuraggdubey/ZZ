import * as THREE from 'three'
import { gold, ink, Ink, red, snow } from './ink'

export const skin = [
  0xf8aa70, 0xffc689, 0xd6935e, 0xf1a06c, 0xffddc6, 0xffbf8b, 0xffbf92, 0xefae81, 0xffccad, 0xe8a273,
  0xffbc87, 0xefbc92, 0xffe4d8, 0xffbc83, 0xffbc7e, 0xfab194, 0xb67254,
]
const hair = [
  0x201a24,
  0xffd330,
  0x6ab829,
  0x151729,
  0xf8fcff,
  0,
  0xff6811,
  ink,
  0x522d29,
  ink,
  0xffd73b,
  0x362626,
  0x86e6ff,
  0xffdc23,
  0xffdc23,
  0xf48885,
  0x28314c,
]
const iris = [
  ink,
  0x36aaff,
  ink,
  ink,
  0x09dfff,
  ink,
  0x682c11,
  ink,
  0x924833,
  0x138c86,
  0xd41a35,
  0x22b878,
  0xffff03,
  0x009b61,
  0x32ccff,
  0x763430,
  0x21c3ac,
]
type Mood = 'idle' | 'strain' | 'shout' | 'blink'

export function emote(head: THREE.Group, time: number, expression: Mood) {
  const blink = (time + 0.46) % 3.71 < 0.092
  const frame = expression === 'idle' ? (blink ? 3 : 0) : expression === 'strain' ? 1 : 2
  for (const part of head.children) {
    const skin = part.children[0]
    if (skin?.name === 'Visage' && skin instanceof THREE.Mesh) {
      skin.material.map.offset.y = (3 - frame) * 0.25
      skin.scale.y = frame === 2 ? 1.055 : 1
    }
  }
}

export function portrait(id: number, form: number) {
  const titan = id === 11 && form > 0,
    fox = id === 1 && form === 2
  const face = titan ? 0xc8805d : fox ? 0xffde66 : skin[id]
  const mop = id === 3 && form ? 0xecfaff : hair[id]
  const m = new Portrait(id, form, face)
  const earShade = new THREE.Color(face).lerp(new THREE.Color(0x741c27), 0.51).getHex()
  for (const s of [-1, 1]) {
    m.sweep(
      face,
      [
        [s * 0.151, -0.084, -0.014, 0.012, 0.013],
        [s * 0.157, -0.067, -0.016, 0.017, 0.029],
        [s * 0.164, -0.034, -0.025, 0.019, 0.035],
        [s * 0.168, 0.003, -0.033, 0.017, 0.03],
        [s * 0.166, 0.019, -0.032, 0.01, 0.013],
      ],
      9,
      true,
    )
    // Outer helix, ear bowl and tragus. Keep a rim visible in profile.
    m.ball(earShade, s * 0.175, -0.032, -0.011, 0.009, 0.036, 0.018)
    m.stripe(
      face,
      0.0055,
      [s * 0.175, -0.064, -0.014],
      [s * 0.184, -0.036, -0.035],
      [s * 0.184, -0.007, -0.031],
      [s * 0.18, 0.003, -0.009],
      [s * 0.17, -0.01, 0.002],
    )
    m.stripe(
      face,
      0.005,
      [s * 0.177, -0.056, -0.019],
      [s * 0.183, -0.037, -0.012],
      [s * 0.184, -0.031, -0.019],
      [s * 0.184, -0.015, -0.011],
    )
    m.ball(face, s * 0.178, -0.042, 0.004, 0.007, 0.013, 0.009, 6)
    if (titan)
      m.sweep(face, [
        [s * 0.154, -0.049, -0.021, 0.03],
        [s * 0.179, 0.005, -0.049, 0.025],
        [s * 0.245, 0.107, -0.135, 0],
      ])
    if (id === 2 && s === 1)
      for (let i = 0; i < 3; i++) {
        const x = s * (0.157 + i * 0.008)
        m.stripe(gold, 0.005, [x, -0.068, -0.013 * i], [x, -0.079, -0.013 * i])
        m.ball(gold, x, -0.114, -0.013 * i, 0.008, 0.034, 0.007, 6)
      }
  }
  if (typeof document === 'undefined')
    m.body(face, [
      [-0.205, 0.019, 0.034, 0.095],
      [-0.112, 0.124, 0.121, 0.032],
      [-0.04, 0.151, 0.166],
      [0.079, 0.154, 0.165],
      [0.156, 0.126, 0.123],
      [0.21, 0.023, 0.019],
    ])
  if (id === 5) return m
  coiffure(m, id, form, mop)
  if (id === 0) {
    m.sweep(
      0xffcb55,
      [
        [0, 0.083, 0, 0.34],
        [0, 0.109, 0, 0.345],
        [0, 0.116, 0, 0.206],
        [0, 0.195, 0, 0.2],
        [0, 0.247, 0, 0.174],
        [0, 0.286, 0, 0.097],
        [0, 0.291, 0, 0.022],
      ],
      24,
    )
    m.body(
      red,
      [
        [0.115, 0.21, 0.21],
        [0.175, 0.208, 0.208],
      ],
      24,
    )
    for (let i = 0; i < 43; i++) {
      const a = (tau * i) / 43
      m.stripe(
        i % 3 ? 0xc77925 : 0xffdf81,
        0.0022,
        [0.302 * Math.sin(a), 0.11, 0.302 * Math.cos(a)],
        [0.345 * Math.sin(a + 0.03), 0.106, 0.345 * Math.cos(a + 0.03)],
      )
      if (i % 2 === 0)
        m.stripe(
          0xbd7424,
          0.002,
          [0.191 * Math.sin(a), 0.218, 0.191 * Math.cos(a)],
          [0.176 * Math.sin(a + 0.02), 0.248, 0.176 * Math.cos(a + 0.02)],
        )
    }
    for (let j = 0; j < 17; j++) {
      const a = j * 0.37
      m.stripe(
        0x9c5729,
        0.003,
        [Math.sin(a) * 0.32, 0.097, Math.cos(a) * 0.32],
        [Math.sin(a + 0.036) * 0.349, 0.095, Math.cos(a + 0.036) * 0.349],
      )
    }
  } else if (id === 1) {
    m.body(
      0x131728,
      [
        [0.035, 0.185, 0.178],
        [0.066, 0.192, 0.181],
        [0.125, 0.193, 0.185],
        [0.133, 0.187, 0.182],
      ],
      22,
    )
    m.body(
      0x2c3245,
      [
        [0.054, 0.183, 0.175],
        [0.068, 0.194, 0.185],
        [0.071, 0.191, 0.183],
      ],
      24,
    )
    // A curved metal forehead plate follows the headband.
    const arc = (x: number, y: number, d = 0): [number, number, number] => [x, y, 0.197 - 2.3 * x * x + d]
    for (let i = -6; i < 6; i++) {
      const a = i * 0.019,
        b = a + 0.019
      const plate = [
        0x8593aa, 0xb0bdce, 0xbdc7d5, 0xd6dfe8, 0xbac6d5, 0xa7b4ca, 0xa7b4ca, 0x99a6ba, 0x8794aa, 0x8793a9,
        0x8291a9, 0x7b879b,
      ][i + 6]
      m.panel(plate, arc(a, 0.05), arc(b, 0.05), arc(b, 0.122), arc(a, 0.122))
    }
    for (const s of [-1, 1])
      for (const y of [0.064, 0.086, 0.108]) {
        m.ball(ink, ...arc(s * 0.097, y, 0.002), 0.005, 0.005, 0.005, 6)
        m.ball(0xe0eaf3, ...arc(s * 0.098, y + 0.001, 0.005), 0.003, 0.003, 0.003, 6)
      }
    m.stripe(
      ink,
      0.0046,
      arc(0.046, 0.113, 0.004),
      arc(0.018, 0.104, 0.004),
      arc(0, 0.105, 0.004),
      arc(-0.016, 0.099, 0.004),
      arc(-0.04, 0.063, 0.004),
      arc(-0.016, 0.066, 0.004),
      arc(0.004, 0.062, 0.004),
      arc(0.019, 0.069, 0.004),
      arc(0.026, 0.083, 0.004),
      arc(0.022, 0.098, 0.004),
      arc(0.016, 0.103, 0.004),
    )
    m.stripe(
      ink,
      0.0043,
      arc(0.003, 0.062, 0.004),
      arc(-0.009, 0.072, 0.004),
      arc(-0.009, 0.086, 0.004),
      arc(0, 0.092, 0.004),
      arc(0.01, 0.09, 0.004),
      arc(0.011, 0.082, 0.004),
      arc(0.005, 0.079, 0.004),
    )
  } else if (id === 4 && !form) {
    m.lock(0xf4f6ff, [-0.011, 0.124, 0.133], [-0.054, 0.066, 0.226], [-0.075, 0.031, 0.174], 0.027)
    m.grid(0x141429, 8, 32, (u, v) => {
      const a = tau * u,
        x = Math.sin(a),
        z = Math.cos(a)
      const r = 0.174 + 0.013 * Math.sin(v * Math.PI) + 0.002 * Math.cos(a * 4 + v * 13)
      return [r * x, -0.061 + 0.115 * v + 0.032 * x * x + 0.009 * Math.sin(a * 3 + v), r * z + 0.005]
    })
    for (const s of [-1, 1]) {
      m.stripe(
        0x2c2d4a,
        0.0037,
        [s * 0.17, 0.009, 0.081],
        [s * 0.136, -0.014, 0.132],
        [s * 0.092, -0.02, 0.165],
      )
      m.stripe(
        0x090a13,
        0.003,
        [s * 0.169, 0.032, 0.083],
        [s * 0.087, 0.012, 0.175],
        [s * 0.03, 0.024, 0.186],
      )
    }
  } else if (id === 7) {
    m.body(
      ink,
      [
        [0.067, 0.169, 0.17],
        [0.106, 0.17, 0.166],
        [0.138, 0.164, 0.152],
        [0.168, 0.14, 0.14],
        [0.201, 0.097, 0.093],
        [0.223, 0.06, 0.063],
        [0.231, 0.007, 0.007],
      ],
      20,
    )
    m.body(
      0x292430,
      [
        [0.068, 0.169, 0.17],
        [0.078, 0.174, 0.176],
        [0.088, 0.169, 0.17],
      ],
      20,
    )
    for (const s of [-1, 1])
      m.sweep(snow, [
        [0, -0.111, 0.192, 0.035],
        [s * 0.145, -0.109, 0.195, 0.033],
        [s * 0.249, -0.076, 0.199, 0.022],
        [s * 0.327, 0.018, 0.201, 0],
      ])
  } else if (id === 9) {
    m.body(ink, [
      [0.035, 0.187, 0.198],
      [0.069, 0.198, 0.204],
      [0.189, 0.201, 0.199],
      [0.22, 0.175, 0.174],
    ])
    m.body(0x2d304f, [
      [0.025, 0.207, 0.154, 0.113],
      [0.053, 0.194, 0.15, 0.105],
    ])
    m.body(gold, [
      [0.053, 0.195, 0.204],
      [0.067, 0.201, 0.209],
    ])
    m.ball(0x7d4814, -0.092, 0.127, 0.181, 0.052, 0.051, 0.019)
    m.ball(gold, -0.092, 0.127, 0.188, 0.044, 0.042, 0.017)
    m.ball(0xf9d577, -0.097, 0.131, 0.199, 0.033, 0.034, 0.009)
    m.stripe(
      0xffd564,
      0.003,
      [-0.172, 0.047, 0.198],
      [-0.106, 0.047, 0.249],
      [0, 0.047, 0.271],
      [0.106, 0.047, 0.249],
      [0.172, 0.047, 0.198],
    )
    for (let i = 0; i < 4; i++) {
      const x = 0.019 + 0.023 * i
      const z = 0.211 - x * x * 2
      const h = [0.156, 0.174, 0.165, 0.146][i]
      m.stripe(gold, 0.013, [x, 0.097, z], [x, h, z])
    }
    m.stripe(gold, 0.021, [0.015, 0.128, 0.207], [0.065, 0.091, 0.203])
  } else if (id === 10) {
    m.body(0x139447, [
      [0.026, 0.19, 0.189],
      [0.066, 0.19, 0.185],
    ])
    for (const s of [-1, 1])
      m.sweep(0x26cb74, [
        [s * 0.024, 0.064, 0.191, 0.032],
        [0, 0.002, 0.21, 0],
      ])
    for (const s of [-1, 1]) {
      m.ball(0x41cc71, s * 0.026, 0.04, 0.204, 0.029, 0.032, 0.018)
      m.stripe(gold, 0.005, [s * 0.168, -0.065, -0.019], [s * 0.184, -0.105, -0.025])
      m.ball(0x35bb70, s * 0.184, -0.109, -0.025, 0.012, 0.019, 0.013)
    }
  }
  if (id === 1)
    for (const s of [-1, 1]) {
      m.sweep(
        ink,
        [
          [0, 0.095, -0.174, 0.027],
          [s * 0.04, 0.103, -0.29, 0.029],
          [s * 0.108, 0.08, -0.47, 0.02],
          [s * 0.122, -0.035, -0.593, 0],
        ],
        5,
      )
    }
  return m
}

// Portraits are unwrapped parametrically. Each facial feature is painted in the
// local space of the actual head, so the eyelids, mouth and markings track the
// sculpt from all camera angles. Four expressions share one mipmapped atlas.
const tau = Math.PI * 2
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
function faceAtlas(id: number, form: number, base: number) {
  const canvas = document.createElement('canvas')
  const size = 384
  canvas.width = size
  canvas.height = size * 4
  const ctx = canvas.getContext('2d')!
  const titan = id === 11 && !!form,
    fox = id === 1 && form === 2,
    dark = id === 13 && form === 2
  const mighty = id === 14,
    broad = mighty || id === 7 || id === 9 || id === 10 || titan
  const cool = id === 4 || id === 8 || id === 9 || id === 10 || id === 12
  const large = [0, 12, 13].includes(id)
  const outline = '#211626',
    crease = '#743531',
    shadow = '#8a372756'
  type Paint = string | CanvasGradient
  function path(fill: Paint, d: string) {
    ctx.fillStyle = fill
    ctx.fill(new Path2D(d))
  }
  function line(style: Paint, width: number, d: string) {
    ctx.strokeStyle = style
    ctx.lineWidth = width
    ctx.stroke(new Path2D(d))
  }
  function spot(color: Paint, x: number, y: number, w: number, h = w) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, tau)
    ctx.fillStyle = color
    ctx.fill()
  }
  function fade(x: number, y: number, x2: number, y2: number, ...colors: string[]) {
    const g = ctx.createLinearGradient(x, y, x2, y2)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  function blush(x: number, y: number, r: number, color: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    spot(g, x, y, r)
  }
  for (let frame = 0; frame < 4; frame++) {
    ctx.save()
    ctx.translate(size * 0.5, size * (frame + 0.5))
    ctx.scale(size / 480, size / 480)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const tight = frame === 1,
      shout = frame === 2,
      blink = frame === 3
    ctx.fillStyle = hex(base)
    ctx.fillRect(-240, -240, 480, 480)
    ctx.fillStyle = fade(-220, 0, 220, 0, '#5c182b64', '#ad4c353c', '#fffaf207', '#b2543527', '#66202770')
    ctx.fillRect(-240, -240, 480, 480)
    ctx.fillStyle = fade(0, -160, 0, 215, '#8d422d2e', '#ffe1a31a', '#ffedeb10', '#a5322245')
    ctx.fillRect(-240, -240, 480, 480)
    if (id !== 5) path(fade(0, -110, 0, 5, '#4c2031a8', '#4c203100'), 'M-200 -196H200V-53Q0 24 -200 -34Z')
    else {
      blush(-68, -101, 53, '#ffffc673')
      path('#fffcdb52', 'M-108 -100Q-91 -141 -41 -144Q-76 -135 -108 -100Z')
    }
    if (id === 7) {
      line('#70382891', 2, 'M-111 -37Q-61 -57 -12 -39M-95 -47Q-54 -63 -30 -52M31 -39L73 -49L119 -33')
      line('#7038289b', 1.8, 'M-35 -32Q-24 -26 -21 -15M25 -36L21 -21')
    }
    if (id === 4) path('#d3948c40', 'M-166 16L-53 68L-8 63L125 76L161 25Z')
    if (id === 6 || id === 15) line('#92372a8e', 1.9, 'M-134 56L-113 64M-124 69L-96 78M97 34L115 24')
    if (id === 9) path('#31213577', 'M-199 -145H202V10Q-26 -14 -199 16Z')
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.scale(side, 1)
      blush(113, 63, 76, '#c6402030')
      path('#87323123', 'M18 190L134 110L194 34L207 130L90 220Z')
      path('#fff7e225', 'M65 45Q78 57 129 36L113 53L93 56Z')
      if (mighty || titan || id === 7 || id === 10 || id === 9) {
        path(titan ? '#5d161ce0' : '#7724235c', 'M103 47L143 35L100 89L104 136L85 96L83 77Z')
        path('#fff6cd47', 'M84 55L131 31L106 57L79 69Z')
        line('#70342eb0', 1.9, 'M123 64L105 83L108 111')
        line('#70262780', 2, 'M54 90Q70 99 73 124')
        path('#97453669', 'M15 85L25 29L9 18L12 47L8 77Z')
      }
      if (id === 3) {
        line('#792f18a3', 2.4, 'M36 45L73 54L95 49 M105 41L123 23M16 -19L38 -41')
        path('#832c2260', 'M26 47L70 67L109 43L67 54Z')
      }
      if (id === 11 && !titan)
        for (let i = 0; i < 3; i++) line('#782e2f99', 1.75, 'M' + (68 + i * 14) + ' 40l-5 ' + (16 + i * 3))
      if (id === 1) {
        const marks = fox ? '#1d1722' : '#4c231e'
        for (let i = 0; i < 3; i++) {
          const y = 64 + i * 21
          path(
            marks,
            'M81 ' +
              y +
              'Q129 ' +
              (y - 5) +
              ' 188 ' +
              (y - 30 + i * 12) +
              'L172 ' +
              (y - 18 + i * 12 + (fox ? 12 : 0)) +
              'Q118 ' +
              (y + 1 + i * 3) +
              ' 81 ' +
              (y + 2) +
              'Z',
          )
        }
        if (form)
          path(fox ? outline : '#df5115', 'M12 2Q49 -12 119 -22L170 -6L134 2L120 33Q74 54 40 42L19 30Z')
      }
      if (id === 0 && side === 1) {
        line('#7a2a2a', 3, 'M69 61Q98 70 131 52 M92 56L97 72 M110 52L115 69')
      }
      if (dark && side === -1)
        path(
          outline,
          'M8 -88C-64 -44 30 -25 7 -61C29 -34 -53 -51 2 -101L79 -118L59 -78L103 -62L78 -53L115 -27L143 -3L111 38L58 64L83 39L26 34L0 -9L35 -23L55 -60Z',
        )
      // Eye plates: a curved socket, a separate waterline, and a clipped iris.
      const eyeWidth = large ? 1.08 : id === 5 ? 0.84 : id === 8 ? 0.94 : 1
      const eyeHeight =
        (large
          ? 1.28
          : id === 1
            ? 1.05
            : id === 7
              ? 0.62
              : id === 8
                ? 0.66
                : id === 9
                  ? 0.72
                  : id === 10
                    ? 0.79
                    : id === 5
                      ? 0.76
                      : 0.91) * (tight ? 0.66 : shout ? 1.11 : 1)
      const c =
        id === 1 && form
          ? '#ff8e19'
          : titan
            ? '#4eff53'
            : id === 3 && form
              ? '#adcdf4'
              : dark
                ? '#9525bd'
                : hex(iris[id])
      const closed = blink || (id === 2 && side === 1)
      const angle =
        (id === 0 || id === 13
          ? -0.029
          : id === 3 || id === 5 || id === 14
            ? -0.18
            : cool
              ? -0.057
              : -0.105) - (shout ? 0.067 : 0)
      ctx.save()
      ctx.translate(72, 15)
      ctx.rotate(angle)
      ctx.scale(eyeWidth, eyeHeight)
      ctx.translate(-70, 0)
      path(fade(0, -36, 0, 44, outline + '7a', '#b4363000'), 'M13 -4Q50 -31 118 -29L128 -1L102 24L25 29Z')
      if (id === 7 || id === 9 || id === 11 || id === 5) {
        line('#511c2396', 1.8, 'M109 6Q98 33 46 29 M91 34L116 18 M120 5L132 -2')
      }
      if (mighty || titan) path(outline, 'M5 -16L128 -38L157 -15L127 -9L112 26L53 47L17 23Z')
      if (!closed) {
        const upper =
          id === 3
            ? 'M16 6L93 -16L118 -19'
            : large
              ? 'M22 1Q52 -27 91 -19Q110 -14 117 -6'
              : 'M22 5Q61 -13 90 -14L119 -12'
        const eye =
          id === 3
            ? upper + 'L109 14L57 19L17 6Z'
            : upper + 'Q100 22 58 19Q35 18 22 ' + (large ? 1 : 5) + 'Z'
        path(titan || mighty ? '#100d16' : fade(0, -19, 0, 20, '#a9949e', '#e8e1e5', '#fffff7'), eye)
        ctx.save()
        ctx.clip(new Path2D(eye))
        const x = 63 + side * 6
        const rad =
          id === 0 || id === 5 || id === 7
            ? 10
            : id === 12 || id === 13
              ? 21
              : id === 4
                ? 19
                : titan
                  ? 14
                  : 16
        const ball = fade(0, -17, 0, 20, outline, c, c, '#fff3bd')
        spot(outline, x, 0, rad + 1.8, rad + 3)
        spot(ball, x, 0, rad, rad + 1.2)
        for (let i = 0; i < 12; i++) {
          const a = (i * tau) / 12
          line(
            '#fffffa48',
            1.1,
            'M' +
              (x + Math.cos(a) * rad * 0.57) +
              ' ' +
              Math.sin(a) * rad * 0.57 +
              'L' +
              (x + Math.cos(a) * rad * 0.91) +
              ' ' +
              Math.sin(a) * rad * 0.91,
          )
        }
        if (id === 1 && form) {
          spot(outline, x, 2, 12.5, 3.4)
          if (fox) spot(outline, x, 1, 3.2, 16.2)
        } else if (!mighty && !titan) spot('#100d19', x, 0, rad * 0.48, rad * 0.63)
        if (mighty || titan) spot('#eeffff', x, -1, 5, 10)
        spot('#ffffff', x - 6 * side, -4, 3.8, 3.3)
        spot('#ffffffca', x + 6 * side, 6, 1.8)
        ctx.restore()
        if (titan || id === 4 || mighty || (id === 13 && dark)) blush(x, 0, 32, c + '85')
        line(outline, large ? 4.1 : 5.4, upper)
        path(outline, 'M85 -16Q114 -15 127 -20L119 -12L97 -6Z')
        line('#562722', 1.9, 'M35 14Q80 31 110 2')
        line('#773835b0', 1.75, 'M31 20L48 26L85 26')
        line('#6e2826ad', 2.1, 'M32 -7Q73 -29 111 -21')
      } else {
        path(outline, 'M13 6Q69 17 128 -9Q78 23 19 12Z')
        line(crease, 1.5, 'M26 17Q72 28 108 10')
      }
      ctx.restore()
      if (id === 2 && side === 1) {
        path('#7c3028', 'M82 -80L73 -6L70 34L56 105L59 31L70 -20Z')
        line('#ffd49a', 1.7, 'M87 -80L75 -6L73 35L58 103')
      }
      const brow =
        id === 5
          ? '#6a3e2f'
          : id === 4
            ? '#60728d'
            : id === 1
              ? '#883724'
              : id === 2
                ? '#324127'
                : id === 6
                  ? '#84321e'
                  : id === 15
                    ? '#613231'
                    : outline
      const furrow = tight || shout
      ctx.translate(0, (furrow ? 7 : 0) + (large ? -9 : 0))
      if (id !== 5) path('#58262b55', 'M10 -6L114 -34L127 -20L53 0L21 12Z')
      const arch =
        furrow || id === 3
          ? 'M8 -5L97 -38L139 -37L108 -33L53 -8L23 6L12 4Z'
          : cool
            ? 'M14 -8Q75 -30 106 -29L142 -19L103 -23Q79 -21 28 -1Z'
            : 'M12 -10L97 -36L137 -29L106 -29L32 -1L18 0Z'
      if (id === 5) line(brow, 3.5, 'M18 6L110 -28')
      else if (id === 3) path(brow, 'M3 2L124 -39L105 -23L21 7L8 10Z')
      else path(brow, arch)
      if (furrow || broad) {
        line('#70272ba8', 2.1, 'M7 -11Q4 -5 12 5 M36 -31L15 -16')
        line('#6d261d99', 1.7, 'M117 29L134 15 M119 34L145 22')
      }
      ctx.restore()
    }
    // Bridge, alar shadow, mouth and lower lip.
    path('#873b2957', 'M-6 7L-3 43L-20 75L0 86L13 73L1 54L0 7Z')
    path('#ffedc081', 'M1 31L6 58L2 75L-6 71Z')
    path('#7d382f', 'M-17 74L-3 78L8 75L-2 84Z')
    line('#742e24b2', 1.65, 'M-21 77L-14 81M11 79L18 76')
    const grin = [0, 2, 4, 8, 10, 13, 14].includes(id)
    const wide = mighty || titan || id === 0
    ctx.save()
    ctx.translate(0, id === 8 ? 117 : 122)
    ctx.scale(titan ? 1.64 : wide ? 1.28 : 1, 1)
    if (shout) {
      path(outline, 'M-58 -2Q0 -39 55 -7Q39 43 5 44Q-24 48 -58 -2Z')
      path('#aa3a40', 'M-32 21Q-24 5 28 23Q0 52 -32 21Z')
      path('#fffde5', 'M-54 -2Q-5 -31 51 -5L39 3Q-8 -8 -40 5Z')
    } else if (tight && !titan) {
      path(outline, 'M-59 6Q-46 -17 4 -14Q49 -11 57 9Q21 3 -7 8Q-38 5 -59 6Z')
      path('#f7ede3', 'M-54 4Q-22 -23 51 4Q11 0 -54 4Z')
      line('#793728', 2, 'M-66 17L-58 5M51 8L62 16')
    } else if (titan || mighty || id === 0) {
      path('#3c2024', 'M-77 -21Q-9 -4 77 -23Q55 19 -3 17Q-55 17 -77 -21Z')
      path('#fffbe9', 'M-69 -16Q-6 -2 70 -18Q48 14 -2 12Q-49 14 -69 -16Z')
      line('#88635c', 1.45, 'M-61 -10Q-4 6 60 -10')
      if (titan)
        for (let j = -6; j <= 6; j++)
          line(
            outline,
            1.58,
            'M' + j * 10 + ' ' + (-8 - j * j * 0.25) + 'L' + j * 8.5 + ' ' + (14 - j * j * 0.48),
          )
    } else {
      if (cool || id === 11) {
        path('#8e333148', 'M-44 0Q-14 -9 -5 -6L6 -8L43 1Q14 15 -10 10Z')
        line('#ffe6d676', 2, 'M-10 6Q0 9 13 6')
      }
      const mouth = grin
        ? 'M-50 -6Q-9 11 53 -13L46 -6Q18 7 -8 4L-44 0Z'
        : 'M-47 2Q-32 -3 -8 -4L12 -3L45 3L10 1L-17 2Z'
      path(fade(-50, 0, 50, 0, '#67382d', outline, '#67382d'), mouth)
      line('#733c30', 1.8, grin ? 'M39 1L58 -15' : 'M-47 2L-39 -3')
    }
    const low = shout ? 51 : wide || tight ? 25 : 14
    path('#6b292459', 'M-22 ' + low + 'q23 7 43 0q-23 17 -43 0')
    ctx.restore()
    ctx.restore()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.repeat.y = 0.25
  map.offset.y = 0.75
  return map
}

// Nonuniform rings keep vertices along the brow, philtrum, lips and jaw.
// Each row stores elevation, half-width, front, back, nose height and nose width.
function cranium(id: number, form: number, color: number) {
  const titan = id === 11 && !!form,
    big = titan || id === 7 || id === 9 || id === 10 || id === 14
  const jaw = big ? 1.17 : [0, 4, 12, 13].includes(id) ? 0.885 : id === 2 || id === 5 ? 1.065 : 0.98
  const bridge = id === 0 || id === 13 || id === 12 ? 0.73 : big ? 1.11 : 0.948
  const rings = [
    [-206, 5, 110, 89, 0, 0],
    [-201, 26, 132, 65, 0, 0],
    [-185, 53, 147, 21, 0, 0],
    [-162, 87, 149, -28, 0, 0],
    [-146, 103, 148, -53, 0, 0],
    [-127, 123, 156, -83, 0, 0],
    [-116, 132, 157, -103, 0, 0],
    [-97, 141, 153, -127, 2, 17],
    [-87, 144, 151, -143, 9, 23],
    [-78, 148, 151, -153, 29, 23],
    [-69, 150, 152, -161, 35, 19],
    [-52, 152, 150, -167, 28, 15],
    [-37, 152, 148, -172, 22, 16],
    [-17, 153, 149, -178, 15, 17],
    [-3, 154, 154, -181, 11, 17],
    [14, 155, 161, -179, 4, 21],
    [31, 156, 162, -176, 1, 21],
    [60, 156, 163, -169, 0, 0],
    [92, 152, 156, -157, 0, 0],
    [133, 136, 143, -139, 0, 0],
    [164, 115, 112, -117, 0, 0],
    [192, 82, 80, -80, 0, 0],
    [206, 43, 47, -40, 0, 0],
    [211, 3, 8, -5, 0, 0],
  ]
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    col: number[] = []
  const edges = 48
  for (let i = 0; i < rings.length; i++) {
    const [y, w, front, back, h, r] = rings[i]
    const widen =
      1 +
      (jaw - 1) * THREE.MathUtils.smoothstep(-y, 42, 166) +
      (big ? 0.19 : 0.03) * THREE.MathUtils.smoothstep(-y, 150, 200)
    for (let j = 0; j <= edges; j++) {
      const f = j / edges
      const centered = 2 * f - 1
      const a = Math.PI * centered * (0.45 + 0.55 * centered * centered)
      const x = Math.sin(a) * w * widen
      const cos = Math.cos(a)
      const cheek = Math.exp(-((Math.abs(x) - 94) ** 2 / 1660 + (y + 53) ** 2 / 576))
      const socket = Math.exp(-((Math.abs(x) - 68) ** 2 / 1240 + (y + 14) ** 2 / 390))
      const nose = h ? bridge * h * Math.exp(-(x * x) / (r * r)) : 0
      const profile = front * (0.5 + 0.5 * cos) + back * (0.5 - 0.5 * cos)
      const z = cos > 0 ? profile + nose + (cheek * 8 - socket * 7) * cos : profile
      const width = id === 7 || id === 14 ? 1.065 : id === 8 || id === 4 ? 0.959 : 1
      const jawY = big ? 1.048 : id === 0 || id === 13 || id === 12 ? 0.936 : 1
      pos.push(0.001 * x * width, 0.001 * y * (y < 0 ? jawY : 1), 0.001 * z)
      uv.push(0.5 + THREE.MathUtils.clamp(a * 151, -238, 238) / 480, 0.5 + y / 480)
      const shade = 1 - THREE.MathUtils.smoothstep(Math.abs(a), 0.6, 1.62) * 0.24
      col.push(shade, shade, shade)
      const k = i * (edges + 1) + j
      if (i && j) indices.push(k - edges - 2, k - edges - 1, k - 1, k - 1, k - edges - 1, k)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = new THREE.MeshBasicMaterial({
    map: faceAtlas(id, form, color),
    vertexColors: true,
    toneMapped: false,
  })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 cheekNormal;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\ncheekNormal=normalMatrix*normal;',
      )
    shader.fragmentShader =
      'varying vec3 cheekNormal;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      diffuseColor *= texture2D(map, vMapUv, -0.82);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec3 n=normalize(cheekNormal);
      float shade=dot(n,vec3(-.48,.58,.67));
      vec3 warm=vec3(1.,.98,.95);
      vec3 cool=vec3(.65,.53,.56);
      outgoingLight*=mix(cool,warm,smoothstep(-.35,.41,shade));
      outgoingLight*=.91+.23*smoothstep(.3,.9,shade);
      outgoingLight+=vec3(.095,.038,.017)*smoothstep(.8,.985,shade);
      outgoingLight+=vec3(.051,.08,.164)*(1.-smoothstep(.04,.25,n.z));
      outgoingLight=mix(vec3(.06,.02,.016),outgoingLight,smoothstep(.005,.104,n.z));
      #include <opaque_fragment>`,
        )
  }
  const face = new THREE.Mesh(geo, mat)
  face.name = 'Visage'
  return face
}

class Portrait extends Ink {
  private anatomy: [number, number, number]
  constructor(id: number, form: number, skinColor: number) {
    super()
    this.anatomy = [id, form, skinColor]
  }
  override bake(parent: THREE.Object3D, material: THREE.Material) {
    const mesh = super.bake(parent, material)
    if (typeof document !== 'undefined') mesh.add(cranium(...this.anatomy))
    return mesh
  }
}

function coiffure(m: Ink, id: number, form: number, tone: number) {
  const titan = id === 11 && !!form,
    long = titan || id === 12,
    cropped = id === 2 || id === 15,
    hat = [0, 7, 9].includes(id)
  const under = new THREE.Color(tone).multiplyScalar(0.51).getHex()
  const glint = new THREE.Color(tone).lerp(new THREE.Color(0xffffdf), 0.073).getHex()
  const undercut = id === 15 || id === 9 ? 0x241f29 : under
  const cap = id === 0 || id === 7 || id === 9 ? -0.009 : 0
  // The nape and temples follow the back of the skull. Sideburns turn toward
  // the cheeks in front of each ear, breaking up the outline in profile.
  m.body(
    undercut,
    [
      [-0.153, 0.067, 0.073, -0.092],
      [-0.131, 0.103, 0.117, -0.076],
      [-0.073, 0.143, 0.132, -0.062],
      [-0.012, 0.156, 0.136, -0.055],
      [0.041, 0.167, 0.151, -0.04],
      [0.087, 0.173, 0.172, -0.017],
      [0.137 + cap, 0.152, 0.161, -0.006],
      [0.183 + cap, 0.118, 0.119, 0],
      [0.207 + cap, 0.073, 0.082],
      [0.225 + cap, 0.013, 0.013],
    ],
    20,
  )
  if (id !== 7 && id !== 9)
    m.body(
      tone,
      [
        [0.081, 0.17, 0.166, -0.005],
        [0.133, 0.167, 0.165],
        [0.182, 0.129, 0.134],
        [0.214, 0.081, 0.092],
        [0.231, 0.008, 0.012],
      ],
      18,
    )
  for (const s of [-1, 1]) {
    m.lock(
      undercut,
      [s * 0.118, 0.105, 0.065],
      [s * 0.168, 0.034, 0.066],
      [s * 0.146, cropped ? -0.022 : -0.057, 0.051],
      0.043,
    )
    m.lock(tone, [s * 0.106, 0.126, 0.085], [s * 0.162, 0.091, 0.094], [s * 0.155, 0.005, 0.074], 0.031)
    if (!long && id !== 7 && id !== 9)
      for (let i = 0; i < 4; i++) {
        const a = i * 0.355 + 0.264
        const x = s * Math.cos(a),
          z = -Math.sin(a)
        const tail = id === 0 || id === 10 || id === 13 || id === 8
        m.lock(
          i % 2 ? tone : undercut,
          [x * 0.146, 0.072, z * 0.144],
          [x * 0.164, -0.04, z * 0.19],
          [x * (tail ? 0.186 : 0.152), -0.079 - i * 0.019 + (i % 2) * 0.026, z * (tail ? 0.25 : 0.192)],
          0.038,
        )
      }
  }
  if (id === 7 || id === 9) return
  if (long) {
    const length = id === 12 ? 0.602 : 0.46
    for (let i = -7; i <= 7; i++) {
      const a = i * 0.202,
        x = Math.sin(a),
        z = -Math.cos(a)
      const dy = Math.cos(i * 9.31) * 0.072 + Math.sin(i * 7.14) * 0.05
      const variation = i % 3 === 0 ? under : tone
      m.lock(
        variation,
        [x * 0.123, 0.167, z * 0.125],
        [x * 0.248, -0.099, z * 0.238],
        [x * 0.205 - 0.072, -length + dy, 0.201 * z - 0.329],
        0.063,
        1.02,
      )
      if (i % 2 === 0)
        m.lock(
          glint,
          [x * 0.132, 0.09, z * 0.137],
          [x * 0.257, -0.196, z * 0.258],
          [x * 0.253 - 0.099, -length + 0.069 + dy, z * 0.31 - 0.339],
          0.021,
        )
    }
    for (const s of [-1, 1]) {
      m.lock(
        tone,
        [s * 0.063, 0.191, 0.079],
        [s * 0.23, 0.128, 0.034],
        [s * 0.206, -0.324, -0.125],
        0.06,
        0.79,
      )
      m.lock(tone, [s * 0.08, 0.163, 0.084], [s * 0.212, 0.117, 0.11], [s * 0.184, -0.302, 0.108], 0.044)
      m.lock(glint, [s * 0.113, 0.122, 0.132], [s * 0.181, 0.066, 0.131], [s * 0.158, -0.195, 0.143], 0.023)
    }
    if (titan) {
      m.lock(tone, [-0.076, 0.166, 0.122], [0.018, 0.151, 0.239], [-0.013, -0.098, 0.201], 0.035)
      m.lock(under, [0.068, 0.142, 0.131], [0.009, 0.078, 0.215], [0.035, -0.053, 0.193], 0.022)
    } else {
      m.lock(tone, [0.043, 0.202, 0.097], [-0.022, 0.134, 0.221], [-0.015, -0.089, 0.215], 0.053)
      m.lock(glint, [-0.056, 0.178, 0.111], [-0.094, 0.069, 0.169], [-0.101, 0.008, 0.187], 0.035)
      m.lock(tone, [0.016, 0.191, 0.11], [0.096, 0.104, 0.216], [0.114, -0.029, 0.171], 0.051)
      m.lock(tone, [-0.047, 0.19, 0.117], [-0.015, 0.154, 0.226], [0.031, -0.047, 0.207], 0.045)
    }
    return
  }
  if (id === 8 || id === 11) {
    const slick = id === 8
    for (let i = -5; i <= 5; i++) {
      const f = i / 5,
        x = f * 0.154,
        z = 0.153 - 0.112 * f * f
      const h = (slick ? 0.316 : 0.249) - f * f * 0.094 + Math.sin(i * 5.26) * 0.024
      m.lock(
        i % 3 ? tone : under,
        [x, 0.104 - 0.044 * f * f, z],
        [x * 1.31 + (slick ? 0.063 : -0.046), h, z + 0.08],
        [x * 1.2, h * 0.412 - 0.012, -0.219],
        0.042,
        0.89,
      )
      m.lock(
        i % 2 ? tone : glint,
        [x, 0.166 - 0.147 * f * f, 0.035],
        [x * 1.23, h + 0.041, -0.049],
        [x * 1.27, h * 0.176 - 0.057, -0.206 - 0.021 * Math.cos(i * 6.87)],
        0.046,
        0.87,
      )
    }
    if (slick) {
      m.lock(tone, [-0.064, 0.176, 0.144], [0.085, 0.121, 0.282], [0.027, -0.082, 0.176], 0.018, 0.81)
      m.lock(tone, [-0.076, 0.182, 0.137], [0.028, 0.168, 0.228], [0.013, 0.003, 0.197], 0.032)
      m.lock(glint, [-0.046, 0.168, 0.163], [0.043, 0.126, 0.205], [0.007, 0.001, 0.195], 0.011)
    } else {
      m.ball(under, 0, 0.046, -0.216, 0.093, 0.084, 0.097)
      for (const s of [-1, 1]) {
        m.lock(
          tone,
          [s * 0.047, 0.165, 0.129],
          [s * 0.117, 0.166, 0.176],
          [s * 0.104, -0.023, 0.141],
          0.031,
        )
        m.lock(tone, [s * 0.024, 0.173, 0.115], [s * 0.08, 0.115, 0.218], [s * 0.043, 0.001, 0.184], 0.016)
        m.lock(
          under,
          [s * 0.105, 0.113, 0.113],
          [s * 0.171, 0.057, 0.127],
          [s * 0.142, -0.113, 0.066],
          0.021,
        )
      }
    }
    return
  }

  if (id === 3) {
    const spikes = [
      [-0.36, 0.179, -0.262, 0.088],
      [-0.274, 0.323, -0.23, 0.094],
      [-0.207, 0.453, -0.045, 0.099],
      [0.051, 0.44, -0.177, 0.105],
      [0.244, 0.328, -0.121, 0.11],
      [0.269, 0.255, 0.124, 0.084],
      [-0.196, 0.079, -0.324, 0.091],
      [-0.024, 0, -0.322, 0.088],
      [-0.169, 0.108, 0.167, 0.077],
      [0.125, 0.156, -0.315, 0.095],
      [0.212, 0.049, -0.259, 0.082],
    ]
    for (const [x, y, z, r] of spikes) {
      m.lock(tone, [x * 0.29, 0.109, z * 0.27], [x * 0.51, y * 0.57 + 0.048, z * 0.59], [x, y, z], r, 1.13)
      m.lock(
        glint,
        [x * 0.392, 0.128, z * 0.32],
        [x * 0.74, y * 0.63 + 0.034, z * 0.67],
        [x * 0.94, y * 0.88, z * 0.96],
        r * 0.29,
      )
    }
    m.lock(tone, [0.073, 0.156, 0.115], [-0.04, 0.232, 0.268], [-0.02, -0.034, 0.197], 0.079)
    m.lock(tone, [-0.047, 0.153, 0.121], [-0.118, 0.139, 0.236], [-0.117, -0.011, 0.135], 0.058)
    m.lock(tone, [0.057, 0.132, 0.134], [0.132, 0.119, 0.196], [0.111, 0.041, 0.133], 0.05)
    return
  }
  if (id === 14) {
    for (const s of [-1, 1]) {
      m.lock(under, [s * 0.061, 0.143, 0.117], [s * 0.097, 0.102, 0.151], [s * 0.012, 0.064, 0.174], 0.031)
      m.lock(tone, [s * 0.117, 0.133, 0.09], [s * 0.112, 0.092, 0.158], [s * 0.045, 0.098, 0.166], 0.034)
      m.lock(
        tone,
        [s * 0.038, 0.108, 0.15],
        [s * 0.067, 0.349, 0.207],
        [s * 0.254, 0.508, 0.031],
        0.072,
        1.25,
      )
      m.lock(glint, [s * 0.029, 0.121, 0.185], [s * 0.092, 0.333, 0.228], [s * 0.213, 0.43, 0.095], 0.021)
    }
  }
  if (!hat) {
    const bleach = id === 6,
      silver = id === 4,
      shag = id === 10 || id === 13
    // A longer outer layer follows the skull backwards. Shorter overlapping
    // locks catch light along the crown and front hairline.
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18,
        x = Math.sin(a),
        z = Math.cos(a)
      const sway = Math.sin(i * 7.73),
        wave = Math.cos(i * 5.37)
      const radius = (cropped ? 0.198 : shag ? 0.239 : 0.237) + 0.021 * sway
      const rise =
        (silver ? 0.291 : shag ? 0.222 : id === 1 ? 0.233 : 0.175) + (cropped ? 0.036 : 0.072) * wave
      const height = rise - (bleach ? 0.072 : 0.031)
      const r = cropped ? 0.038 : shag ? 0.061 : 0.052
      const tail = shag ? 0.124 : cropped ? 0.022 : 0.062
      const tip = id === 14 ? -0.278 : radius * z - tail
      m.lock(
        i % 4 === 0 ? under : tone,
        [0.116 * x, 0.102, 0.117 * z],
        [x * 0.195, 0.133 + 0.041 * wave, z * 0.186],
        [radius * x + 0.02 * wave, height, tip],
        r,
        0.96,
      )
    }
    for (let i = 0; i < 15; i++) {
      const a = (tau * (i + 0.45)) / 15,
        x = Math.sin(a),
        z = Math.cos(a)
      const wave = Math.sin(i * 10.2)
      const r = cropped ? 0.141 : 0.177
      const h =
        (silver ? 0.324 : id === 2 ? 0.22 : id === 14 ? 0.204 : 0.254) + (cropped ? 0.027 : 0.056) * wave
      const line = id === 14 ? -0.259 : z * r - (shag ? 0.137 : 0.076)
      m.lock(
        i % 5 === 0 ? glint : tone,
        [x * 0.039, 0.161, z * 0.049],
        [x * 0.13, 0.233, z * 0.123],
        [x * r - 0.034, h, line],
        cropped ? 0.042 : 0.061,
        0.86,
      )
    }
    for (let i = 0; i < 6; i++) {
      const x = i / 5 - 0.5
      m.lock(
        i % 2 ? tone : glint,
        [x * 0.132, 0.18, 0.042],
        [x * 0.224, 0.273, 0.035],
        [
          x * 0.264 - 0.057,
          (silver ? 0.347 : cropped ? 0.25 : 0.296) + Math.cos(i * 7.79) * 0.042,
          -0.164 + x * 0.17,
        ],
        0.042,
      )
    }
  }
  if (id === 14 || id === 1 || (id === 4 && !form)) return
  if (id === 13 || id === 10) {
    const part = id === 13 ? -0.029 : 0.022
    for (const s of [-1, 1]) {
      m.lock(
        tone,
        [s * 0.033 + part, 0.211, 0.083],
        [s * 0.127, 0.198, 0.223],
        [s * 0.144, -0.116, 0.115],
        0.061,
      )
      m.lock(glint, [s * 0.053, 0.192, 0.099], [s * 0.177, 0.184, 0.181], [s * 0.199, -0.057, 0.083], 0.043)
      m.lock(tone, [s * 0.039, 0.213, 0.092], [s * 0.248, 0.263, 0.115], [s * 0.24, 0.012, -0.065], 0.05)
    }
    if (id === 13) {
      m.lock(tone, [-0.072, 0.161, 0.139], [0.003, 0.185, 0.233], [0.019, -0.061, 0.211], 0.047)
      m.lock(tone, [0.037, 0.19, 0.094], [0.015, 0.147, 0.243], [-0.079, 0.013, 0.148], 0.034)
      m.lock(tone, [0.063, 0.208, -0.013], [0.067, 0.427, -0.138], [-0.158, 0.335, 0.058], 0.029)
    }
    return
  }
  const fringe = id === 2 ? 13 : id === 0 ? 9 : 11
  for (let j = 0; j < fringe; j++) {
    const f = (2 * j) / (fringe - 1) - 1,
      x = f * 0.164,
      z = 0.176 - f * f * 0.088
    const swing = Math.sin(j * 10.47),
      w = id === 2 ? 0.019 : id === 4 ? 0.03 : 0.034
    const tip =
      (id === 2 ? 0.082 : id === 15 ? 0.067 : id === 0 ? 0.032 : 0.024) +
      swing * 0.032 -
      (cropped ? 0.025 : 0.074) * f * f
    m.lock(
      j % 3 === 0 ? under : tone,
      [x * 0.71, 0.132, z * 0.68],
      [x * 0.89 + 0.024 * swing, 0.108, z + 0.022],
      [x - 0.027 * Math.sign(swing), tip, z + 0.022],
      w,
      0.99,
    )
    if (!cropped && j % 2 === 0)
      m.lock(
        glint,
        [x * 0.69, 0.145, z * 0.56],
        [x * 0.83, 0.107, z + 0.023],
        [x + 0.017 * swing, tip - 0.009, z + 0.019],
        w * 0.41,
      )
  }
}
