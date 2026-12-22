import * as THREE from 'three'

type Paint = CanvasRenderingContext2D
type Point = [number, number]
const tau = Math.PI * 2

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

function texture(p: Paint) {
  const tex = new THREE.CanvasTexture(p.canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function ramp(g: CanvasGradient, stops: string[]) {
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color))
  return g
}

function circle(p: Paint, x: number, y: number, r: number, fill: string | CanvasGradient) {
  p.fillStyle = fill
  p.beginPath()
  p.arc(x, y, r, 0, tau)
  p.fill()
}

function poly(p: Paint, fill: string | CanvasGradient, ...points: Point[]) {
  p.fillStyle = fill
  p.beginPath()
  for (const [x, y] of points) p.lineTo(x, y)
  p.closePath()
  p.fill()
}

function halo(p: Paint, x: number, y: number, r: number, color: string) {
  circle(p, x, y, r, ramp(p.createRadialGradient(x, y, 0, x, y, r), [color, color.slice(0, 7) + '00']))
}

// Three depths of scenery. The valley moves more slowly than the foreground shrine.
function sunset(rand: () => number) {
  const p = surface(2048, 1024)
  p.fillStyle = ramp(p.createLinearGradient(0, 168, 0, 540), [
    '#100f29',
    '#22214d',
    '#544275',
    '#c84166',
    '#ff7852',
    '#ffdf93',
  ])
  p.fillRect(0, 0, 2048, 1024)
  for (let i = 0; i < 280; i++) circle(p, rand() * 2048, rand() * 370, rand() * 1.3, '#fff4de95')
  const x = 1024,
    y = 445,
    r = 92
  halo(p, x, y, 405, '#ff6432a3')
  halo(p, x, y, 275, '#ff991aff')
  halo(p, x, y, 125, '#ffeda3ff')
  circle(p, x, y, r, ramp(p.createLinearGradient(0, y - r, 0, y + r), ['#ffffe3', '#fff8a3', '#ffb961']))
  // Wind-stretched cloud banks with sunlit edges.
  for (let i = 0; i < 120; i++) {
    const cx = rand() * 2048,
      cy = 195 + rand() * 341
    if (Math.abs(cx - x) < 126 && cy < y + 40) continue
    const w = rand() * 185 + 24,
      h = rand() * 20 + 2
    p.save()
    p.translate(cx, cy)
    p.scale(w, h)
    p.globalAlpha = 0.14 + rand() * 0.38
    for (let j = 0; j < 9; j++) {
      const ax = rand() * 2 - 1,
        ay = rand() * 0.5
      const width = rand() * 0.7 + 0.1
      const top = Math.max(0.05, 1 - Math.abs(ax)) * rand()
      const shade = cy < 355 ? '#402958' : '#c94361'
      poly(p, shade, [ax - width, ay], [ax - 0.2, ay - top], [ax + 0.14, ay - top * 0.7], [ax + width, ay])
      poly(p, '#ffbc72', [ax - width, ay], [ax, ay + 0.066], [ax + width, ay])
    }
    p.restore()
  }
  for (let i = 0; i < 36; i++) {
    const cx = rand() * 780 + 630,
      cy = 465 + rand() * 70
    const w = rand() * 150
    poly(p, '#ff985aae', [cx - w, cy], [cx + 12, cy - rand() * 5], [cx + w, cy])
  }
  return texture(p)
}

function pagoda(p: Paint, x: number, y: number, size: number, ink: string, tiers: number) {
  p.save()
  p.translate(x, y)
  p.scale(size, size)
  p.fillStyle = ink
  p.fillRect(-26, -30, 52, 32)
  for (let i = 0; i < tiers; i++) {
    const w = 55 - 4 * i
    p.fillStyle = ink
    p.fillRect(-w * 0.5, -28, w, 30)
    for (let j = -3; j <= 3; j++) {
      p.fillStyle = j % 2 ? '#ffb657' : '#ffe8ac'
      p.fillRect(j * w * 0.126 - 1.7, -18, 3.4, 8)
    }
    p.fillStyle = ink
    p.fillRect(-w * 0.6, -7, w * 1.2, 3)
    p.beginPath()
    p.moveTo(-w, -36)
    p.quadraticCurveTo(-w * 0.6, -22, -12, -48)
    p.lineTo(12, -48)
    p.quadraticCurveTo(w * 0.6, -22, w, -36)
    p.lineTo(w * 0.85, -25)
    p.lineTo(w * 0.6, -21)
    p.lineTo(-w * 0.6, -21)
    p.lineTo(-w * 0.85, -25)
    p.fill()
    p.fillStyle = '#ff905a'
    p.fillRect(-w * 0.76, -26, w * 1.52, 1)
    p.translate(0, -35)
  }
  poly(p, ink, [-15, -11], [0, -29], [15, -11])
  p.fillStyle = ink
  p.fillRect(-1.2, -72, 2.4, 52)
  for (let i = 0; i < 6; i++) circle(p, 0, -30 - i * 5, 5 - i * 0.55, ink)
  p.restore()
}

function valley(rand: () => number) {
  const p = surface(2048, 800)
  const ranges = [
    ['#7e344e', '#ff9863'],
    ['#452446', '#ea6973'],
    ['#281d41', '#a75168'],
    ['#161535', '#63335a'],
  ]
  const wave = (x: number) =>
    Math.cos(x * 0.023) + 0.52 * Math.sin(x * 0.067) + 0.2 * Math.cos(x * 0.113) + 0.08 * Math.cos(x * 0.31)
  ranges.forEach(([top, base], k) => {
    const ridge = (x: number) =>
      400 + k * 50 - Math.min(115, Math.abs(x - 1024) * 0.29) + wave(x + k * 47) * (k + 1) * 8
    const points: Point[] = []
    for (let x = 0; x <= 2048; x += 4) points.push([x, ridge(x) + rand() * 6])
    poly(
      p,
      ramp(p.createLinearGradient(0, 330 + k * 26, 0, 520 + k * 25), [top, base]),
      [0, 800],
      ...points,
      [2048, 800],
    )
    for (const [x, y] of points) {
      const sign = x < 1024 ? 1 : -1
      const h = rand() * 80
      poly(p, '#36184910', [x, y], [x - h * sign * 0.4, y + h * 0.52], [x - h * sign, y + h * 1.4])
      poly(p, '#ffd88514', [x, y], [x + 8 * sign, y + 5], [x + sign * h * 0.38, y + h])
      if (k >= 2) {
        const t = rand() * 17 + 3
        poly(p, top, [x - 5, y + 7], [x, y - t], [x + 5, y + 7])
      }
      if (rand() < 0.16) {
        p.fillStyle = '#fff4a7'
        p.fillRect(x, y + rand() * 47 + 10, 2.5, 2)
      }
    }
    if (k === 1) pagoda(p, 1160, ridge(1160) + 12, 0.39, '#68334f', 3)
    if (k === 2) {
      pagoda(p, 901, ridge(901) + 20, 0.57, '#372342', 5)
      pagoda(p, 1291, ridge(1291) + 20, 0.61, '#35203e', 4)
    }
    if (k === 3) {
      pagoda(p, 568, ridge(568) + 42, 1.32, '#241939', 4)
      pagoda(p, 1530, ridge(1530) + 30, 1, '#241939', 5)
    }
    p.save()
    p.globalCompositeOperation = 'source-atop'
    halo(p, 1024, 422, 185, '#ff8e4b3b')
    p.restore()
  })
  return texture(p)
}

function blossoms(rand: () => number) {
  const p = surface(1536, 640)
  // Stamp small broken silhouettes as clusters of blossom tips.
  const palette = ['#481232', '#6d183e', '#92214a', '#bc3055', '#ed5365', '#ff9e8b']
  const clusters = palette.map((color) => {
    const stamp = surface(96, 96)
    circle(stamp, 48, 48, 28, color)
    for (let i = 0; i < 110; i++) {
      const r = rand() * 19 + 19,
        a = rand() * tau
      const x = 48 + Math.cos(a) * r,
        y = 48 + Math.sin(a) * r
      circle(stamp, x, y, rand() * 5 + 1, color)
      poly(stamp, color, [x - 4, y], [x, y + 5], [x + rand() * 9, y - 9])
    }
    return stamp.canvas
  })
  function branch(x: number, y: number, length: number, a: number, depth: number) {
    const nx = x + length * Math.cos(a),
      ny = y + length * Math.sin(a)
    poly(
      p,
      '#1b142d',
      [x - 3 * depth, y],
      [nx - 2 * depth, ny],
      [nx + 2 * depth, ny],
      [x + 3 * depth, y + 3],
    )
    if (depth > 1) {
      branch(nx, ny, length * 0.7, a - rand() * 0.9, depth - 1)
      branch(nx, ny, length * 0.74, a + rand() * 0.96, depth - 1)
      return
    }
    for (let i = 0; i < 104; i++) {
      const px = nx + (rand() - 0.5) * 84,
        py = ny + (rand() - 0.5) * 35 - i * 0.24
      const sprite = clusters[Math.min(5, Math.floor(i / 21 + rand()))]
      const w = rand() * (104 - i) * 0.48 + 3
      p.drawImage(sprite, px - w / 2, py - w * 0.36, w, w * 0.72)
    }
    halo(p, nx, ny - 37, 48, '#ff795133')
  }
  for (const s of [-1, 1]) {
    branch(768 + s * 525, 410, 130, -Math.PI / 2 - 0.56 * s, 5)
    branch(768 + s * 384, 385, 95, -Math.PI / 2 - 0.42 * s, 5)
    p.save()
    p.translate(768, 0)
    p.scale(s, 1)
    poly(
      p,
      ramp(p.createLinearGradient(0, 360, 0, 580), ['#301d3c', '#17132e']),
      [240, 640],
      [311, 489],
      [320, 421],
      [374, 365],
      [423, 404],
      [469, 412],
      [517, 374],
      [580, 382],
      [651, 480],
      [717, 457],
      [790, 471],
      [790, 640],
    )
    p.restore()
  }
  return texture(p)
}

// The floor uses a baked stone mosaic, so all of the tile seams, reflections and
// engraved metalwork cost one draw regardless of the camera's distance.
function ring(rand: () => number) {
  const p = surface(1536, 1536)
  p.translate(768, 768)
  p.fillStyle = '#15152a'
  p.fillRect(-768, -768, 1536, 1536)
  const colors = ['#393554', '#31314e', '#373651', '#34324d', '#403857', '#383351']
  for (let row = -6; row < 6; row++) {
    for (let col = -5; col <= 4; col++) {
      const x = 180 * col + (row % 2 === 0 ? 88 : 0),
        y = 138 * row
      const d = 3 + rand() * 10
      poly(
        p,
        colors[Math.floor(rand() * 6)],
        [x + 5, y],
        [x + 176, y],
        [x + 178, y + 4],
        [x + 178, y + 132],
        [x + 174, y + 136],
        [x + d, y + 136],
        [x, y + 136 - d],
        [x, y + 4],
      )
      poly(p, '#ffffff26', [x + 5, y], [x + 176, y], [x + 165, y + 2], [x + 43, y + 5], [x + 2, y + 2])
      for (let i = 0; i < 13; i++) {
        const ax = x + rand() * 145,
          ay = y + rand() * 127
        poly(
          p,
          rand() < 0.5 ? '#ffffff12' : '#13102c24',
          [ax, ay],
          [ax + rand() * 40, ay + rand() * 12],
          [ax + rand() * 15, ay + 2],
        )
      }
      if (rand() < 0.5) {
        let ax = x + rand() * 150
        let ay = y
        for (let i = 0; i < 5; i++) {
          const next = ax + rand() * 42 - 16
          poly(p, '#201f37', [ax, ay], [next, ay + 14], [ax + 3 - i * 0.45, ay])
          ax = next
          ay += 14
        }
      }
    }
  }
  const band = (r: number, w: number, color: string, start = 0, end = tau) => {
    p.strokeStyle = color
    p.lineWidth = w
    p.beginPath()
    p.arc(0, 0, r, start, end)
    p.stroke()
  }
  ;[212, 516, 720].forEach((r, i) => {
    band(r, 46, '#221e39')
    band(r - 22, 4, '#bf7752')
    band(r - 12, 3, '#d59159')
    band(r + 21, 24, '#f871481d')
    band(r + 21, 10, '#f8714835')
    band(r + 21, 3, '#ffb864')
    const n = 16 * (i + 1)
    for (let j = 0; j < n; j++) {
      p.rotate(tau / n)
      poly(p, '#ffba70', [r - 6, 0], [r + 4, -12], [r + 14, 0], [r + 4, 12])
      band(r + 4, 4, '#ec9856', 0.05 / (i + 1), tau / n - 0.05 / (i + 1))
    }
  })
  for (let j = 0; j < 8; j++) {
    p.rotate(tau / 8)
    poly(p, '#f7bc705e', [0, -230], [14, -277], [0, -452], [-14, -277])
    poly(p, '#ed9d63', [0, -496], [22, -473], [0, -479], [-22, -473])
    poly(p, '#f5a461', [0, -488], [8, -509], [0, -613], [-8, -509])
    poly(p, '#db986a', [0, -172], [34, -112], [0, -126], [-34, -112])
  }
  // Twin lightning crest
  p.save()
  p.transform(1, 0, -0.2, 1, 0, 0)
  for (const offset of [-82, 4]) {
    p.translate(offset, 0)
    poly(
      p,
      '#ffba71',
      [0, -50],
      [78, -50],
      [78, -29],
      [28, 27],
      [78, 27],
      [78, 50],
      [0, 50],
      [0, 29],
      [49, -27],
      [0, -27],
    )
    p.translate(-offset, 0)
  }
  p.restore()
  p.save()
  p.scale(0.56, 1.4)
  halo(p, 0, -510, 650, '#ff986694')
  halo(p, 0, -520, 335, '#fff6b678')
  for (let i = 0; i < 750; i++) {
    const y = -rand() * 550
    const x = (rand() + rand() - 1) * 255
    p.fillStyle = '#ffe29f24'
    p.fillRect(x, y, rand() * 68, 0.5 + rand() * 2)
  }
  p.restore()
  p.save()
  p.scale(0.52, 1.32)
  for (const s of [-1, 1]) {
    halo(p, s * 514, -492, 171, '#ff664673')
    halo(p, s * 515, -491, 95, '#ffbe5c68')
    halo(p, s * 970, -358, 172, '#ff664697')
    halo(p, s * 978, -358, 95, '#ffd76c91')
  }
  p.restore()
  p.fillStyle = ramp(p.createRadialGradient(0, -130, 120, 0, 0, 735), [
    '#21163500',
    '#160e2713',
    '#160c2f73',
  ])
  p.fillRect(-768, -768, 1536, 1536)
  const tex = texture(p)
  tex.anisotropy = 4
  return tex
}

// Batch architectural details into a single vertex-colored mesh.
function shrine(scene: THREE.Scene) {
  const positions: number[] = [],
    colors: number[] = []
  const cube = new THREE.BoxGeometry().toNonIndexed()
  const pillar = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).toNonIndexed()
  const mat = new THREE.Matrix4()
  const v = new THREE.Vector3(),
    n = new THREE.Vector3()
  function beam(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ink: string,
    tilt = 0,
    yaw = 0,
    round = false,
  ) {
    mat.makeRotationFromEuler(new THREE.Euler(0, yaw, tilt))
    const mesh = (round ? pillar : cube).attributes
    const color = new THREE.Color(ink)
    for (let i = 0; i < mesh.position.count; i++) {
      n.fromBufferAttribute(mesh.normal, i).transformDirection(mat)
      v.fromBufferAttribute(mesh.position, i)
      v.set(v.x * w, v.y * h, v.z * d).applyMatrix4(mat)
      positions.push(v.x + x, v.y + y, v.z + z)
      const light = 0.72 + 0.23 * n.z + 0.46 * n.y - 0.18 * n.x
      colors.push(color.r * light, color.g * light, color.b * light)
    }
  }
  const gold = '#ffaf52',
    lacquer = '#a12534',
    ink = '#24162d'
  // Raised dais and trim remain visible on distant portrait cameras.
  for (let i = 0; i < 64; i++) {
    const a = (i * tau) / 64
    const lip = (r: number, y: number, h: number, color: string) => {
      beam(Math.sin(a) * r, y, Math.cos(a) * r, 0.55, h, 0.22, color, 0, a)
    }
    lip(5.37, -0.148, 0.28, '#251d34')
    lip(5.38, -0.29, 0.06, '#f9913b')
    lip(5.3, -0.48, 0.32, '#44243d')
    lip(5.17, -4.6, 8, '#161229')
  }
  const glows: [number, number, number][] = []
  function lantern(x: number, y: number, z: number, h: number) {
    beam(x, y, z, h * 0.76, h, h * 0.76, '#ffca60', 0, 0, true)
    beam(x, y, z + 0.04, h * 0.66, h * 0.78, h * 0.66, '#fff898', 0, 0, true)
    for (const s of [-1, 1]) {
      beam(x, y + s * h * 0.5, z, h * 0.58, h * 0.14, h * 0.58, ink, 0, 0, true)
      beam(x, y + s * h * 0.34, z, h * 0.78, h * 0.024, h * 0.78, '#ec8147', 0, 0, true)
    }
    glows.push([x, y, z])
  }
  // Tournament railing follows the back of the ring, with a step through the gate.
  for (let i = -8; i <= 8; i++) {
    const a = (i * Math.PI) / 16,
      x = Math.sin(a) * 5,
      z = -Math.cos(a) * 5
    if (Math.abs(i) < 2) continue
    beam(x, 0.24, z, 0.17, 0.58, 0.17, lacquer, 0, -a)
    beam(x, 0.49, z, 0.2, 0.08, 0.2, gold, 0, -a)
    beam(x, 0.55, z, 0.24, 0.067, 0.24, ink, 0, -a)
    if (i % 2 === 0) lantern(x, 0.725, z, 0.28)
    if (i === -2 || i === 8) continue
    const b = a + Math.PI / 32
    for (const y of [0.16, 0.36])
      beam(Math.sin(b) * 4.98, y, -Math.cos(b) * 4.98, 1, 0.08, 0.072, lacquer, 0, -b)
  }
  const z = -5.45
  for (const s of [-1, 1]) {
    const x = s * 3.85
    beam(x, 1.15, z, 0.39, 6, 0.39, lacquer, 0, 0, true)
    for (const y of [0.51, 3.89]) {
      beam(x, y, z, 0.44, 0.09, 0.44, gold, 0, 0, true)
      beam(x, y - 0.14, z, 0.47, 0.17, 0.47, ink, 0, 0, true)
    }
    beam(x, -0.21, z, 0.62, 1, 0.62, ink, 0, 0, true)
    beam(x, 4.04, z, 0.68, 0.14, 0.63, ink)
    for (const [dx, dy] of [
      [0.61, 0],
      [1.14, 0.26],
    ]) {
      const lx = x - s * dx
      beam(lx, 3 + dy * 0.5, z, 0.018, 0.92 - dy, 0.02, ink)
      lantern(lx, 2.48 + dy, z, 0.43)
      beam(lx, 2.03 + dy, z, 0.042, 0.47, 0.04, '#d83436')
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8
      const xx = s * (4.46 + t * 1.88),
        yy = 4.3 + t * t * 0.36
      beam(xx, yy, z, 0.27, 0.25, 0.59, lacquer, 0.38 * t * s)
      beam(xx, yy + 0.19, z, 0.28, 0.18, 0.84, ink, 0.38 * t * s)
    }
  }
  beam(0, 3.46, z, 10, 0.17, 0.21, lacquer)
  beam(0, 3.54, z + 0.115, 10, 0.026, 0.026, gold)
  beam(0, 4.3, z, 8.9, 0.25, 0.59, lacquer)
  beam(0, 4.49, z, 8.9, 0.18, 0.84, ink)
  beam(0, 3.9, z, 0.52, 0.89, 0.41, gold)
  beam(0, 3.9, z + 0.04, 0.47, 0.84, 0.41, ink)
  beam(0, 3.9, z + 0.25, 0.23, 0.23, 0.03, gold, Math.PI / 4)
  for (let i = -18; i <= 18; i++) {
    const t = i / 18
    beam(t * 3.72, 2.95 + t * t * 0.43, z - 0.21, 0.22, 0.043, 0.043, '#b47652', t * 0.23)
    if (i % 4 === 0 && i !== 0) {
      beam(t * 3.72, 2.86 + t * t * 0.43, z - 0.21, 0.063, 0.19, 0.02, '#ffe9b9', 0.44)
      beam(t * 3.72, 2.74 + t * t * 0.43, z - 0.21, 0.066, 0.13, 0.02, '#ffdaae', -0.28)
    }
  }
  const shell = new THREE.BufferGeometry()
  shell.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  shell.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  scene.add(new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ vertexColors: true })))
  cube.dispose()
  pillar.dispose()
  const p = surface(128, 128)
  circle(
    p,
    64,
    64,
    64,
    ramp(p.createRadialGradient(64, 64, 0, 64, 64, 64), [
      '#ffd582bb',
      '#ff792a61',
      '#ff501929',
      '#ff350000',
    ]),
  )
  const glow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({
      map: texture(p),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
    glows.length,
  )
  glows.forEach(([x, y, z], i) => {
    const scale = y > 1 ? 1.62 : 1
    glow.setMatrixAt(i, mat.makeScale(scale, scale, 1).setPosition(x, y, z + 0.21))
  })
  scene.add(glow)
  return (time: number) => {
    glow.material.opacity = 0.92 + 0.06 * Math.sin(time * 4.1) + 0.02 * Math.sin(time * 17.1)
  }
}

function banners(scene: THREE.Scene) {
  const p = surface(160, 640)
  poly(
    p,
    ramp(p.createLinearGradient(0, 0, 0, 620), ['#4b0d2b', '#e0323f', '#851631']),
    [0, 0],
    [160, 0],
    [160, 630],
    [80, 520],
    [0, 630],
  )
  p.fillStyle = '#ecac60'
  for (const x of [10, 146]) p.fillRect(x, 0, 4, 580)
  p.fillRect(0, 24, 160, 6)
  circle(p, 80, 203, 57, '#ffba58')
  circle(p, 80, 203, 52, '#9e1736')
  p.translate(80, 203)
  for (let i = 0; i < 6; i++) {
    p.rotate(Math.PI / 3)
    poly(p, '#ffba58', [0, -50], [16, -28], [0, -4], [-16, -28])
  }
  const cloth = new THREE.PlaneGeometry(0.72, 3.04, 3, 18)
  const fabric = new THREE.MeshBasicMaterial({ map: texture(p), side: THREE.DoubleSide, alphaTest: 0.4 })
  for (const s of [-1, 1]) {
    const flag = new THREE.Mesh(cloth, fabric)
    flag.position.set(s * 4.57, 1.92, -5.41)
    flag.rotation.z = 0.08 * s
    scene.add(flag)
  }
  const { position, uv } = cloth.attributes
  return (time: number) => {
    for (let i = 0; i < position.count; i++) {
      const fall = 1 - uv.getY(i)
      const wave = time * 3 - fall * 6 + uv.getX(i)
      position.setX(i, (uv.getX(i) - 0.5) * 0.72 + fall * (0.26 + 0.12 * Math.sin(wave)))
      position.setZ(i, fall * 0.21 * Math.cos(wave * 2))
    }
    position.needsUpdate = true
  }
}

function gusts(scene: THREE.Scene, rand: () => number) {
  const count = 124
  const fleck = new THREE.CircleGeometry(0.5, 6)
  const particles = new THREE.InstancedMesh(
    fleck,
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    count,
  )
  const seeds = Array.from({ length: count }, (_, i) => {
    const petal = i % 3 === 0
    particles.setColorAt(i, new THREE.Color(petal ? '#ff9dba' : i % 2 ? '#ff9842' : '#fff19c'))
    return {
      petal,
      x: rand() * 13,
      y: rand() * 6,
      z: rand() * 6 - 5,
      v: rand() * 0.83 + 0.24,
      w: rand() * 0.45 + 0.48,
    }
  })
  particles.frustumCulled = false
  scene.add(particles)
  const obj = new THREE.Object3D()
  return (time: number) => {
    seeds.forEach(({ x, y, z, v, w, petal }, i) => {
      const phase = 2 * time * v + i
      const height = (y + time * v * 0.64) % 6
      obj.position.set(
        ((x + time * v * 0.63) % 13) - 6.5 + 0.21 * Math.sin(phase),
        petal ? 6 - height : height,
        z + 0.42 * Math.cos(phase * 0.6),
      )
      obj.rotation.set(petal ? phase * 0.55 : 0, 0, petal ? phase : -0.47 + 0.32 * Math.sin(phase))
      const size = petal ? 0.037 : 0.017 * (1 + 0.4 * Math.sin(phase * 2))
      obj.scale.set(w * size, w * size * 2.4, 1)
      obj.updateMatrix()
      particles.setMatrixAt(i, obj.matrix)
    })
    particles.instanceMatrix.needsUpdate = true
  }
}

/** Add a dusk mountain shrine. All textures are generated once per scene.
 * The update callback takes elapsed seconds, independent of refresh rate. */
export function makeStage(scene: THREE.Scene): (time: number) => void {
  let seed = 10273
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const plane = (map: THREE.Texture, width: number, height: number, z: number, alphaTest = 0) => {
    // Extra coverage for camera swings and ultrawide screens.
    map.wrapS = THREE.MirroredRepeatWrapping
    map.repeat.set(2, 1.5)
    map.offset.set(-0.5, -0.25)
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 2, height * 1.5),
      new THREE.MeshBasicMaterial({ map, alphaTest }),
    )
    mesh.position.z = z
    scene.add(mesh)
  }
  scene.background = new THREE.Color('#171331')
  plane(sunset(rand), 48, 24, -22)
  plane(valley(rand), 36, 14.0625, -14, 0.45)
  plane(blossoms(rand), 24, 10, -7, 0.45)
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 96),
    new THREE.MeshBasicMaterial({ map: ring(rand) }),
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  const glow = shrine(scene)
  const flags = banners(scene)
  const wind = gusts(scene, rand)
  const sky = new THREE.HemisphereLight(0xfff6fc, 0xad86ab, 1.85)
  const key = new THREE.DirectionalLight(0xffedd4, 2)
  key.position.set(3, 5, 5)
  const rim = new THREE.DirectionalLight(0xff9557, 3.5)
  rim.position.set(-2, 2, -6)
  scene.add(sky, key, rim)
  return (time: number) => {
    glow(time)
    flags(time)
    wind(time)
  }
}
