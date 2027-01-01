import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { callouts } from '../src/features/visit/focus/saladCallouts.js';
import { createSaladShelf } from '../src/features/visit/room/saladBowls/accepted/shelf.js';
import { createDetailedSalad } from '../src/features/visit/room/saladBowls/inspection/index.js';
import { lensGuide } from '../src/features/visit/room/saladBowls/inspection/exploded/camera.js';
import { frameFlight } from '../src/features/visit/room/saladBowls/inspection/exploded/focus.js';
import { namesFor } from '../src/features/visit/room/saladBowls/inspection/exploded/inventory.js';
import { createMotion } from '../src/features/visit/room/saladBowls/inspection/exploded/motion.js';

// Actual drawing area between toolbars and measured French controls at 1194 and 1440 CSS pixels.
const screens = [
  { w: 1128, h: 510, rampon: [144, 130, 84, 83], bianca: [137, 100, 84, 160] },
  { w: 1374, h: 602, rampon: [149, 134, 86, 85], bianca: [141, 103, 86, 166] },
];

function checkLeaders(camera, motion, screen, dims) {
  const { w, h } = screen;
  const spots = callouts({ camera, motion }, w, h, dims, { height: h, top: 0 });
  assert.ok(spots, 'the four leaders fit this view');
  assert.deepEqual(Object.keys(spots), Object.keys(dims));
  const project = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const matrix = new Matrix4(), point = new Vector3();
  for (const [key, { from: [x, y], to: [u, v] }] of Object.entries(spots)) {
    assert.ok(u > 3 && u < w - 3 && v > 3 && v < h - 3);
    const dx = u - x, dy = v - y, length = dx ** 2 + dy ** 2;
    assert.ok(length >= 99);
    for (const [other, button] of Object.entries(spots)) {
      if (other === key) continue;
      const a = dims[other].width / 2, b = dims[other].height / 2;
      assert.ok(button.x > a && button.x < w - a && button.y > b && button.y < h - b);
      for (let i = 0; i <= 100; i++) {
        assert.ok(Math.abs(x + dx * i / 100 - button.x) > a + 2 ||
          Math.abs(y + dy * i / 100 - button.y) > b + 2, key + ' crosses ' + other);
      }
    }
    // Independent of the placement grid. Project every vertex of every visible ingredient.
    let nearest = Infinity, foreign = Infinity;
    for (const { family, mesh, fold } of motion.data.all) {
      if (fold || !mesh.visible || !mesh.isMesh) continue;
      matrix.multiplyMatrices(project, mesh.matrixWorld);
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(matrix);
        const px = (1 + point.x) * w / 2, py = (1 - point.y) * h / 2;
        if (family === key) nearest = Math.min(nearest, (px - u) ** 2 + (py - v) ** 2);
        else {
          const t = Math.max(0, Math.min(1, ((px - x) * dx + (py - y) * dy) / length));
          foreign = Math.min(foreign, (px - x - t * dx) ** 2 + (py - y - t * dy) ** 2);
        }
      }
    }
    assert.ok(nearest <= 7.01 ** 2 && foreign > 4 ** 2, key + ' must point to its own ingredient');
  }
}

for (const type of ['rampon', 'bianca']) {
  test(type + ' leaders avoid other groups and labels in all three arrangements', async () => {
    const shelf = createSaladShelf();
    try {
      for (let variant = 0; variant < 3; variant++) {
        const piece = { id: type + variant, type, variant };
        const template = shelf.templates[type].variant(piece);
        const detail = await createDetailedSalad(piece, template, { fresh: true, quality: true });
        try {
          const motion = createMotion(detail, true);
          for (const screen of screens) {
            const camera = new PerspectiveCamera(38, screen.w / screen.h, 0.003, 6);
            const view = { zoom: 1.067, yaw: 0, elevation: 1.008, x: 0, y: 0 };
            motion.fit(camera.aspect);
            lensGuide({ template }, motion, view);
            motion.seek(1, 0.75, 0.75);
            detail.model.updateMatrixWorld(true);
            frameFlight(camera, { template }, motion, view, {
              progress: 1, view: { yaw: 0, elevation: 0, x: 0, y: 0, zoom: 1 },
            });
            const dims = Object.fromEntries(Object.keys(namesFor(type)).map((key, i) =>
              [key, { width: screen[type][i], height: 38 }]));
            checkLeaders(camera, motion, screen, dims);
          }
        } finally {
          detail.dispose();
        }
      }
    } finally {
      shelf.dispose();
    }
  });
}
