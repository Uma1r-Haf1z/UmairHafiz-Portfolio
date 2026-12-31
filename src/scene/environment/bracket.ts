import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { PhaseUniforms } from './phase'
import { inSunlight } from './sunlight'

export type BracketSize = {
  /** Outer half-width and height, wall thickness, outer corner radius, depth along z. */
  half: number; height: number; thickness: number; radius: number; depth: number
  /** Distance from the centre at which the arms stop. */
  reach: number
}

/** Everything standing on the floor goes this deep into it, so no light shows under the bevel. */
export const SINK = 0.06

/** Extrudes a shape with a small bevel that stays inside the outline, smooth on curves and crisp on corners. */
export function extrude(shape: THREE.Shape, depth: number, bevel: number, curveSegments: number, bevelSegments = 2) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments, curveSegments,
  })
  g.translate(0, 0, bevel - depth / 2)
  g.deleteAttribute('uv')
  return toCreasedNormals(g, 0.32)
}

const mirrorShape = (points: THREE.Vector2[]) => points.map((p) => new THREE.Vector2(-p.x, p.y)).reverse()

/** The right-hand half of a rounded square, open toward the centre. */
function outline({ half, height, thickness: t, radius: r, reach }: BracketSize) {
  const s = new THREE.Shape()
  const c = 0.09, inner = r - t
  s.moveTo(reach + c, 0)
  s.lineTo(half - r, 0)
  s.absarc(half - r, r, r, -Math.PI / 2, 0, false)
  s.lineTo(half, height - r)
  s.absarc(half - r, height - r, r, 0, Math.PI / 2, false)
  s.lineTo(reach + c, height)
  s.lineTo(reach + c * 0.3, height - c * 0.3)
  s.lineTo(reach, height - c)
  s.lineTo(reach, height - t + c)
  s.lineTo(reach + c * 0.3, height - t + c * 0.3)
  s.lineTo(reach + c, height - t)
  s.lineTo(half - r, height - t)
  s.absarc(half - r, height - r, inner, Math.PI / 2, 0, true)
  s.lineTo(half - t, r)
  s.absarc(half - r, r, inner, 0, -Math.PI / 2, true)
  s.lineTo(reach + c, t)
  s.lineTo(reach + c * 0.3, t - c * 0.3)
  s.lineTo(reach, t - c)
  s.lineTo(reach, c)
  s.lineTo(reach + c * 0.3, c * 0.3)
  s.closePath()
  return s
}

/** Both halves as one geometry, centred on z = 0. */
export function bracketGeometry(size: BracketSize, segments: number, fine = true) {
  const right = outline(size)
  const left = new THREE.Shape(mirrorShape(right.getPoints(segments)))
  const rounds = fine ? 2 : 1
  return mergeGeometries([extrude(right, size.depth, 0.07, segments, rounds), extrude(left, size.depth, 0.07, segments, rounds)])
}

/** The light strip: a ribbon on the front face along the middle of the wall. */
export function stripGeometry(size: BracketSize, width: number, segments: number) {
  const { half, height, thickness: t, radius, reach } = size
  const x = half - t / 2, r = radius - t / 2, y0 = t / 2, y1 = height - t / 2
  const path = new THREE.Path()
  path.moveTo(reach + 0.32, y0)
  path.lineTo(x - r, y0)
  path.absarc(x - r, y0 + r, r, -Math.PI / 2, 0, false)
  path.lineTo(x, y1 - r)
  path.absarc(x - r, y1 - r, r, 0, Math.PI / 2, false)
  path.lineTo(reach + 0.32, y1)
  const points = path.getPoints(segments)
  const position: number[] = [], side: number[] = [], index: number[] = []
  const tangent = new THREE.Vector2()
  for (const sx of [1, -1]) {
    const base = position.length / 3
    points.forEach((p, i) => {
      tangent.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize()
      for (const e of [1, -1]) {
        position.push(p.x * sx, p.y, size.depth / 2 + 0.012)
        side.push(tangent.y * e * sx, -tangent.x * e)
      }
      if (i < points.length - 1) {
        const a = base + i * 2
        index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('side', new THREE.Float32BufferAttribute(side.map((v) => (v * width) / 2), 2))
  g.setIndex(index)
  return g
}

/** Concrete that is warmed by the strip on its own front face. Uses object space, so sizes are baked in. */
export function concrete(phase: PhaseUniforms, size: BracketSize, name: string, color: THREE.ColorRepresentation = 0xcbcbc9) {
  const f = (n: number) => n.toFixed(3)
  const t = size.thickness
  return inSunlight(new THREE.MeshLambertMaterial({ color }), phase, {
    key: `concrete-${name}`,
    vertexPars: 'varying vec3 vLocal; varying vec3 vFacing;',
    vertex: 'vLocal = position; vFacing = normal;',
    pars: 'varying vec3 vLocal; varying vec3 vFacing;',
    final: /* glsl */ `
      vec2 q = abs(vec2(abs(vLocal.x), vLocal.y - ${f(size.height / 2)})) - vec2(${f(size.half - t / 2)}, ${f(size.height / 2 - t / 2)}) + ${f(size.radius - t / 2)};
      float line = abs(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${f(size.radius - t / 2)});
      float lamp = exp(-line * 9.0) * smoothstep(0.3, 0.9, vFacing.z) * smoothstep(${f(size.reach - 0.1)}, ${f(size.reach + 0.5)}, abs(vLocal.x));
      // Light spilling round the edge onto the inner face.
      float spill = exp(-(${f(size.depth / 2)} - vLocal.z) * 2.2) * (1.0 - abs(vFacing.z)) * step(line, ${f(t / 2 + 0.1)});
      // Kept darker than its surroundings at night, so the lamps carry the shape.
      outgoingLight *= 1.0 - 0.48 * uNight;
      outgoingLight += uStrip * uGlow * vec3(1.0, 0.78, 0.64) * (lamp * 0.36 + spill * 0.014);
      // Standing on the floor: darker toward the ground.
      outgoingLight *= 0.8 + 0.2 * smoothstep(0.0, 0.7, vLocal.y);`,
  })
}

/** Unlit strip. Keeps at least a pixel of width so distant ribs do not sparkle. */
export function stripMaterial(phase: PhaseUniforms) {
  return new THREE.ShaderMaterial({
    fog: true, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uStrip: phase.uStrip },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute vec2 side;
      varying float vThin;
      void main() {
        #ifdef USE_INSTANCING
        mat4 m = modelViewMatrix * instanceMatrix;
        #else
        mat4 m = modelViewMatrix;
        #endif
        float depth = -(m * vec4(position, 1.0)).z;
        float grow = max(1.0, depth * 0.0012 / length(side));
        vThin = 1.0 / grow;
        vec4 mvPosition = m * vec4(position.xy + side * grow, position.z, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uStrip;
      varying float vThin;
      void main() {
        gl_FragColor = vec4(uStrip * mix(0.55, 1.0, vThin), 1.0);
        #include <fog_fragment>
      }`,
  })
}
