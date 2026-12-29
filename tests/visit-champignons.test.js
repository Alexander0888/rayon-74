import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { departmentVisit } from '../src/content/fr.js';
import { createRackCrateEditor } from '../src/features/visit/carrot/rackCrateEditor.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import {
  mushroomStand,
  mushroomIds,
  mushroomSlots,
  mushroomTypes,
  mushroomCrateSize,
} from '../src/features/visit/salads/layout.js';
import { inRoom, room, roomViews } from '../src/features/visit/room/plan.js';
import { trays } from '../src/features/visit/room/champignons/trays.js';
import { mushroomMaterials } from '../src/features/visit/room/champignons/surface.js';
import { selection, mushroomCrate } from '../src/features/visit/room/champignons/crates.js';
import { floorBaskets } from '../src/features/visit/room/epiphanie/layout.js';
import { baskets, pumpkinBaskets } from '../src/features/visit/room/champignons/baskets.js';

const stock = {
  textures: {},
  material: (props) => new THREE.MeshStandardMaterial(props),
  paint: (color) => new THREE.MeshStandardMaterial({ color }),
};
const m = mushroomMaterials(stock, { print: new THREE.Texture(), skins: new THREE.Texture() });
const shell = { base: m.charcoal, plastic: m.charcoal, lip: m.frame };
const models = selection.map((_, index) => mushroomCrate(index, m, shell));
const pumpkins = pumpkinBaskets(m);

function count(root, name) {
  let n = 0;
  root.traverseVisible((mesh) => {
    if (mesh.isInstancedMesh && mesh.geometry.name === name) n += mesh.count;
  });
  return n;
}

test('the 24 December assortment fills all twelve cases and uses a single ticket for each product', () => {
  assert.deepEqual(selection, [
    'paris-brown-pack',
    'organic-brown',
    'organic-white',
    'paris-white-pack',
    'organic-brown',
    'oyster',
    'paris-white-500',
    'paris-white',
    'chanterelle',
    'paris-white-500',
    'paris-brown',
    'shiitake',
  ]);
  assert.equal(mushroomTypes[0], 'shiitake'); // Earlier visit retains its own stock.
  const seen = new Set();
  for (const [i, model] of models.entries()) {
    assert.equal(model.name, mushroomIds[i]);
    const type = selection[i];
    assert.ok(departmentVisit.vegetableTypes[type]);
    const n = [6, 9].includes(i) ? 6 : [7, 10].includes(i) ? 0 : 4;
    assert.equal(count(model, 'Film'), n);
    if (i === 7 || i === 10) assert.equal(count(model, i === 7 ? 'white' : 'brown'), 147);
    if (i === 1 || i === 4) assert.equal(count(model, 'Étiquette 13'), 4);
    if (i === 2) assert.equal(count(model, 'Étiquette 14'), 4);
    if (i === 6 || i === 9) assert.equal(count(model, 'green'), 6);
    const signs = Array.from({ length: 10 }, (_, j) => count(model, 'Ardoise ' + j));
    assert.equal(
      signs.reduce((a, b) => a + b),
      seen.has(type) ? 0 : 1,
    );
    seen.add(type);
  }
  assert.equal(seen.size, 10);
});

test('the December 24 reference baskets contain whole squash and labelled dried morels and bolets', () => {
  assert.equal(baskets.length, 3);
  for (const [i, a] of baskets.entries()) {
    assert.ok(Math.abs(a.x) + a.r <= 0.545 && Math.abs(a.z) + a.r <= 0.551);
    for (const b of baskets.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r);
    assert.equal(count(pumpkins, 'Ardoise ' + a.tag), 1);
  }
  assert.equal(count(pumpkins, 'Courge musquée'), 1);
  assert.ok(count(pumpkins, 'Potimarron') >= 15);
  assert.ok(count(pumpkins, 'Butternut') >= 7);
  const dry = count(pumpkins, 'dry');
  assert.ok(dry >= 10 && count(pumpkins, 'Étiquette 15') && count(pumpkins, 'Étiquette 16'));
  assert.equal(count(pumpkins, 'Étiquette 15') + count(pumpkins, 'Étiquette 16'), dry);
});

test('all levels have valid UVs and independent contact maps, with a lighter mesh across the aisle', () => {
  for (const node of [...models, pumpkins]) {
    const distance = node.children.find((child) => child.isLOD);
    assert.ok(distance);
    const triangles = distance.levels.map(({ object }) => {
      let n = 0;
      for (const mesh of object.children) {
        const attributes = mesh.geometry.attributes;
        if ([m.produce, m.flesh].includes(mesh.material)) assert.equal(attributes.binOrigin.count, mesh.count);
        assert.ok(attributes.uv.array.every(Number.isFinite));
        assert.ok(attributes.position.array.every(Number.isFinite));
        n += (mesh.count * mesh.geometry.index.count) / 3;
      }
      return n;
    });
    assert.ok(triangles[1] < 0.65 * triangles[0]);
  }
  for (const key of ['champignons-contact', 'courges-contact']) {
    assert.ok(stock.textures[key].image.data.some((n) => n > 100));
  }
  assert.equal(stock.textures['choux-contact'], undefined);
});

test('fresh caps, gills, stems and cuts form a closed surface at both detail levels', () => {
  // Each patch needs separate UVs. Weld only the positions to test seams.
  const seen = new Set(),
    species = new Set();
  for (const node of models)
    node.traverse((mesh) => {
      if (mesh.material !== m.flesh) return;
      const { name, index, attributes } = mesh.geometry;
      const position = attributes.position;
      if (seen.has(position)) return;
      seen.add(position);
      species.add(name);
      const vertices = new Map();
      const ids = Array.from({ length: position.count }, (_, i) => {
        const p = new THREE.Vector3().fromBufferAttribute(position, i);
        const key = p.multiplyScalar(1e5).round().toArray().join(',');
        if (!vertices.has(key)) vertices.set(key, vertices.size);
        return vertices.get(key);
      });
      const edges = new Map();
      function edge(a, b) {
        const key = Math.min(a, b) * vertices.size + Math.max(a, b);
        const record = edges.get(key) ?? { count: 0, winding: 0 };
        record.count++;
        record.winding += Math.sign(a - b);
        edges.set(key, record);
      }
      for (let i = 0; i < index.count; i += 3) {
        const a = ids[index.getX(i)],
          b = ids[index.getX(i + 1)],
          c = ids[index.getX(i + 2)];
        if (a === b || a === c || b === c) continue; // poles
        edge(a, b);
        edge(b, c);
        edge(c, a);
      }
      for (const { count, winding } of edges.values()) {
        assert.equal(count, 2, name + ' open or overlapping seam');
        assert.equal(winding, 0, name + ' reversed patch');
      }
    });
  assert.deepEqual([...species].sort(), ['brown', 'chanterelle', 'oyster', 'shiitake', 'white']);
});

test('fresh and dried mushrooms fit inside their own flared tray and below its film', () => {
  const point = new THREE.Vector3();
  for (const node of [...models, pumpkins]) {
    const packages = [],
      fruit = [];
    node.traverseVisible((mesh) => {
      if (!mesh.isInstancedMesh) return;
      const shape = mesh.geometry.name;
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(i, matrix);
        if (Object.hasOwn(trays, shape)) packages.push({ inverse: matrix.invert(), spec: trays[shape] });
        if (mesh.material === m.flesh || ['Morille', 'Bolet'].includes(shape))
          fruit.push({ matrix, points: mesh.geometry.attributes.position });
      }
    });
    if (!packages.length) continue;
    assert.ok(fruit.length >= packages.length * 6);
    for (const { matrix, points } of fruit) {
      // Identify the container in local coordinates, including the second layer of green packs.
      const parent = packages.find(({ inverse, spec }) => {
        point.setFromMatrixPosition(matrix).applyMatrix4(inverse);
        return (
          Math.abs(point.x) < spec.w / 2 && Math.abs(point.z) < spec.d / 2 && point.y > 0 && point.y < spec.h + 0.02
        );
      });
      assert.ok(parent, node.name);
      const { w, d, h, rise, corner } = parent.spec;
      const local = matrix.premultiply(parent.inverse);
      let protrusion = 0;
      for (let i = 0; i < points.count; i++) {
        const { x, y, z } = point.fromBufferAttribute(points, i).applyMatrix4(local);
        const edge = Math.max(0, (1 - ((2 * x) / w) ** 6) * (1 - ((2 * z) / d) ** 6));
        const inset = (parent.spec === trays.green ? 0.0075 : 0.005) * Math.max(0, 1 - y / h);
        const radius = corner - 0.3 * inset;
        const dx = Math.max(0, Math.abs(x) - w / 2 + inset + radius);
        const dz = Math.max(0, Math.abs(z) - d / 2 + inset + radius);
        protrusion = Math.max(protrusion, Math.hypot(dx, dz) - radius, y - h - 0.001 - rise * edge ** 0.61, -y);
      }
      assert.ok(protrusion < 0.0005, node.name + ' protrusion ' + protrusion);
    }
  }
});

test('rack picking, swapping, loading, copying and resetting preserve the December product', () => {
  const root = new THREE.Group(),
    slots = mushroomSlots;
  root.add(...models);
  const editor = createRackCrateEditor({
    root,
    stand: { ...mushroomStand, ...inRoom(mushroomStand) },
    slots,
    types: selection,
    models,
    kind: 'mushroom-crate',
    dimensions: mushroomCrateSize,
    pickHeight: 0.24,
    ids: mushroomIds,
    proxy: new THREE.Group(),
    bounds: room.bounds,
  });
  const ray = new THREE.Ray(models[11].position.clone().add(new THREE.Vector3(0, 2, 0)), new THREE.Vector3(0, -1, 0));
  assert.equal(editor.pick(ray).item.type, 'shiitake');
  const next = editor.destination(ray, 9, () => false, []);
  assert.ok(next.swapping);
  editor.commit(next.locations);
  const saved = editor.record();
  assert.equal(saved[mushroomIds[9]].slot, slots[11].id);
  assert.equal(editor.pick(ray).item.type, 'paris-white-500');
  editor.load({ ...saved, copy: { x: 1, z: 2, yaw: 0 } }, { copy: mushroomIds[9] });
  assert.equal(editor.itemById('copy').type, 'paris-white-500');
  assert.equal(count(root.getObjectByName('copy'), 'green'), 6);
  assert.equal(editor.floorCrates().length, 1);
  editor.load({});
  assert.deepEqual(editor.record(), {});
  assert.equal(editor.pick(ray).item.type, 'shiitake');
  assert.equal(root.getObjectByName('copy'), undefined);
  editor.dispose();
});

test('the relocated rack and four basket views fit desktop, phone and tablet', () => {
  const camera = new THREE.PerspectiveCamera(),
    orbit = new OrbitControls(camera);
  const nav = createCameraNavigation({
    camera,
    orbit,
    views: roomViews(),
    showDepartment: true,
    bounds: room.bounds,
    fixtures: { location: () => null },
    canWalk: () => true,
  });
  const rack = inRoom(mushroomStand);
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 1080],
    [1512, 720],
  ]) {
    nav.resize(width, height);
    function check(key, points) {
      nav.setPose('free', key, width);
      camera.updateMatrixWorld();
      for (const point of points) {
        const { x, y, z } = new THREE.Vector3(...point).project(camera);
        assert.ok(
          Math.abs(x) < 1 && Math.abs(y) < 1 && Math.abs(z) < 1,
          key + ' at ' + width + 'px ' + JSON.stringify({ point, x, y, z }),
        );
      }
    }
    const corners = [-1, 1].flatMap((s) => [
      [rack.x - 0.725, 1.14, rack.z + s * 0.6],
      [rack.x + 0.759, 0.493, rack.z + s * 0.6],
    ]);
    check('champignons', corners);
    const points = floorBaskets.flatMap(({ id, r, h }) => {
      const { x: cx, z: cz } = room.baskets[id];
      return [
        [cx, 0, cz],
        [cx + r, h, cz],
        [cx - r, h, cz],
        [cx, h, cz - r],
        [cx, h, cz + r],
        [cx, h + 0.166, cz],
      ];
    });
    check('courges', points);
    check('champignonsEtCourges', [...points, ...corners]);
    const focus = {
      parisVrac: [7, 10],
      champignonsBio: [1, 2],
      champignonsSuisses: [0, 3],
      meilleurPrix: [6, 9],
      pleurotes: [5],
      chanterelles: [8],
      shiitakes: [11],
    };
    const incline = new THREE.Euler(mushroomStand.slope, rack.yaw, 0, 'YXZ');
    const offset = new THREE.Vector3(rack.x, mushroomStand.y, rack.z);
    for (const [id, indices] of Object.entries(focus)) {
      const limits = [];
      for (const index of indices) {
        const { x, z } = mushroomSlots[index];
        for (const side of [-1, 1]) {
          for (const edge of [-1, 1])
            limits.push([x + side * 0.191, index === 6 || index === 9 ? 0.18 : 0.139, z + edge * 0.18]);
          if (index !== 9) limits.push([x - 0.116 + 0.07 * side, index === 6 ? 0.266 : 0.235, z - 0.211]);
        }
      }
      check(
        id,
        limits.map((v) => new THREE.Vector3(...v).applyEuler(incline).add(offset).toArray()),
      );
    }
  }
});
