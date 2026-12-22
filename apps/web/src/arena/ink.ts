import * as THREE from 'three'

// A bone's clothing, anatomy and accessories are baked into a single vertex-coloured
// mesh. Rings follow a centre line, so hair, blades and fabric can curve in space.
export type Point = [number, number, number]
export type Ring = [...Point, number, number?]
export const ink = 0x151224,
  snow = 0xfffaff,
  gold = 0xffc134,
  red = 0xee2337
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

export function celInk() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })
  m.forceSinglePass = true
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vInkNormal; varying vec3 vInkView;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vInkNormal=normalMatrix*normal; vInkView=-mvPosition.xyz;',
      )
    shader.fragmentShader =
      'varying vec3 vInkNormal; varying vec3 vInkView;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 n=normalize(vInkNormal)*(gl_FrontFacing?1.:-1.);
      float k=dot(n,vec3(-.46,.75,.48));
      float edge=abs(dot(n,normalize(vInkView)));
      float shade=.32+.36*smoothstep(-.145,.035,k)+.30*smoothstep(-.26,.85,k)+.15*smoothstep(.57,.85,k);
      float bounce=smoothstep(.84,.98,dot(n,vec3(-.34,.75,.577)));
      float skin=smoothstep(.02,.2,outgoingLight.r-outgoingLight.b)*(1.-smoothstep(.38,.73,outgoingLight.g));
      vec3 warm=vec3(1.05,1.,.98);
      vec3 cool=vec3(.83,.81,1.04);
      vec3 rim=mix(vec3(.18,.44,1.),vec3(1.,.33,.15),smoothstep(-.12,.12,n.x));
      outgoingLight=outgoingLight*shade*mix(cool,warm,smoothstep(-.12,.12,k));
      outgoingLight+=rim*.36*(1.-smoothstep(.05,.39,edge))*smoothstep(-.65,.45,n.y);
      outgoingLight+=vec3(.12,.047,.017)*skin*(1.-smoothstep(-.4,.2,k));
      outgoingLight+=bounce*(.012+.12*outgoingLight);
      outgoingLight=mix(vec3(.006,.004,.016),outgoingLight,smoothstep(.032,.151,edge));
      if(vColor.r<-.5){if(gl_FrontFacing || diffuseColor.a<.995)discard;outgoingLight=vec3(.006,.004,.016);}
      #include <opaque_fragment>`,
      )
  }
  return m
}

export class Ink {
  private positions: number[] = []
  private colors: number[] = []
  private faces: number[] = []
  private contours: [number, number, number, number][] = []
  private vertex(c: THREE.Color, p: THREE.Vector3) {
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(c.r, c.g, c.b)
  }
  grid(color: number, rows: number, sides: number, point: (u: number, v: number) => Point) {
    const c = new THREE.Color(color)
    for (let r = 0; r <= rows; r++) {
      const base = this.positions.length / 3
      for (let j = 0; j < sides; j++) {
        this.vertex(c, vec(...point(j / sides, r / rows)))
        if (r === 0) continue
        const p = base + j,
          q = base + ((j + 1) % sides)
        this.faces.push(p - sides, q - sides, p, p, q - sides, q)
      }
    }
    // Smooth body grids receive the shader contour. Do not duplicate every muscle and fold.
  }
  sweep(color: number, path: Ring[], sides = 10, vertical = false) {
    const c = new THREE.Color(color)
    const faceStart = this.faces.length
    const vertexStart = this.positions.length / 3
    let u = vec(1)
    for (let i = 0; i < path.length; i++) {
      const [x, y, z, w, h = w] = path[i]
      const origin = vec(x, y, z)
      const before = path[Math.max(0, i - 1)],
        after = path[Math.min(i + 1, path.length - 1)]
      const t = vertical
        ? vec(0, 1)
        : vec(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize()
      if (Math.abs(t.dot(u)) > 0.96) u = vec(0, 1)
      const v = vec().crossVectors(t, u).normalize()
      u = vec().crossVectors(v, t).normalize()
      const base = this.positions.length / 3
      for (let j = 0; j < sides; j++) {
        const a = (Math.PI * 2 * j) / sides
        this.vertex(
          c,
          origin
            .clone()
            .addScaledVector(u, w * Math.cos(a))
            .addScaledVector(v, h * Math.sin(a)),
        )
        if (i > 0) {
          const p = base + j,
            q = base + ((j + 1) % sides)
          this.faces.push(p - sides, q - sides, p, p, q - sides, q)
        }
      }
      if ((i === 0 && w > 0.001) || (i === path.length - 1 && w > 0.001)) {
        for (let j = 1; j < sides - 1; j++)
          this.faces.push(base, base + j + (i ? 0 : 1), base + j + (i ? 1 : 0))
      }
    }
    // Give the silhouette an outline. Keep small facial and costume details uninked.
    if (
      path.some((p) => p[3] > 0.09 && (p[4] ?? p[3]) > 0.057) ||
      (!vertical && path.some((p) => p[3] > 0.05) && sides >= 7)
    ) {
      this.contours.push([vertexStart, this.positions.length / 3, faceStart, this.faces.length])
    }
  }
  // Sculpt tapered hair locks along a smooth quadratic curve. A light-catching
  // crest and a darker root are baked into the vertices of every lock.
  lock(color: number, base: Point, mid: Point, tip: Point, radius: number, thin = 0.64) {
    const curve = new THREE.QuadraticBezierCurve3(vec(...base), vec(...mid), vec(...tip))
    const from = this.positions.length / 3
    const path: Ring[] = []
    const widths = [0.61, 0.99, 0.74, 0.356, 0.002]
    for (let k = 0; k < widths.length; k++) {
      const center = curve.getPoint(k / (widths.length - 1))
      const w = radius * widths[k]
      path.push([center.x, center.y, center.z, w, w * thin])
    }
    this.sweep(color, path, 6)
    const baseColor = new THREE.Color(color)
    const gleam = new THREE.Color(baseColor).lerp(new THREE.Color(0xfff0f2), 0.105)
    const shade = new THREE.Color(0x141121)
    const edge = new THREE.Color()
    for (let i = 0; i < path.length; i++) {
      for (let j = 0; j < 6; j++) {
        const glint = (j === 1 || j === 5) && i > 0 && i < 4
        edge.copy(glint ? gleam : baseColor).lerp(shade, i === 0 ? 0.42 : j === 2 || j === 3 ? 0.31 : 0.029)
        edge.toArray(this.colors, (from + i * 6 + j) * 3)
      }
    }
  }

  body(c: number, rings: [number, number, number, number?][], sides = 12) {
    this.sweep(
      c,
      rings.map(([y, w, h, z = 0]) => [0, y, z, w, h]),
      sides,
      true,
    )
  }
  ball(c: number, x: number, y: number, z: number, w: number, h = w, d = w, sides = 10) {
    const rings: Ring[] = []
    const n = Math.ceil(sides * 0.56)
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (i / n - 0.5)
      rings.push([
        x,
        y + h * Math.sin(a),
        z,
        Math.max(0.0001, w * Math.cos(a)),
        Math.max(0.0001, d * Math.cos(a)),
      ])
    }
    this.sweep(c, rings, sides, true)
  }
  stripe(c: number, r: number, ...p: Point[]) {
    this.sweep(
      c,
      p.map(([x, y, z]) => [x, y, z, r]),
      6,
    )
  }
  panel(color: number, ...points: Point[]) {
    const c = new THREE.Color(color)
    const base = this.positions.length / 3
    points.forEach(([x, y, z], i) => {
      this.vertex(c, vec(x, y, z))
      if (i > 1) this.faces.push(base, base + i - 1, base + i)
    })
  }
  bake(parent: THREE.Object3D, material: THREE.Material) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.setIndex(this.faces)
    geo.computeVertexNormals()
    // Extrude back faces in the same draw call. A negative red component
    // marks shell vertices for the fragment shader.
    const normals = geo.getAttribute('normal')
    const pen = 0.0027
    for (const [from, to, start, end] of this.contours) {
      const offset = this.positions.length / 3 - from
      for (let i = from; i < to; i++) {
        this.positions.push(
          this.positions[i * 3] + normals.getX(i) * pen,
          this.positions[i * 3 + 1] + normals.getY(i) * pen,
          this.positions[i * 3 + 2] + normals.getZ(i) * pen,
        )
        this.colors.push(-1, 0, 0)
      }
      for (let i = start; i < end; i++) this.faces.push(this.faces[i] + offset)
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    geo.setIndex(this.faces)
    const allNormals = new Float32Array(this.positions.length)
    allNormals.set(normals.array)
    geo.setAttribute('normal', new THREE.BufferAttribute(allNormals, 3))
    const mesh = new THREE.Mesh(geo, material)
    parent.add(mesh)
    return mesh
  }
}
