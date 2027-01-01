import * as T from 'three';
import { randomSource } from '../../../model.js';
import { surface as kind } from '../foodGeometry.js';

const V = T.Vector3;
const up = new V(0, 1, 0);

function dewShape(radius, stretch, oil) {
  const profile = [];
  const h = radius * (oil ? 0.405 : 0.76);
  for (let i = 0; i < 14; i++) {
    const t = (i * Math.PI) / 26;
    profile.push(new T.Vector2(radius * Math.cos(t) * (1 + 0.05 * Math.sin(2 * t)), -0.14 * h + h * Math.sin(t)));
  }
  const g = new T.LatheGeometry(profile, 28);
  g.scale(stretch, 1, 1 / stretch);
  return g;
}

export function wetMaterials() {
  // The transmission pass samples the real green lamina directly behind
  // each curved interface. The drops do not contain photographic highlights.
  const liquid = (color, ior, thickness) =>
    new T.MeshPhysicalMaterial({
      color,
      ior,
      roughness: 0.071,
      transmission: 0.978,
      thickness,
      envMapIntensity: 1.77,
      clearcoat: 0.49,
      clearcoatRoughness: 0.054,
      attenuationColor: color,
      attenuationDistance: 0.021,
      specularIntensity: 1.0,
      toneMapped: false,
    });
  const water = liquid(0xf6ffff, 1.333, 0.0035),
    oil = liquid(0xffdb95, 1.468, 0.0018);
  return {
    water,
    oil,
    dispose() {
      water.dispose();
      oil.dispose();
    },
  };
}

// Pick exposed lamina and fat in local space; retain the exact vertex and
// tangent frame used to anchor each meniscus to its own ingredient.
export function addDrops(food, wet, fresh = false) {
  if (food.recipe.type !== 'rampon') return fresh ? tomatoWater(food, wet) : [];
  const records = [...food.records.values()];
  const random = randomSource(food.recipe.items[2].seed);
  const hits = [],
    caster = new T.Raycaster(),
    point = new V(),
    normal = new V(),
    local = new V();
  const meshes = records.map((p) => p.mesh);
  const result = [];
  for (const [type, limit] of [
    ['lardon', 2],
    ['rosette', 7],
  ]) {
    const oil = type === 'lardon',
      candidates = [];
    for (const record of records) {
      if (record.item.kind !== type) continue;
      const { position, normal: n, grain, form } = record.mesh.geometry.attributes;
      for (let i = 0; i < position.count; i += oil ? 5 : fresh ? 5 : 9) {
        if (form.getW(i) < 0 || grain.getW(i) < 0.69) continue;
        if (
          !oil &&
          (grain.getZ(i) !== kind.lamb ||
            Math.abs(grain.getX(i)) > 0.64 ||
            grain.getY(i) < 0.38 ||
            grain.getY(i) > 0.87)
        )
          continue;
        if (oil && form.getW(i) < 0.26) continue;
        normal.fromBufferAttribute(n, i).transformDirection(record.rest);
        if (Math.abs(normal.y) < 0.78) continue;
        point.fromBufferAttribute(position, i).applyMatrix4(record.rest);
        if (point.y < 0.027 || point.y > 0.0485 || Math.hypot(point.x, point.z) > 0.077) continue;
        candidates.push({
          record,
          i,
          point: point.clone(),
          score: random() * 0.74 + grain.getW(i) + point.z * 1.75,
        });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    const used = [];
    for (const { record, i, point: p } of candidates) {
      if (used.length >= limit) break;
      if (used.some((q) => q.distanceToSquared(p) < (oil ? 0.015 : fresh ? 0.0182 : 0.023) ** 2)) continue;
      hits.length = 0;
      caster.ray.origin.copy(p);
      caster.ray.origin.y = 0.06;
      caster.ray.direction.set(0, -1, 0);
      caster.intersectObjects(meshes, false, hits);
      if (!hits.length || hits[0].point.y > p.y + 0.00007) continue;
      const radius = oil ? 0.00069 + random() * 0.00029 : 0.00073 + random() * 0.00081;
      const mesh = new T.Mesh(dewShape(radius, 1 + random() * 0.16, oil), oil ? wet.oil : wet.water);
      const { position, normal: n } = record.mesh.geometry.attributes;
      local.fromBufferAttribute(n, i);
      normal.copy(local).transformDirection(record.rest);
      if (normal.y < 0) local.negate();
      mesh.position.fromBufferAttribute(position, i).addScaledVector(local, -0.000019);
      mesh.quaternion.setFromUnitVectors(up, local.normalize());
      mesh.name = record.key + (oil ? '/oil/' : '/dew/') + i;
      mesh.userData.hostVertex = i;
      record.mesh.add(mesh);
      used.push(p);
      result.push({ key: mesh.name, mesh, radius, host: record.key, oil });
    }
  }
  return result;
}

// A few beads on the two outward-facing skins. Keep them clear of the
// protected contacts, the stem scar, and the rolled lip of the bowl.
function tomatoWater(food, wet) {
  const list = [];
  for (const host of food.groups.cherry.parts) {
    if (host.item.cutUp) continue;
    const rand = randomSource(host.item.seed + 619);
    const { position, normal, form, grain } = host.mesh.geometry.attributes;
    const sites = [];
    const p = new V(),
      n = new V();
    for (let i = 0; i < position.count; i += 2) {
      if (grain.getZ(i) !== kind.tomato || grain.getW(i) < 0.507 || form.getZ(i) < 0.91) continue;
      if (Math.hypot(grain.getX(i), grain.getY(i)) < 0.11) continue;
      n.fromBufferAttribute(normal, i).transformDirection(host.rest);
      if (Math.abs(n.y) < 0.302) continue;
      p.fromBufferAttribute(position, i).applyMatrix4(host.rest);
      if (p.y < 0.0343 || p.y > 0.0493 || Math.hypot(p.x, p.z) > 0.0798) continue;
      sites.push({ i, site: p.clone(), weight: rand() + 0.14 * grain.getW(i) });
    }
    sites.sort((a, b) => b.weight - a.weight);
    const used = [];
    for (const { i, site } of sites) {
      if (used.length === 21) break;
      const radius = 0.000182 + 0.000494 * rand() ** 2;
      if (used.some((b) => b.site.distanceTo(site) < radius + b.radius + 0.000611)) continue;
      n.fromBufferAttribute(normal, i);
      const direction = n.clone().transformDirection(host.rest);
      p.copy(site).sub(new V().setFromMatrixPosition(host.rest));
      if (direction.dot(p) < 0) n.negate();
      const mesh = new T.Mesh(dewShape(radius, 1 + rand() * 0.174, false), wet.water);
      mesh.position.fromBufferAttribute(position, i).addScaledVector(n, -radius * 0.067);
      mesh.quaternion.setFromUnitVectors(up, n.normalize());
      mesh.name = host.key + '/dew/' + i;
      mesh.userData.hostVertex = i;
      host.mesh.add(mesh);
      list.push({ key: mesh.name, mesh, radius, host: host.key, oil: false });
      used.push({ site, radius });
    }
  }
  return list;
}
