import * as THREE from 'three'

type Header = {
  count: number; indexCount: number; split: number; min: number; scale: number
  bones: { name: string; parent: string | null; pos: [number, number, number] }[]
}

/** A baked figure: one skinned mesh whose bones are reachable by name. Written by bake/mesh.mjs. */
export type Figure = {
  mesh: THREE.SkinnedMesh
  /** Small parts sharing the same skeleton, for leaving out of shadows and reflections. */
  details: THREE.SkinnedMesh | null
  bone: (name: string) => THREE.Bone
  /** Joint positions in model space, before any posing. */
  rest: Map<string, THREE.Vector3>
}

export async function loadFigure(url: string): Promise<Figure> {
  const buffer = await (await fetch(url)).arrayBuffer()
  const headerLength = new DataView(buffer).getUint32(0, true)
  const header: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)))
  const { count, indexCount, split, min, scale } = header

  let offset = 4 + headerLength
  const take = <T>(make: (at: number) => T, bytes: number) => {
    const out = make(offset)
    offset += Math.ceil(bytes / 4) * 4
    return out
  }
  const packed = take((at) => new Uint16Array(buffer, at, count * 3), count * 6)
  const index = take((at) => new Uint16Array(buffer, at, indexCount), indexCount * 2)
  const normals = take((at) => new Int8Array(buffer, at, count * 3), count * 3)
  const extra = take((at) => new Uint8Array(buffer, at, count * 2), count * 2)
  const joints = take((at) => new Uint8Array(buffer, at, count * 4), count * 4)
  const weights = take((at) => new Uint8Array(buffer, at, count * 4), count * 4)

  const position = new Float32Array(count * 3)
  for (let i = 0; i < position.length; i++) position[i] = packed[i] * scale + min
  const shade = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    shade[i * 2] = extra[i * 2] / 255
    shade[i * 2 + 1] = extra[i * 2 + 1]
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true))
  /** x: baked occlusion, y: part id. */
  geometry.setAttribute('shade', new THREE.BufferAttribute(shade, 2))
  geometry.setIndex(new THREE.BufferAttribute(index.subarray(0, split), 1))

  const byName = new Map<string, THREE.Bone>()
  const rest = new Map(header.bones.map((b) => [b.name, new THREE.Vector3(...b.pos)]))
  const bones = header.bones.map(({ name, parent, pos }) => {
    const bone = new THREE.Bone()
    bone.name = name
    bone.position.set(...pos)
    if (parent) bone.position.sub(rest.get(parent)!)
    if (parent) byName.get(parent)!.add(bone)
    byName.set(name, bone)
    return bone
  })
  const mesh = new THREE.SkinnedMesh(geometry)
  mesh.add(bones[0])
  mesh.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton(bones))
  mesh.frustumCulled = false

  let details: THREE.SkinnedMesh | null = null
  if (split < indexCount) {
    const small = new THREE.BufferGeometry()
    for (const name in geometry.attributes) small.setAttribute(name, geometry.attributes[name])
    small.setIndex(new THREE.BufferAttribute(index.subarray(split), 1))
    details = new THREE.SkinnedMesh(small)
    details.frustumCulled = false
    details.bind(mesh.skeleton, mesh.bindMatrix)
  }
  const bone = (name: string) => {
    const found = byName.get(name)
    if (!found) throw new Error(`no bone "${name}"`)
    return found
  }
  return { mesh, details, bone, rest }
}

/**
 * Adds rest-pose painting to a standard material. `paint` is GLSL that receives
 * vec3 rest, int part, float ao and sets vec3 tint, vec3 glow, float gloss and float coat.
 */
export function paintMaterial<M extends THREE.MeshStandardMaterial>(
  material: M, uniforms: Record<string, THREE.IUniform>, declare: string, paint: string,
): M {
  // three keys programs by the source of onBeforeCompile, which is the same for every painted material.
  material.customProgramCacheKey = () => declare + paint
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 shade;\nvarying vec2 vShade;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = shade;\nvRest = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vShade;\nvarying vec3 vRest;\n${declare}`)
      .replace('#include <color_fragment>', `
        vec3 rest = vRest;
        int part = int(vShade.y + 0.5);
        float ao = vShade.x;
        vec3 tint = vec3(1.0);
        vec3 glow = vec3(0.0);
        float gloss = roughness;
        float coat = 1.0;
        ${paint}
        diffuseColor.rgb = tint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gloss;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= coat;
        #endif`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;')
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= ao;
        reflectedLight.directDiffuse *= mix(1.0, ao, 0.45);
        reflectedLight.indirectSpecular *= ao;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= ao;
        #endif`)
  }
  return material
}
