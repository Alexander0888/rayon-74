import * as THREE from 'three';
import { containsFootprint, coversFloor, overlapsFootprint, worldOffset } from './floorGeometry.js';
import { nearbyPose, releaseCopyNode } from './sceneCopies.js';

const up = new THREE.Vector3(0, 1, 0);
const floor = new THREE.Plane(up, 0);

const hitBox = ({ x = 0, z = 0, base = 0, w, d, height }) =>
  new THREE.Box3(new THREE.Vector3(x - w / 2, base, z - d / 2), new THREE.Vector3(x + w / 2, height, z + d / 2));

export function createFixtureEditor(root, specs, bounds, saved, copies = {}) {
  const locations = new Map();
  const entries = new Map();
  const point = new THREE.Vector3(), localRay = new THREE.Ray(), caster = new THREE.Raycaster();
  const padded = new THREE.Box3(), hits = [];
  const outlineBox = new THREE.BoxGeometry(1, 1, 1);
  outlineBox.translate(0, 0.5, 0);
  const material = new THREE.LineBasicMaterial({ color: 0xffd079, toneMapped: false });
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(outlineBox), material);
  outlineBox.dispose();
  outline.visible = false;
  root.add(outline);

  function setPose(spec, { x, z, yaw }) {
    spec.node.position.set(x, 0, z);
    spec.node.rotation.y = yaw;
    spec.node.updateWorldMatrix(true, true);
    spec.inverse.copy(spec.node.matrixWorld).invert();
    spec.follow?.({ x, z, yaw });
  }

  function register(spec) {
    const { id, node, w, d, height } = spec;
    const initial = { x: node.position.x, z: node.position.z, yaw: node.rotation.y };
    entries.set(id, {
      ...spec, initial, inverse: new THREE.Matrix4(),
      boxes: (spec.hitBoxes ?? [{ w, d, height }]).map(hitBox),
      projecting: spec.overhangs?.map(hitBox) ?? [],
    });
  }

  specs.forEach(register);

  function copySpec(id, source) {
    const original = entries.get(source);
    const { node: template, proxy: originalProxy, follow, copyStock, ...spec } = original;
    const node = template.clone();
    node.name = id;
    copyStock?.(node);
    const proxy = originalProxy ? node.children[template.children.indexOf(originalProxy)] : undefined;
    root.add(node);
    register({ ...spec, id, node, proxy, source, type: original.type ?? source, hudHost: false });
  }

  function apply(overrides, copies = {}) {
    for (const [id, spec] of entries) {
      if (!spec.source || copies[id] === spec.source && Object.hasOwn(overrides, id)) continue;
      releaseCopyNode(spec.node);
      entries.delete(id);
      locations.delete(id);
    }
    for (const [id, source] of Object.entries(copies)) {
      if (entries.has(id) || !entries.has(source) || entries.get(source).fixed || !Object.hasOwn(overrides, id)) continue;
      copySpec(id, source);
    }
    for (const [id, spec] of entries) {
      const location = !spec.fixed && Object.hasOwn(overrides, id) ? overrides[id] : spec.initial;
      locations.set(id, location);
      setPose(spec, location);
    }
  }

  function footprint(spec, pose, extension) {
    if (!extension) return { id: spec.id, ...pose, w: spec.w, d: spec.d, radius: spec.radius };
    const { x = 0, z = 0, w, d, base = 0, height } = extension;
    return { id: spec.id, ...worldOffset(pose, x, z), yaw: pose.yaw, w, d, base, height };
  }

  function volumes(spec, pose) {
    const result = [footprint(spec, pose)];
    for (const extension of spec.overhangs ?? []) result.push(footprint(spec, pose, extension));
    return result;
  }

  function footprints(excluded, includeOverhangs = false) {
    return [...entries.values()].filter((spec) => !spec.floorCover && spec.id !== excluded)
      .flatMap((spec) => includeOverhangs ? volumes(spec, locations.get(spec.id)) : footprint(spec, locations.get(spec.id)));
  }

  // Include guards and plinths, but leave the floor under wall controls and dispensers free.
  function floorObstacles() {
    return footprints(undefined, true).filter(({ base = 0 }) => base === 0);
  }

  // A roll can project above the foot of a sign, but must clear its posts.
  // Compare elevated parts against the actual heights on the other fixture.
  function obstruction(part, other) {
    const spec = entries.get(other.id);
    const heightsOverlap = (box) => part.base < box.height && (box.base ?? 0) < part.height;
    if (other.base != null) return heightsOverlap(other);
    if (!spec) return true;
    if (!spec.hitBoxes) return heightsOverlap(spec);
    return spec.hitBoxes.some((box) => heightsOverlap(box) && overlapsFootprint(part, footprint(spec, other, box)));
  }

  function pick(ray, { except, limit = Infinity, padding = 0, blockersOnly = false, hud = false } = {}) {
    let best = null;
    for (const [id, spec] of entries) {
      if (id === except || blockersOnly && spec.floorCover || hud && spec.hudHost || spec.isOpen?.()) continue;
      localRay.copy(ray).applyMatrix4(spec.inverse);
      let distance = Infinity;
      for (const box of spec.boxes) {
        const hitBox = padding && spec.thin ? padded.copy(box) : box;
        if (hitBox === padded) {
          hitBox.min.z -= padding;
          hitBox.max.z += padding;
        }
        if (localRay.intersectBox(hitBox, point)) distance = Math.min(distance, point.distanceTo(localRay.origin));
      }
      if (spec.proxy && distance < limit) {
        caster.ray.copy(ray);
        distance = caster.intersectObject(spec.proxy, true)[0]?.distance ?? Infinity;
      }
      // The wood proxy stops at the cheek. Attached equipment can be
      // selected from the aisle even when the ray misses the cabinet.
      if (spec.overhangDistance) {
        caster.ray.copy(ray);
        distance = Math.min(distance, spec.overhangDistance(spec.node, caster));
      } else {
        for (const box of spec.projecting) {
          if (localRay.intersectBox(box, point)) distance = Math.min(distance, point.distanceTo(localRay.origin));
        }
      }
      // Confirm a coarse hit on tilted or open equipment against the active detail level.
      if (spec.pickSurfaces && distance < limit) {
        caster.ray.copy(ray);
        hits.length = 0;
        spec.node.traverseVisible((node) => { if (node.isMesh) node.raycast(caster, hits); });
        distance = Infinity;
        for (const hit of hits) distance = Math.min(distance, hit.distance);
      }
      if (distance >= limit) continue;
      limit = distance;
      best = { item: itemById(id), distance };
    }
    return best;
  }

  function itemById(id) {
    const spec = entries.get(id);
    return spec && !spec.fixed ? { id, kind: 'fixture', type: spec.type ?? id, source: spec.source } : null;
  }

  function fitsAmong(spec, target, others) {
    const boxes = volumes(spec, target);
    if (spec.fixed || !boxes.every((box) => containsFootprint(bounds, box))) return false;
    if (spec.floorCover) return true;
    return !boxes.some((box) => others.some((other) => {
      if (spec.panel && entries.get(other.id)?.panel) {
        return overlapsFootprint({ ...box, w: box.w - .08, d: .055 }, { ...other, w: other.w - .08, d: .055 });
      }
      if (!overlapsFootprint(box, other)) return false;
      if (box.base != null) return obstruction(box, other);
      if (other.base != null) return obstruction(other, box);
      return true;
    }));
  }

  function valid(spec, target, obstacles, excludeSource = true) {
    return fitsAmong(spec, target, footprints(excludeSource ? spec.id : undefined, true).concat(obstacles));
  }

  apply(saved, copies);
  return {
    entries, location: (id) => locations.get(id), apply, pick, footprints, floorObstacles, volumes, itemById, fitsAmong,
    copyDestination(id, obstacles) {
      const spec = entries.get(id);
      return nearbyPose(locations.get(id), spec, (pose) => valid(spec, pose, obstacles, false));
    },
    pathOpen(x, z) {
      return [...entries.values()].every((spec) => {
        if (spec.floorCover || spec.isOpen?.()) return true;
        const pose = locations.get(spec.id);
        if (spec.radius) return Math.hypot(x - pose.x, z - pose.z) >= spec.radius + 0.135;
        if (coversFloor(footprint(spec, pose), x, z, 0.135)) return false;
        return !spec.overhangs?.some((box) => coversFloor(footprint(spec, pose, box), x, z, 0.135));
      });
    },
    grab(id, ray, distance) {
      ray.at(distance, point);
      const pose = locations.get(id);
      return { plane: new THREE.Plane(up, -point.y), dx: pose.x - point.x, dz: pose.z - point.z };
    },
    destination(ray, id, blocked, obstacles, grip) {
      if (!ray.intersectPlane(grip?.plane ?? floor, point)) return null;
      if (!grip && blocked(point.distanceTo(ray.origin))) return null;
      const target = { x: point.x + (grip?.dx ?? 0), z: point.z + (grip?.dz ?? 0), yaw: locations.get(id).yaw };
      return valid(entries.get(id), target, obstacles) ? target : null;
    },
    rotate(id, angle, obstacles) {
      const pose = locations.get(id);
      const target = { ...pose, yaw: (pose.yaw + angle) % (Math.PI * 2) };
      const spec = entries.get(id);
      return !spec.fixed && (spec.radius || valid(spec, target, obstacles)) ? target : null;
    },
    preview(id, target) {
      setPose(entries.get(id), target ?? locations.get(id));
    },
    commit(id, target) {
      locations.set(id, target);
      setPose(entries.get(id), target);
    },
    highlight(id, target, moving) {
      outline.visible = id !== undefined;
      if (!outline.visible) return;
      const { w, d, height } = entries.get(id);
      const { x, z, yaw } = target ?? locations.get(id);
      outline.position.set(x, 0.004, z);
      outline.rotation.y = yaw;
      outline.scale.set(w + 0.015, height + 0.02, d + 0.015);
      material.color.setHex(moving ? 0xd9f6b5 : 0xffd079);
    },
    dispose() { material.dispose(); },
  };
}
