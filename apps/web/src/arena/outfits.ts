import { Ink, gold, ink, red, snow, type Point } from './ink'
import { skin } from './portraits'
const blue = 0x213a84,
  green = 0x145b44,
  orange = 0xff7412,
  purple = 0x52359a,
  navy = 0x24233e,
  steel = 0x9fa8b9
const jacket = [
  red,
  ink,
  green,
  orange,
  navy,
  0xffc50b,
  0x232230,
  snow,
  snow,
  0x242638,
  gold,
  0x885531,
  navy,
  0x362228,
  blue,
  navy,
  0x239c97,
]
const pants = [
  0x2967bd,
  orange,
  0x123525,
  orange,
  navy,
  0xffc216,
  0x242133,
  0xf5edd9,
  snow,
  navy,
  gold,
  snow,
  ink,
  snow,
  blue,
  navy,
  ink,
]
const belt = [
  gold,
  ink,
  red,
  blue,
  ink,
  ink,
  snow,
  0x5a2b70,
  ink,
  0x219584,
  0x178147,
  0x4b3024,
  0x994369,
  0x97442c,
  gold,
  navy,
  snow,
]
const boot = [
  0x744430,
  navy,
  0x362524,
  blue,
  ink,
  red,
  0xe6dbcc,
  0x352726,
  ink,
  0x392729,
  0xb57126,
  0x49281f,
  0xdad2cd,
  ink,
  gold,
  0xa31c2d,
  navy,
]

export function costume(id: number, form: number) {
  const titan = id === 11 && form > 0,
    fox = id === 1 && form === 2
  const flesh = titan ? 0xcd825f : fox ? 0xffdc6c : skin[id]
  const top = titan ? flesh : fox ? 0xff9918 : id === 1 && form ? 0xb72333 : jacket[id]
  const bottom = titan ? 0x3c3138 : fox ? 0xffac0d : pants[id]
  const sash = titan ? 0x522e26 : fox ? ink : belt[id]
  const shoe = titan ? flesh : fox ? 0xfc7d16 : boot[id]
  const glove = id === 5 ? red : id === 14 ? gold : titan && form === 2 ? 0xc3f7ff : flesh
  const exposed = [0, 2, 3, 7].includes(id) || titan
  const heavy = [5, 7, 9, 10, 14].includes(id) || titan
  const burly = heavy ? 1.2 : id === 4 || id === 12 || id === 13 ? 0.84 : 1
  return { flesh, top, bottom, sash, shoe, glove, exposed, heavy, burly, titan, fox }
}

// A set of horizontal profiles defines each body's silhouette. Interpolate
// between profiles and sculpt the surface so the deltoid, pectorals and
// abdominal wall share a smooth contour rather than intersecting primitives.
type Section = [y: number, width: number, depth: number, shift?: number]
const tau = Math.PI * 2
const ridge = (x: number, r: number) => Math.exp((-x * x) / (r * r))
const tint = (color: number, t: number) =>
  (Math.min(255, Math.floor((color >> 16) * t)) << 16) |
  (Math.min(255, Math.floor(((color >> 8) & 255) * t)) << 8) |
  Math.min(255, Math.floor((color & 255) * t))
function dimensions(rings: Section[], y: number) {
  let i = 1
  while (i < rings.length - 1 && y > rings[i][0]) i++
  const a = rings[i - 1],
    b = rings[i]
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])))
  return [a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t, (a[3] ?? 0) * (1 - t) + (b[3] ?? 0) * t]
}

function torso(m: Ink, id: number, color: number, muscles: boolean) {
  const sections: Section[] = [
    [0.04, 0.181, 0.145],
    [0.119, 0.161, 0.132],
    [0.217, 0.17, 0.139],
    [0.291, 0.189, 0.15],
    [0.36, 0.222, 0.159],
    [0.449, 0.258, 0.168],
    [0.519, 0.266, 0.16],
    [0.556, 0.241, 0.148],
    [0.591, 0.186, 0.126],
    [0.629, 0.102, 0.094],
  ]
  function point(u: number, y: number): Point {
    const [w, d] = dimensions(sections, y)
    const x = w * Math.sin(u),
      c = Math.cos(u),
      ax = Math.abs(x)
    let z = d * c
    const front = Math.max(0, c)
    if (muscles) {
      const pec = ridge(ax - 0.109, 0.123) * ridge(y - 0.443 - 0.047 * ax, 0.091)
      const sternum = ridge(x, 0.016) * ridge(y - 0.416, 0.145)
      const edge = ridge(y - 0.357 - 0.23 * ax, 0.019) * ridge(ax - 0.112, 0.109)
      const abdomen =
        ridge(ax - 0.062, 0.057) *
        (0.76 * ridge(y - 0.158, 0.032) + 0.92 * ridge(y - 0.228, 0.033) + ridge(y - 0.299, 0.036))
      const obliques = ridge(ax - 0.14, 0.045) * ridge(y - 0.251 - ax * 0.19, 0.112)
      const clavicle = ridge(y - 0.526 - ax * 0.241, 0.016) * ridge(ax - 0.105, 0.088)
      z +=
        front *
        (0.057 * pec - 0.019 * sternum - 0.011 * edge + 0.035 * abdomen + 0.019 * obliques + 0.014 * clavicle)
    } else {
      const fold = (offset: number) => ridge(y - offset - 0.063 * Math.sin(u * 1.56), 0.023)
      z += front * (0.017 * ridge(y - 0.444, 0.117) + 0.016 * fold(0.154) + 0.009 * fold(0.222))
    }
    return [x, y, z]
  }
  m.grid(color, muscles ? 34 : 19, muscles ? 32 : 24, (u, v) => point(u * tau, 0.04 + 0.589 * v))
  function front(x: number, y: number): Point {
    const [w] = dimensions(sections, y)
    const p = point(Math.asin(Math.min(0.99, Math.max(-0.99, x / w))), y)
    p[2] += 0.002
    return p
  }
  const shadow = tint(color, 0.71)
  if (muscles && id !== 3) {
    for (const s of [-1, 1]) {
      m.stripe(
        shadow,
        0.0034,
        front(s * 0.016, 0.378),
        front(s * 0.085, 0.365),
        front(s * 0.143, 0.38),
        front(s * 0.174, 0.406),
      )
      m.stripe(shadow, 0.0036, front(s * 0.03, 0.521), front(s * 0.094, 0.537), front(s * 0.145, 0.558))
      for (let i = 0; i < 3; i++)
        m.stripe(
          shadow,
          0.0026,
          front(s * 0.016, 0.13 + i * 0.07),
          front(s * 0.079, 0.128 + i * 0.07),
          front(s * 0.106, 0.14 + i * 0.07),
        )
    }
  }
  // Trace scars over the curved ribcage. Their mesh and the body use the
  // same surface function so they stay attached through a torso twist.
  if ([0, 2, 7].includes(id)) {
    for (const s of id === 2 ? [1] : [1, -1]) {
      const path: Point[] = []
      for (let i = 0; i <= 16; i++) {
        path.push(front(s * (i - 8) * 0.016, 0.427 + (i - 8) * 0.014))
      }
      m.stripe(id === 7 ? 0xb16148 : 0x9a3e36, id === 0 ? 0.012 : 0.008, ...path)
      if (id === 2)
        for (let i = 2; i <= 14; i += 2) {
          const [x, y] = path[i]
          m.stripe(0x8d413d, 0.003, front(x - 0.01, y + 0.009), front(x + 0.01, y - 0.009))
        }
    }
  }
  return front
}

export function trunk(id: number, form: number) {
  const { flesh, top, sash, bottom, exposed, titan, fox } = costume(id, form)
  const m = new Ink()
  m.body(bottom, [
    [-0.12, 0.049, 0.065],
    [-0.093, 0.135, 0.122],
    [-0.07, 0.213, 0.161],
    [0.04, 0.19, 0.144],
    [0.094, 0.171, 0.134],
  ])
  m.body(flesh, [
    [0.506, 0.141, 0.121],
    [0.621, 0.099, 0.102, 0.012],
    [0.667, 0.084, 0.091, 0.013],
    [0.756, 0.095, 0.098, 0.021],
  ])
  const base = exposed && id !== 3 ? flesh : top
  const muscular = exposed || [5, 10, 14].includes(id)
  const front = torso(m, id, base, muscular)
  const seam = tint(top, 0.67)
  if (!muscular) {
    for (const s of [-1, 1]) {
      m.stripe(
        seam,
        0.003,
        front(s * 0.161, 0.333),
        front(s * 0.154, 0.285),
        front(s * 0.144, 0.208),
        front(s * 0.145, 0.152),
      )
      m.stripe(seam, 0.005, front(s * 0.129, 0.241), front(s * 0.093, 0.203), front(s * 0.046, 0.186))
    }
  } else if (exposed && id !== 3) {
    for (const s of [-1, 1])
      m.stripe(
        tint(flesh, 0.8),
        0.004,
        [s * 0.074, 0.667, 0.061],
        [s * 0.048, 0.598, 0.121],
        [s * 0.037, 0.564, 0.147],
      )
  }
  const tied = [0, 2, 3, 7, 6, 8, 12].includes(id)
  // Sashes follow the waist flare. Offset creases gather toward the knot.
  m.grid(sash, 9, 24, (u, v) => {
    const a = u * tau
    const fold = tied ? 0.007 * Math.sin(13 * v + 2 * Math.cos(2 * a)) : 0
    const x = (0.233 - 0.043 * v + fold) * Math.sin(a)
    const z = (0.183 - 0.028 * v + fold) * Math.cos(a)
    return [x, -0.006 + v * 0.129 + (tied ? 0.012 * Math.sin(a) : 0), z]
  })
  for (const v of [0.04, 0.94]) {
    const path: Point[] = []
    for (let i = 0; i <= 24; i++) {
      const a = (i * tau) / 24
      path.push([
        (0.236 - 0.043 * v) * Math.sin(a),
        -0.006 + v * 0.129 + (tied ? 0.012 * Math.sin(a) : 0),
        (0.186 - 0.028 * v) * Math.cos(a),
      ])
    }
    m.stripe(tint(sash, 0.81), 0.006, ...path)
  }
  if (tied) {
    m.ball(sash, -0.076, 0.071, 0.165, 0.072, 0.049, 0.048)
    m.stripe(sash, 0.014, [-0.19, 0.084, 0.05], [0, 0.052, 0.176], [0.187, 0.054, 0.09])
    m.sweep(sash, [
      [-0.08, 0.072, 0.176, 0.043, 0.028],
      [-0.159, -0.024, 0.222, 0.047, 0.023],
      [-0.21, -0.187, 0.211, 0.036, 0.012],
      [-0.306, -0.248, 0.163, 0.007, 0.014],
    ])
  } else if (id !== 1 && !titan) {
    m.ball(id === 10 ? 0x34de6a : gold, 0, 0.063, 0.171, 0.071, 0.059, 0.028)
    m.ball(id === 5 ? ink : sash, 0, 0.067, 0.194, 0.043, 0.033, 0.018)
  }
  // Split coat tails, wide lapels and brass closures.
  if ([0, 2, 7, 8, 9, 10, 11, 12].includes(id) && !titan) {
    const trim = id === 7 ? gold : id === 12 ? purple : id === 8 ? ink : top
    for (const s of [-1, 1]) {
      m.sweep(
        top,
        [
          [s * 0.159, 0.089, 0.026, 0.061, 0.108],
          [s * 0.175, 0.204, 0.037, 0.062, 0.129],
          [s * 0.185, 0.341, 0.061, 0.069, 0.136],
          [s * 0.196, 0.524, 0.012, 0.096, 0.162],
          [s * 0.156, 0.579, 0.001, 0.097, 0.146],
          [s * 0.13, 0.602, 0.007, 0.063, 0.123],
        ],
        10,
        true,
      )
      m.stripe(
        trim,
        0.027,
        [s * 0.136, 0.119, 0.154],
        [s * 0.188, 0.372, 0.196],
        [s * 0.163, 0.526, 0.169],
        [s * 0.103, 0.603, 0.128],
      )
      m.stripe(
        tint(trim, 0.68),
        0.004,
        [s * 0.126, 0.116, 0.179],
        [s * 0.169, 0.362, 0.215],
        [s * 0.144, 0.517, 0.19],
        [s * 0.09, 0.599, 0.143],
      )
      if (id === 0 || id === 9 || id === 7 || id === 12) {
        for (let j = 0; j < 4; j++)
          m.ball(gold, s * (0.141 + 0.016 * j), 0.193 + j * 0.093, 0.191, 0.015, 0.018, 0.01, 6)
      }
      if (id === 2 || id === 8 || id === 12) {
        m.sweep(
          top,
          [
            [s * 0.263, -0.376, -0.213, 0.132, 0.116],
            [s * 0.214, -0.08, -0.085, 0.133, 0.108],
            [s * 0.151, 0.019, 0, 0.072, 0.144],
          ],
          8,
          true,
        )
      }
    }
  }
  if (id === 0) {
    for (const s of [-1, 1]) {
      m.sweep(
        red,
        [
          [s * 0.242, -0.134, -0.25, 0.065, 0.05],
          [s * 0.233, -0.128, -0.226, 0.143, 0.089],
          [s * 0.19, -0.065, -0.175, 0.133, 0.097],
          [s * 0.158, 0.051, -0.08, 0.123, 0.092],
          [s * 0.151, 0.113, -0.042, 0.078, 0.112],
        ],
        12,
        true,
      )
    }
  }
  if (titan) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        m.stripe(
          0x973430,
          0.008,
          front(s * (0.201 - 0.011 * i), 0.376 - 0.041 * i),
          front(s * (0.151 - 0.007 * i), 0.342 - 0.042 * i),
          front(s * 0.118, 0.321 - 0.042 * i),
        )
      }
    }
  }
  if (id === 1 || id === 4 || id === 12 || id === 15 || id === 9 || (id === 11 && !titan)) {
    const cuff = id === 12 ? 0xefe1bf : id === 15 ? red : id === 11 ? 0x24462c : id === 1 ? ink : top
    if (id === 1) {
      // Paired orange panels over a ribbed centre zipper.
      for (const s of [-1, 1]) {
        const edge = (i: number, j: number): Point => {
          const t = i / 12,
            w = t < 0.61 ? 0.131 : (0.131 * (1 - t)) / 0.39
          const [x, y, z] = front((s * w * j) / 4, 0.115 + 0.325 * t)
          return [x, y, z + 0.014]
        }
        for (let i = 0; i < 12; i++)
          for (let j = 0; j < 4; j++) {
            const quad = [edge(i, j), edge(i, j + 1), edge(i + 1, j + 1), edge(i + 1, j)]
            m.panel(fox ? ink : orange, ...(s < 0 ? quad.reverse() : quad))
          }
      }
      m.ball(steel, 0.004, 0.523, 0.184, 0.015, 0.034, 0.011, 8)
      if (form === 1) {
        // Sage Mode's strapped scroll sits behind both shoulders.
        m.stripe(0x962c33, 0.101, [-0.337, 0.418, -0.278], [0.339, 0.418, -0.278])
        for (const s of [-1, 1]) {
          m.stripe(ink, 0.105, [s * 0.356, 0.418, -0.278], [s * 0.314, 0.418, -0.278])
          m.stripe(0xf6d7ae, 0.074, [s * 0.357, 0.418, -0.278], [s * 0.369, 0.418, -0.278])
        }
      }
    }
    m.stripe(id === 1 ? steel : ink, 0.012, [0, 0.11, 0.173], [0.01, 0.479, 0.19], [0.02, 0.591, 0.14])
    m.body(
      cuff,
      [
        [0.55, 0.185, 0.166],
        [0.605, 0.212, 0.192],
        [0.674, 0.212, 0.202],
        [0.697, 0.196, 0.184],
      ],
      14,
    )
    for (const y of [0.602, 0.673]) {
      const path: Point[] = []
      for (let i = -8; i <= 8; i++)
        path.push([
          0.212 * Math.sin(i * 0.19),
          y + 0.009 * Math.sin(i * 0.47),
          (y < 0.62 ? 0.195 : 0.204) * Math.cos(i * 0.19),
        ])
      m.stripe(tint(cuff, 0.69), 0.005, ...path)
    }
    if (id === 15 || id === 12)
      m.stripe(
        cuff,
        0.043,
        [-0.18, 0.627, 0.086],
        [-0.087, 0.583, 0.174],
        [0.087, 0.612, 0.174],
        [0.171, 0.662, 0.118],
      )
    if (id === 4 || id === 15) m.ball(gold, -0.051, 0.594, 0.189, 0.025, 0.024, 0.017)
    if (id === 1 && fox)
      for (let i = -2; i <= 2; i++) m.ball(ink, 0.07 * i, 0.559, 0.183 - 0.014 * i * i, 0.021)
    if (id === 9)
      for (let j = 0; j < 8; j++)
        m.ball(gold, -0.22 + 0.011 * j, 0.578 - 0.042 * j, 0.183, 0.026, 0.044, j % 2 ? 0.01 : 0.02)
    if (id === 11) {
      for (const s of [-1, 1]) {
        m.stripe(
          0x362627,
          0.016,
          [s * 0.182, 0.566, 0.134],
          [s * 0.113, 0.442, 0.179],
          [0, 0.279, 0.183],
          [-s * 0.127, 0.106, 0.151],
        )
        m.ball(steel, s * 0.069, 0.374, 0.189, 0.023, 0.029, 0.012, 8)
      }
    }
  }
  if (id === 3 || id === 6 || id === 8 || id === 13 || id === 16) {
    const fill = id === 3 ? blue : id === 8 ? ink : snow
    // Tailored diagonal collars follow the ribcage, continuing to the nape.
    function vee(c: number, tip: number, spread: number, raise: number) {
      for (const s of [-1, 1]) {
        const edge = (i: number, j: number): Point => {
          const t = i / 10
          const y = tip + (0.628 - tip) * t
          const w = spread * (t < 0.76 ? t / 0.76 : 1 - (t - 0.76) * 1.62)
          const [x, h, z] = front((s * w * j) / 4, y)
          return [x, h, z + raise]
        }
        for (let i = 0; i < 10; i++)
          for (let j = 0; j < 4; j++) {
            const quad = [edge(i, j), edge(i, j + 1), edge(i + 1, j + 1), edge(i + 1, j)]
            m.panel(c, ...(s < 0 ? quad.reverse() : quad))
          }
      }
    }
    vee(fill, id === 3 ? 0.36 : 0.287, 0.151, 0.009)
    vee(flesh, 0.447, 0.111, 0.016)
    for (const s of [-1, 1]) {
      const band = [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const [x, y, z] = front(s * t * 0.152, (id === 3 ? 0.358 : 0.288) + (id === 3 ? 0.199 : 0.254) * t)
        return [x, y, z + 0.011] as Point
      })
      m.stripe(tint(fill, 0.76), 0.012, ...band, [s * 0.098, 0.591, 0.118])
    }
    if (id === 3 || id === 16) {
      m.ball(ink, -0.15, 0.442, 0.203, 0.063, 0.063, 0.019, 16)
      m.ball(snow, -0.15, 0.442, 0.207, 0.056, 0.056, 0.019, 16)
      // Brush strokes of the small gi patch.
      for (const [x, y, dx, dy] of [
        [-0.033, 0.028, 0.019, 0.001],
        [-0.025, 0.02, -0.008, -0.032],
        [-0.023, 0.014, 0.012, 0.001],
        [-0.021, -0.004, 0.012, 0.001],
        [-0.006, 0.031, 0.034, 0],
        [0.011, 0.031, -0.004, -0.032],
        [-0.006, 0.015, 0.028, 0],
        [0.022, 0.015, 0, -0.016],
        [-0.011, -0.003, 0.045, 0],
        [-0.007, -0.011, 0, -0.022],
        [-0.007, -0.011, 0.032, 0],
        [0.025, -0.011, 0, -0.022],
        [-0.007, -0.033, 0.032, 0],
      ])
        m.stripe(ink, 0.0034, [-0.15 + x, 0.442 + y, 0.226], [-0.15 + x + dx, 0.442 + y + dy, 0.226])
    }
    if (id === 13)
      m.sweep(
        red,
        [
          [0, 0.298, 0.191, 0.025],
          [0, 0.36, 0.197, 0.043],
          [0, 0.529, 0.19, 0.018],
          [0, 0.556, 0.18, 0.042],
        ],
        5,
      )
    if (id === 8 && form === 2) m.ball(0xa35cff, 0, 0.432, 0.209, 0.064)
  }
  if (id === 5) {
    m.body(snow, [
      [0.555, 0.212, 0.156],
      [0.632, 0.161, 0.138],
      [0.658, 0.125, 0.134],
    ])
    for (const s of [-1, 1]) m.ball(steel, s * 0.182, 0.559, 0.116, 0.059, 0.061, 0.037)
    m.stripe(ink, 0.01, [0, 0.352, 0.181], [0, 0.539, 0.19], [0, 0.607, 0.149])
  }
  if (id === 7) {
    for (const s of [-1, 1]) {
      m.ball(gold, s * 0.286, 0.556, 0.02, 0.133, 0.067, 0.182)
      for (let j = -3; j <= 3; j++)
        m.stripe(
          gold,
          0.018,
          [s * (0.418 - 0.012 * j * j), 0.56, 0.049 * j],
          [s * (0.451 - 0.012 * j * j), 0.431, 0.05 * j],
        )
    }
  }
  if (id === 14)
    for (const s of [-1, 1]) {
      m.stripe(snow, 0.053, [s * 0.273, 0.541, 0.112], [s * 0.156, 0.421, 0.212], [0, 0.332, 0.208])
      m.stripe(red, 0.03, [s * 0.272, 0.558, 0.122], [s * 0.157, 0.465, 0.23], [0, 0.376, 0.217])
      m.stripe(snow, 0.028, [s * 0.226, 0.326, 0.118], [0, 0.174, 0.182])
    }
  if (id === 2 || id === 6 || id === 12) {
    for (let i = 0; i < (id === 2 ? 3 : 1); i++) {
      const color = i === 0 ? ink : i === 1 ? 0x862038 : snow
      const y = 0.05 * i
      m.stripe(
        color,
        0.024,
        [0.217, -0.234 + y, -0.829],
        [0.249, 0.034 + y, 0.084],
        [0.246, 0.094 + y, 0.227],
      )
      m.stripe(gold, 0.041, [0.247, 0.096 + y, 0.229], [0.247, 0.107 + y, 0.265])
    }
  }
  return m
}

export function cloak(id: number, form: number) {
  const m = new Ink()
  const { top } = costume(id, form)
  const long = [5, 7, 1, 9, 13].includes(id)
  if (id === 13) {
    // Darkness peels off his shoulders into torn, pointed wings.
    for (const s of [-1, 1]) {
      m.sweep(0x31204a, [
        [0, 0, 0, 0.092],
        [s * 0.384, 0.183, -0.19, 0.099],
        [s * 0.605, 0.258, -0.412, 0.071],
        [s * 0.839, 0.465, -0.628, 0],
      ])
      for (let j = 0; j < 5; j++) {
        const x = 0.11 * j + 0.113
        m.sweep(j % 2 ? 0x372062 : 0x27103f, [
          [s * x, x * 0.37, -x * 0.57, 0.102],
          [s * (x + 0.123), -0.228 + x * 0.48, -x * 0.64 - 0.237, 0.113],
          [s * (x + 0.24), -0.71 + x * 0.897, -x * 0.849 - 0.6, 0],
        ])
      }
    }
    return m
  }
  const coat = id === 5 ? snow : id === 11 ? 0x335132 : id === 6 ? ink : top
  const len = long ? 1.22 : 0.81
  function fold(f: number, fall: number, side: number): Point {
    const s = 2 * f - 1
    const fan = long ? 0.32 : 0.218
    const ripple = Math.sin(f * tau * 3.5 + 1.7 * fall)
    const hem = len * (0.944 + 0.076 * Math.sin(s * 3) - 0.092 * s * s - 0.029 * Math.cos(f * 3 * tau))
    return [
      s * (0.278 + fan * fall) + fall * 0.048 * Math.sin(fall * 4),
      0.016 - fall * hem,
      -0.052 -
        0.428 * fall +
        0.021 * s * s +
        0.088 * Math.sin(f * tau * 1.5) * fall +
        ripple * (0.02 + 0.019 * fall) +
        side * 0.006,
    ]
  }
  // Continue the folds from the outer face across the edge onto the lining.
  m.grid(coat, 11, 66, (u, v) => {
    const column = Math.round(u * 66)
    return column < 33 ? fold(column / 32, 1 - v, 1) : fold((65 - column) / 32, 1 - v, -1)
  })
  const binding = id === 7 ? red : tint(coat, 0.73)
  for (const f of [0, 1]) {
    const path = Array.from({ length: 12 }, (_, i) => fold(f, i / 11, 0))
    m.stripe(binding, id === 7 ? 0.018 : 0.008, ...path)
  }
  for (let i = 0; i < 32; i++) {
    const a = i / 32,
      b = (i + 1) / 32
    if (id === 1) m.panel(ink, fold(a, 1, -2), fold(a + 0.015625, i % 2 ? 0.94 : 0.76, -2), fold(b, 1, -2))
    m.stripe(binding, 0.007, fold(a, 1, 0), fold(b, 1, 0))
  }
  return m
}

// Local +Y follows each limb from the proximal joint; -X leads on a
// straight hanging leg. Pinch folds toward cuffs as the cloth gathers.
function shape(
  m: Ink,
  color: number,
  profile: Section[],
  sculpt: (a: number, y: number) => number,
  rows = 17,
) {
  m.grid(color, rows, 16, (u, v) => {
    const y = profile[0][0] * (1 - v) + profile[profile.length - 1][0] * v
    const [w, d, x] = dimensions(profile, y)
    const a = tau * u
    const gain = 1 + sculpt(a, y)
    return [x + Math.sin(a) * w * gain, y, Math.cos(a) * d * gain]
  })
}

function wrinkles(a: number, y: number, center: number) {
  const crease = y - center + 0.019 * Math.sin(2 * a + 0.5) + 0.011 * Math.cos(3 * a - 1)
  return 0.084 * ridge(crease, 0.016) - 0.065 * ridge(crease + 0.024, 0.013)
}

export function limb(
  id: number,
  form: number,
  part: 'bicep' | 'forearm' | 'thigh' | 'shin' | 'boot' | 'hand',
  side = -1,
) {
  const { flesh, top, bottom, shoe, glove, titan, fox } = costume(id, form)
  const m = new Ink()
  const sleeves = [0, 3, 12, 13, 16].includes(id)
  const robe = id === 6 || id === 8
  const exposed = sleeves || robe || id === 7 || titan
  const wrap =
    id === 3 ? blue : id === 2 ? ink : id === 10 ? 0x157346 : id === 0 ? 0xa93728 : id === 16 ? snow : 0
  const trim = tint(top, 0.64)
  const muscular = [2, 3, 5, 7, 9, 10, 14].includes(id) || titan
  const bracer = id === 5 || id === 14
  const strap = (color: number, y: number, radius: number, length: number, taper = 0) => {
    m.body(
      color,
      [
        [y - 0.004, radius - 0.009, radius - 0.009],
        [y, radius, radius],
        [y + length, radius - taper, radius - taper],
        [y + length + 0.004, radius - taper - 0.009, radius - taper - 0.009],
      ],
      16,
    )
  }
  if (part === 'bicep') {
    const base = titan || sleeves ? flesh : top
    // Round shoulder cap, triceps peak nearer the back of the arm,
    // biceps peak lower on the front, and a narrow inner elbow.
    shape(
      m,
      base,
      [
        [-0.098, 0.002, 0.002],
        [-0.085, 0.048, 0.046],
        [-0.062, 0.084, 0.074],
        [-0.026, 0.102, 0.1],
        [0.014, 0.109, 0.106],
        [0.057, 0.105, 0.101],
        [0.101, 0.09, 0.09],
        [0.137, 0.087, 0.084],
        [0.198, 0.091, 0.085],
        [0.241, 0.085, 0.081],
        [0.298, 0.074, 0.069],
        [0.335, 0.071, 0.066],
        [0.374, 0.057, 0.053],
        [0.39, 0.005, 0.004],
      ],
      (a, y) => {
        const lead = Math.sin(a)
        const deltoid = 0.095 * ridge(y - 0.024, 0.078)
        const biceps = 0.162 * ridge(y - 0.189 - 0.035 * lead, 0.076) * Math.max(0, -lead)
        const triceps = 0.075 * ridge(y - 0.155, 0.104) * Math.max(0, lead)
        const twine = 0.039 * Math.cos(3 * a + 9 * y) * ridge(y - 0.191, 0.134)
        if (sleeves && y < 0.131) return -0.09
        return muscular
          ? deltoid + biceps + triceps + twine
          : wrinkles(a, y, 0.22) + wrinkles(a + 0.9, y, 0.29)
      },
      22,
    )
    if (sleeves || robe) {
      const color = id === 13 ? snow : top
      const end = robe ? 0.356 : id === 0 ? 0.177 : 0.132
      shape(
        m,
        color,
        [
          [-0.114, 0.006, 0.006],
          [-0.092, 0.076, 0.079],
          [-0.051, 0.111, 0.101],
          [0.017, 0.131, 0.124],
          [0.076, 0.121, 0.123],
          [end, robe ? 0.161 : 0.113, robe ? 0.15 : 0.118],
        ],
        (a, y) => wrinkles(a, y, end - 0.052) + 0.05 * Math.sin(a * 5 + y * 17),
        14,
      )
      strap(tint(color, 0.76), end - 0.009, robe ? 0.163 : 0.121, 0.012)
      if (id === 3 || id === 13) strap(id === 3 ? blue : snow, end, 0.113, 0.041, 0.003)
    }
    if (id === 14) {
      strap(snow, 0.052, 0.123, 0.069, 0.011)
      strap(red, 0.068, 0.126, 0.037, 0.008)
    }
    if (id === 1 && !fox && side < 0) {
      // Leaf shinobi's upper-arm spiral patch
      strap(ink, 0.138, 0.101, 0.074)
      strap(steel, 0.149, 0.104, 0.03)
      m.ball(0xa52837, 0, 0.174, 0.102, 0.041, 0.042, 0.008, 12)
      m.stripe(
        ink,
        0.004,
        [-0.02, 0.149, 0.112],
        [0.014, 0.15, 0.112],
        [0.027, 0.176, 0.112],
        [0.009, 0.196, 0.112],
        [-0.013, 0.19, 0.112],
        [-0.012, 0.173, 0.112],
        [0.004, 0.17, 0.112],
      )
    }
    if (id === 11 && !titan) {
      const z = -side * 0.103
      m.panel(
        0x474756,
        [-0.058, 0.074, z],
        [0.063, 0.074, z],
        [0.039, 0.168, z],
        [0, 0.199, z],
        [-0.048, 0.166, z],
      )
      for (const s of [-1, 1]) {
        m.panel(
          s < 0 ? snow : blue,
          [s * 0.044, 0.092, z - side * 0.003],
          [s * 0.04, 0.143, z - side * 0.003],
          [0, 0.176, z - side * 0.003],
          [0, 0.131, z - side * 0.003],
        )
      }
    }
  } else if (part === 'forearm') {
    const base = titan ? glove : exposed ? flesh : top
    shape(
      m,
      base,
      [
        [-0.071, 0.007, 0.004],
        [-0.048, 0.055, 0.051],
        [-0.016, 0.071, 0.067],
        [0.044, 0.083, 0.08],
        [0.093, 0.086, 0.082],
        [0.145, 0.081, 0.077],
        [0.213, 0.066, 0.065],
        [0.285, 0.055, 0.052],
        [0.325, 0.055, 0.054],
        [0.35, 0.048, 0.039],
        [0.369, 0.008, 0.006],
      ],
      (a, y) => {
        const ridgeLine = Math.sin(a * 3 - 7 * y)
        return (
          (muscular ? 0.079 : 0.046) * ridgeLine * ridge(y - 0.13, 0.125) +
          (exposed ? 0.075 * ridge(y - 0.086, 0.065) : wrinkles(a, y, 0.113) + wrinkles(a, y, 0.253))
        )
      },
      20,
    )
    if (!exposed && !bracer) {
      strap(trim, 0.276, 0.067, 0.04, 0.006)
      strap(tint(top, 1.29), 0.281, 0.069, 0.008)
    }
    if (bracer) {
      shape(
        m,
        glove,
        [
          [0.056, 0.111, 0.114],
          [0.075, 0.115, 0.117],
          [0.121, 0.103, 0.105],
          [0.224, 0.083, 0.084],
          [0.29, 0.064, 0.069],
          [0.332, 0.066, 0.066],
        ],
        (a, y) => wrinkles(a, y, 0.251) + 0.047 * Math.cos(5 * a + y * 16),
        13,
      )
      strap(tint(glove, 0.7), 0.056, 0.119, 0.019)
      strap(tint(glove, 0.77), 0.287, 0.074, 0.012)
    }
    if (wrap) {
      strap(wrap, 0.177, 0.086, 0.095, 0.018)
      for (let j = 0; j < 3; j++) strap(tint(wrap, 1.26), 0.185 + j * 0.031, 0.088 - j * 0.006, 0.01, 0.002)
    }
    if (id === 14 || id === 10) {
      strap(gold, 0.149, 0.111, 0.043, 0.012)
      strap(tint(gold, 0.69), 0.184, 0.106, 0.008)
    }
    if (titan || id === 3 || id === 7) {
      m.stripe(
        tint(base, 0.8),
        0.003,
        [-0.039, 0.048, 0.078],
        [-0.048, 0.122, 0.063],
        [-0.034, 0.18, 0.061],
        [-0.015, 0.242, 0.056],
      )
    }
  } else if (part === 'hand') {
    fist(m, glove, bracer, side)
  } else if (part === 'thigh') {
    const loose = [0, 3, 6, 8, 9, 10, 13, 15].includes(id)
    const tight = [5, 11, 14].includes(id)
    const high = loose ? 0.135 : 0.116
    const low = loose ? 0.127 : 0.091
    const hem = id === 0 ? 0.377 : loose ? 0.445 : 0.458
    shape(
      m,
      bottom,
      [
        [-0.079, 0.006, 0.006],
        [-0.048, 0.059, 0.067],
        [-0.024, 0.077, 0.084],
        [0.018, 0.103, 0.11],
        [0.077, high, high + 0.006],
        [0.149, high, high + 0.013, -0.008],
        [0.259, low + 0.01, low + 0.015, -0.011],
        [0.328, low, low + 0.01, -0.009],
        [hem, loose ? low : low - 0.014, loose ? low : low - 0.012],
      ],
      (a, y) => {
        const quad = 0.099 * ridge(y - 0.19, 0.127) * Math.cos(3 * a - 5 * y)
        const knee = 0.085 * ridge(y - 0.316 - 0.05 * Math.cos(a), 0.066)
        const folds = wrinkles(a, y, 0.094) + wrinkles(a + 1.1, y, 0.144) + wrinkles(a, y, 0.32)
        if (y < 0.045) return -0.099
        if (id === 0 && y > 0.322) return -0.26
        if ((id === 1 && !fox && side > 0) || (id === 11 && !titan)) {
          if (y > 0.116 && y < 0.211) return -0.13
        }
        if (y > 0.39) return -0.18
        return tight ? quad + knee : folds + 0.059 * Math.sin(6 * a + y * 11)
      },
      22,
    )
    if (id === 0) {
      m.body(
        flesh,
        [
          [0.359, 0.095, 0.09],
          [0.439, 0.081, 0.081],
        ],
        16,
      )
      shape(
        m,
        snow,
        [
          [0.323, 0.126, 0.122],
          [0.345, 0.136, 0.141],
          [0.39, 0.136, 0.133],
          [0.41, 0.108, 0.112],
        ],
        (a, y) => 0.038 * Math.cos(8 * a + y * 14),
        6,
      )
      strap(0xc4c0c9, 0.34, 0.14, 0.008)
      m.stripe(
        0x194480,
        0.005,
        [0, 0.082, -side * 0.145],
        [0.014, 0.22, -side * 0.148],
        [0.03, 0.318, -side * 0.133],
      )
    }
    if ((id === 1 && !fox && side > 0) || (id === 11 && !titan)) {
      strap(id === 1 ? snow : 0x503025, 0.118, 0.133, 0.082, 0.001)
      strap(id === 1 ? ink : 0x251b1e, 0.133, 0.135, 0.02)
      strap(tint(bottom, 0.48), 0.193, 0.133, 0.011)
      if (id === 11) {
        const z = -side * 0.132
        m.stripe(0x412828, 0.017, [-0.06, -0.008, z], [0.062, 0.169, z], [0.073, 0.281, z * 0.87])
        strap(0x45281a, 0.273, 0.115, 0.026)
        m.ball(steel, 0.016, 0.159, z, 0.034, 0.022, 0.01, 8)
      }
    }
    if (id === 14) strap(red, 0.183, 0.134, 0.044, 0.006)
  } else if (part === 'shin') {
    const openLeg = id === 0 || titan
    const loose = [1, 3, 6, 8, 9, 10, 13, 15].includes(id)
    const broad = loose ? 0.117 : 0.092
    const tallBoot = [1, 3, 5, 7, 10, 11, 12, 14].includes(id) && !titan
    const color = openLeg ? flesh : bottom
    shape(
      m,
      color,
      [
        [-0.085, 0.006, 0.004],
        [-0.065, 0.059, 0.06],
        [-0.031, 0.08, 0.083],
        [0.009, loose ? 0.105 : 0.087, loose ? 0.106 : 0.084],
        [0.059, broad - 0.006, broad - 0.013],
        [0.114, broad, broad, 0.009],
        [0.168, broad, broad - 0.005, 0.016],
        [0.226, broad - 0.013, broad - 0.015, 0.01],
        [0.279, loose ? 0.105 : 0.065, loose ? 0.102 : 0.065, 0.004],
        [0.322, loose ? 0.094 : 0.054, loose ? 0.09 : 0.058],
        [0.354, 0.062, 0.059],
        [0.403, 0.051, 0.053],
        [0.433, 0.053, 0.054],
        [0.465, 0.044, 0.043],
      ],
      (a, y) => {
        const calf = 0.091 * ridge(y - 0.16 - 0.029 * Math.cos(a), 0.064) * Math.max(0, Math.sin(a) + 0.43)
        const knee = 0.125 * ridge(y, 0.044) * Math.max(0, -Math.sin(a))
        if (tallBoot && y > (id === 1 ? 0.28 : 0.134)) return -0.42
        return loose
          ? wrinkles(a, y, 0.056) +
              wrinkles(a, y, 0.19) +
              wrinkles(a + 0.3, y, 0.258) +
              0.055 * Math.cos(6 * a - y * 7)
          : calf + knee
      },
      23,
    )
    if (tallBoot) {
      const start = id === 1 ? 0.279 : 0.131
      const width = id === 1 ? 0.112 : id === 3 || id === 10 ? 0.132 : 0.115
      shape(
        m,
        shoe,
        [
          [start, width, width],
          [start + 0.033, width - 0.006, width - 0.006],
          [0.366, 0.081, 0.084],
          [0.421, 0.073, 0.078],
          [0.465, 0.079, 0.081],
        ],
        (a, y) => wrinkles(a, y, 0.386) + 0.025 * Math.cos(5 * a),
        12,
      )
      strap(id === 3 ? gold : id === 14 ? blue : tint(shoe, 1.27), start, width + 0.005, 0.028, 0.006)
      strap(tint(shoe, 0.74), 0.392, 0.087, 0.023, 0.002)
      if (id === 3 || id === 11 || id === 14) {
        for (const s of [-1, 1])
          m.stripe(
            id === 3 ? red : tint(shoe, 0.62),
            0.008,
            [-0.053, 0.166, s * 0.112],
            [-0.039, 0.278, s * 0.095],
            [-0.024, 0.421, s * 0.079],
          )
      }
    }
  } else {
    footwear(m, id, side, flesh, shoe, titan, fox)
  }
  return m
}

// The hand origin lies on the wrist. Each finger curls around the grip;
// the thumb opposes the first two fingertips, on the inside of the fist.
function fist(m: Ink, c: number, gloved: boolean, side: number) {
  const shade = tint(c, gloved ? 0.58 : 0.68)
  const nail = tint(c, 1.11)
  const edge = gloved ? 1.08 : 1
  const z = -side
  // Profile is (distance from wrist, half-height, half-width, rise).
  const palm: Section[] = [
    [-0.05, 0.013, 0.025],
    [-0.025, 0.047, 0.055],
    [0.003, 0.052, 0.06],
    [0.031, 0.053, 0.069, 0.007],
    [0.062, 0.05, 0.077, 0.012],
    [0.089, 0.041, 0.078, 0.015],
    [0.101, 0.021, 0.062, 0.015],
    [0.11, 0.001, 0.002, 0.014],
  ]
  m.ball(c, 0.073, 0.002, z * 0.055, 0.043, 0.049, 0.027, 10)
  m.ball(c, 0.052, -0.014, -z * 0.044, 0.041, 0.032, 0.026, 8)
  m.grid(c, 10, 14, (u, v) => {
    const x = v * 0.16 - 0.05
    const [h, w, y] = dimensions(palm, x)
    return [x * edge, (y + Math.cos(tau * u) * h) * edge, Math.sin(tau * u) * w * edge]
  })
  for (let i = 0; i < 4; i++) {
    const offset = (1.5 - i) * 0.039 * z
    const x = 0.124 - 0.006 * Math.abs(i - 1) - 0.008 * Math.max(i - 2, 0)
    const r = (i === 3 ? 0.019 : 0.021) * edge
    m.sweep(
      c,
      [
        [0.044, 0.023, offset * 0.78, 0.015],
        [0.078, 0.041, offset, 0.024],
        [x - 0.011, 0.041, offset, 0.024],
        [x + 0.002, 0.027, offset, r + 0.003],
        [x + 0.003, 0.004, offset, r],
        [x, -0.028, offset, r],
        [x - 0.011, -0.049, offset, r],
        [x - 0.032, -0.057, offset, r],
        [x - 0.05, -0.043, offset, 0.016],
        [x - 0.061, -0.02, offset, 0.008],
      ],
      8,
    )
    if (i !== 3) {
      const gap = offset - 0.019 * z
      m.stripe(
        shade,
        0.0028,
        [x - 0.008, 0.051, gap],
        [x + 0.013, 0.027, gap],
        [x + 0.011, -0.029, gap],
        [x - 0.009, -0.05, gap],
      )
    }
    if (!gloved)
      m.stripe(
        shade,
        0.0026,
        [x + 0.02, 0.006, offset - 0.009],
        [x + 0.023, 0.004, offset],
        [x + 0.02, 0.006, offset + 0.009],
      )
  }
  m.sweep(
    c,
    [
      [-0.014, 0.005, z * 0.028, 0.027],
      [0.011, 0.005, z * 0.053, 0.034],
      [0.046, -0.007, z * 0.074, 0.037],
      [0.064, -0.032, z * 0.077, 0.033],
      [0.082, -0.052, z * 0.06, 0.03],
      [0.087, -0.069, z * 0.033, 0.026],
      [0.091, -0.07, z * 0.014, 0.018],
      [0.092, -0.068, z * 0.008, 0.004],
    ],
    10,
  )
  m.stripe(
    shade,
    0.003,
    [0.008, 0.029, 0.072 * z],
    [0.032, 0.009, 0.092 * z],
    [0.058, -0.016, 0.091 * z],
    [0.069, -0.03, 0.083 * z],
  )
  if (!gloved) m.stripe(nail, 0.007, [0.076, -0.089, z * 0.045], [0.086, -0.093, z * 0.026])
  else m.stripe(shade, 0.005, [0.009, 0.044, 0.055 * z], [0.045, 0.048, 0.061 * z], [0.089, 0.046, 0.073 * z])
}

function footwear(
  m: Ink,
  id: number,
  side: number,
  flesh: number,
  shoe: number,
  titan: boolean,
  fox: boolean,
) {
  const bare = id === 0 || titan
  const sandal = id === 1 && !fox
  const wrap = [6, 8].includes(id)
  const sole = id === 0 ? 0x9d6436 : id === 3 ? gold : tint(shoe, 0.42)
  const upper = bare ? flesh : shoe
  // A flat sole meets the ground exactly .115 below the ankle anchor;
  // the arch rises behind the ball of the foot.
  function last(c: number, sections: Section[], steps: number, soleLayer = false) {
    const a = sections[0][0],
      b = sections[sections.length - 1][0]
    m.grid(c, steps, 16, (u, v) => {
      const x = a + (b - a) * v
      const [height, width, bottom = 0] = dimensions(sections, x)
      const h = Math.cos(u * tau)
      const arch = soleLayer ? 0.008 * ridge(x - 0.042, 0.034) : 0
      const y = bottom + arch + (height * Math.max(0, h + 0.51)) / 1.51
      const z = width * Math.sin(u * tau) * (1 - 0.11 * h)
      return [x, y, z]
    })
  }
  if (!titan) {
    const toe = id === 10 ? 0.257 : 0.228
    last(
      sole,
      [
        [-0.092, 0.002, 0.002, -0.093],
        [-0.079, 0.034, 0.051, -0.115],
        [-0.048, 0.035, 0.071, -0.115],
        [0.038, 0.036, 0.066, -0.115],
        [0.102, 0.034, 0.081, -0.115],
        [0.151, 0.033, 0.086, -0.115],
        [0.194, 0.033, 0.074, -0.114],
        [toe - 0.008, 0.027, 0.044, -0.104],
        [toe, 0.001, 0.002, -0.085],
      ],
      20,
      true,
    )
    for (const s of [-1, 1]) {
      m.stripe(
        tint(sole, 1.45),
        0.003,
        [-0.069, -0.093, s * 0.059],
        [-0.036, -0.093, s * 0.071],
        [0.026, -0.09, s * 0.067],
        [0.112, -0.093, s * 0.084],
        [0.163, -0.092, s * 0.085],
        [0.205, -0.087, s * 0.065],
      )
    }
  }
  const flat = titan ? -0.115 : -0.088
  last(
    upper,
    [
      [-0.082, 0.003, 0.003, -0.024],
      [-0.068, 0.119, 0.052, flat],
      [-0.042, 0.155, 0.069, flat],
      [0.003, 0.152, 0.067, flat],
      [0.041, 0.136, 0.064, flat + 0.003],
      [0.073, 0.11, 0.069, flat],
      [0.113, 0.084, 0.076, flat],
      [0.143, 0.073, 0.082, flat],
      [bare || sandal ? 0.169 : 0.186, 0.06, 0.076, flat + 0.002],
      [bare || sandal ? 0.177 : 0.214, 0.041, 0.049, flat + 0.01],
      [bare || sandal ? 0.18 : 0.223, 0.002, 0.002, flat + 0.023],
    ],
    22,
  )
  if (bare || sandal) {
    for (let i = 0; i < 5; i++) {
      const x = 0.188 - 0.002 * i * i
      const z = -side * (0.052 - 0.027 * i)
      m.ball(flesh, x, flat + 0.023, z, 0.035 - 0.003 * i, 0.022 - 0.001 * i, 0.018 - 0.001 * i, 8)
      m.stripe(
        tint(flesh, 1.13),
        0.004,
        [x + 0.014, flat + 0.041 - 0.001 * i, z - 0.007],
        [x + 0.014, flat + 0.041 - 0.001 * i, z + 0.007],
      )
    }
  }
  if (titan) return
  if (id === 0 || wrap) {
    for (const s of [-1, 1]) {
      m.stripe(
        id === 0 ? ink : 0x272031,
        0.012,
        [0.196, -0.063, -side * 0.034],
        [0.155, -0.012, -side * 0.027],
        [0.131, -0.005, s * 0.038],
        [0.099, -0.021, s * 0.071],
        [0.063, -0.077, s * 0.073],
      )
    }
    return
  }
  const trim = id === 3 ? red : id === 14 ? 0xb46122 : tint(shoe, 0.65)
  for (const s of [-1, 1]) {
    m.stripe(
      trim,
      0.006,
      [-0.058, -0.059, s * 0.061],
      [-0.026, 0.028, s * 0.068],
      [0.012, 0.048, s * 0.057],
      [0.077, 0.011, s * 0.048],
      [0.117, -0.034, s * 0.069],
      [0.121, -0.076, s * 0.08],
    )
    m.stripe(
      tint(shoe, 1.33),
      0.004,
      [-0.023, 0.046, s * 0.056],
      [0.04, 0.041, s * 0.051],
      [0.096, -0.005, s * 0.047],
    )
  }
  if (id === 1 || id === 9 || id === 15 || id === 13) {
    const lace = id === 15 ? ink : tint(shoe, 1.56)
    for (let i = 0; i < 4; i++) {
      const x = 0.054 + 0.017 * i,
        y = 0.059 - 0.015 * i
      m.stripe(lace, 0.005, [x, y - 0.032, -0.044], [x + 0.009, y - 0.011, 0], [x, y - 0.032, 0.044])
    }
  }
  if (sandal)
    m.stripe(
      ink,
      0.007,
      [0.148, -0.075, 0.081],
      [0.146, -0.021, 0.063],
      [0.149, -0.009, 0],
      [0.146, -0.021, -0.063],
      [0.148, -0.075, -0.081],
    )
  if (id === 3)
    m.stripe(red, 0.008, [0.013, 0.063, 0], [0.096, 0.015, 0], [0.184, -0.019, 0], [0.219, -0.059, 0])
}

export function weapon(id: number) {
  const m = new Ink()
  const len = id === 6 ? 1.23 : id === 13 ? 0.58 : 1.02
  if (id === 7) {
    m.stripe(0x6f2f24, 0.031, [0, -0.937, 0], [0, 1.03, 0])
    m.sweep(gold, [
      [0, 0.905, 0, 0.052],
      [0, 0.978, 0, 0.046],
    ])
    m.sweep(
      snow,
      [
        [0, 0.977, 0, 0.042, 0.023],
        [0.074, 1.248, 0, 0.093, 0.029],
        [0.106, 1.428, 0, 0.071, 0.022],
        [0.065, 1.693, 0, 0, 0],
      ],
      6,
    )
  } else {
    m.stripe(id === 2 ? 0x743263 : ink, 0.035, [0, -0.21, 0], [0, 0.184, 0])
    for (let j = -3; j <= 3; j++)
      m.stripe(id === 2 ? snow : red, 0.037, [0, j * 0.052, 0], [0, j * 0.052 + 0.011, 0])
    m.body(gold, [
      [0.144, 0.117, 0.085],
      [0.174, 0.121, 0.089],
    ])
    const w = id === 6 ? 0.092 : id === 13 ? 0.072 : 0.037
    const c = id === 6 ? ink : steel
    m.sweep(
      c,
      [
        [0, 0.175, 0, w, 0.024],
        [0.01, len * 0.61, 0, w, 0.022],
        [0.061, len - 0.105, 0, w, 0.015],
        [0.103, len, 0, 0, 0.001],
      ],
      6,
    )
    m.stripe(
      snow,
      0.009,
      [-w, 0.173, 0],
      [0.01 - w, len * 0.61, 0],
      [0.061 - w, len - 0.105, 0],
      [0.103, len, 0],
    )
  }
  return m
}

// Three independently animated fans keep all nine chakra tails visible from
// the side without adding a draw call for each individual tail.
export function tails(fan: number) {
  const m = new Ink()
  for (let i = 0; i < 3; i++) {
    const j = i * 3 + fan
    const a = (j - 3.2) * 0.194,
      x = -Math.cos(a),
      y = Math.sin(a)
    const depth = (fan - 1) * 0.142
    const length = 1.12 + 0.136 * Math.cos(j * 5)
    const t = length * x,
      h = length * y
    m.sweep(
      [0xff6b0a, 0xff9214, 0xffbd2f][fan],
      [
        [-0.029, 0, depth * 0.32, 0.04],
        [t * 0.28, h * 0.24 - 0.091, depth, 0.054],
        [t * 0.57, h * 0.56 - 0.133, depth * 1.6, 0.072],
        [t * 0.82, h * 0.77 - 0.107, depth * 2, 0.063],
        [t, h, depth * 2.3, 0.039],
        [t - 0.081, h + 0.159, depth * 2.4, 0],
      ],
      7,
    )
    m.sweep(
      0xffef69,
      [
        [t * 0.67, h * 0.68 - 0.13, depth * 1.8 + 0.064, 0.012],
        [t * 0.82, h * 0.77 - 0.107, depth * 2 + 0.064, 0.018],
        [t, h, depth * 2.3 + 0.036, 0.014],
        [t - 0.081, h + 0.159, depth * 2.4, 0],
      ],
      5,
    )
  }
  return m
}

/** Cast hands use the same wrist pivot as a strike. Curled and extended
 * fingers have separate knuckle, middle and distal segments. */
export function gesture(id: number, side = -1) {
  const m = new Ink()
  const c = skin[id],
    shade = tint(c, 0.77)
  const count = id === 9 ? 1 : id === 1 || id === 4 ? 2 : 4
  m.body(
    c,
    [
      [-0.056, 0.028, 0.041],
      [-0.028, 0.045, 0.052],
      [0.008, 0.051, 0.061],
      [0.052, 0.041, 0.076],
      [0.081, 0.033, 0.074],
      [0.091, 0.007, 0.066],
    ],
    14,
  )
  for (let i = 0; i < 4; i++) {
    const z = -side * (1.5 - i) * 0.036
    const length = [0.191, 0.211, 0.195, 0.164][i]
    const w = i === 3 ? 0.014 : 0.017
    const spread = count === 4 ? 1.46 : 1.08
    if (i < count) {
      const bend = count === 4 ? 0.059 : 0.019
      m.sweep(
        c,
        [
          [0.004, 0.061, z, w * 1.3],
          [0.003, 0.084, z, w * 1.17],
          [0.008, length * 0.67, z * spread * 0.94, w * 0.99],
          [0.01, length * 0.71, z * spread, w * 1.06],
          [bend * 0.53, length * 0.88, z * spread, w * 0.87],
          [bend, length - 0.01, z * spread, w * 0.84],
          [bend + 0.003, length, z * spread, w * 0.38],
        ],
        8,
      )
      m.stripe(
        shade,
        0.002,
        [0.024, length * 0.68, z * spread - w * 0.52],
        [0.028, length * 0.68, z * spread + w * 0.52],
      )
    } else {
      m.sweep(
        c,
        [
          [0.001, 0.06, z, w],
          [0.013, 0.084, z, w * 1.25],
          [0.04, 0.091, z, w],
          [0.059, 0.078, z, w],
          [0.059, 0.048, z, w],
          [0.042, 0.038, z, w * 0.72],
        ],
        8,
      )
    }
  }
  const z = -side
  m.sweep(
    c,
    [
      [0.006, -0.024, z * 0.026, 0.027],
      [0.022, -0.006, z * 0.047, 0.031],
      [0.046, 0.009, z * 0.069, 0.024],
      [0.073, 0.035, z * 0.069, 0.021],
      [0.092, 0.056, z * 0.048, 0.017],
      [0.094, 0.062, z * 0.038, 0.006],
    ],
    9,
  )
  return m
}
