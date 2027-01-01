import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { Box3, Group, Matrix4, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { decemberVisit } from '../src/content/fr.js';
import { overlapsFootprint } from '../src/features/visit/floorGeometry.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { roomSpaceFactory } from '../src/features/visit/mobile/obstacles.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { room, roomViews } from '../src/features/visit/room/plan.js';
import { placeTakeAway } from '../src/features/visit/room/takeAway/display.js';
import { batchKitchen } from '../src/features/visit/room/takeAway/kitchen/batches.js';
import { leave, staff } from '../src/features/visit/room/takeAway/kitchen/forms.js';
import { drawRoster, page, tableRows } from '../src/features/visit/room/takeAway/kitchen/planning.js';
import { days, employees, rosters } from '../src/features/visit/room/takeAway/kitchen/shifts.js';
import { handWash, scullery } from '../src/features/visit/room/takeAway/kitchen/sinks.js';
import { spindle, spits } from '../src/features/visit/room/takeAway/kitchen/spits.js';
import { inTakeAway } from '../src/features/visit/room/takeAway/layout.js';

const plan = room.takeAway;
const root = new Group(),
  overhead = new Group();
const { place, fixtures } = roomFixtures(root);
const material = (options) => new MeshStandardMaterial(options);
const shared = Object.fromEntries(
  'frame satin tile pack wood cool led interior cream glass charcoal'.split(' ').map((key) => [key, material()]),
);
shared.letters = () => {};
placeTakeAway({ material }, shared, place, overhead, room);
const editor = createFixtureEditor(root, fixtures, room.bounds, {});
const space = roomSpaceFactory({ room, overhead }, editor, new Map(), () => [])();
const unit = (id) => editor.entries.get('emporter-' + id);
const spec = (id) => plan.units.find((s) => s.id === 'emporter-' + id);
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + ' ≠ ' + b);
after(() => editor.dispose());

// Inspect actual transformed vertices, including the lower detail indices.
// A rotated axis-aligned envelope alone overstates the height of angled rods.
function parts(id, prefix = '') {
  const node = id === 'hotte' ? overhead.children[0] : unit(id).node;
  const matrix = new Matrix4(),
    p = new Vector3(),
    list = [];
  node.traverse((mesh) => {
    mesh.userData.parts?.forEach((name, index) => {
      if (!name.startsWith('emporter-' + prefix)) return;
      mesh.getMatrixAt(index, matrix);
      const box = new Box3(),
        pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) box.expandByPoint(p.fromBufferAttribute(pos, i).applyMatrix4(matrix));
      list.push({ name, box, mesh, at: new Vector3().setFromMatrixPosition(matrix) });
    });
  });
  assert.ok(list.length, id + '/' + prefix);
  return list;
}
function bounds(id, prefix = '') {
  return parts(id, prefix).reduce((all, p) => all.union(p.box), new Box3());
}

test('the juice cart, press, drawers and wheels leave the 910 mm entrance clear', () => {
  const table = spec('plancha'),
    bin = spec('bac'),
    press = spec('presse-agrumes');
  near(table.depth - table.d / 2 - bin.depth - bin.d / 2, 0.91);
  near(press.depth - press.d / 2, 3.554);
  near(plan.wall - (press.depth + press.d / 2), 0.002);
  const cartBack = worldBounds('presse-agrumes').max.z;
  near(plan.origin.z + plan.wall - cartBack, 0.002);
  for (const hit of press.hitBoxes) near(hit.d, press.d);
  const contacts = editor.footprints().filter((p) => ['emporter-mur', 'emporter-presse-agrumes'].includes(p.id));
  assert.equal(contacts.length, 2);
  assert.ok(!overlapsFootprint(...contacts));
  for (const id of ['plancha', 'bac', 'presse-agrumes', 'four', 'rotissoire']) {
    const box = bounds(id),
      s = spec(id);
    near(box.min.y, 0);
    assert.ok(box.max.y <= s.height + 0.00001, id + ' upper edge ' + box.max.y);
    assert.ok(
      box.max.z <= s.d / 2 + 0.00001 && box.min.z >= -s.d / 2 - 0.00001,
      id + ' depth ' + box.min.z + ' / ' + box.max.z,
    );
    assert.ok(unit(id).fixed);
  }
  near(bounds('plancha', 'gril-contact').min.y, 0.906);
  near(bounds('plancha', 'caisse-pliante').min.y, bounds('plancha', 'plateau-blanc').max.y);
  near(bounds('presse-agrumes', 'reservoir').min.y, 0.722);
  assert.equal(parts('plancha', 'tiroir-entree').filter((p) => p.box.max.y - p.box.min.y > 0.2).length, 3);
  assert.ok(bounds('presse-agrumes', 'croix').max.z < bounds('presse-agrumes', 'capot').max.z);
  const aisle = inTakeAway(plan, 5.62, 2.99);
  assert.ok(editor.pathOpen(aisle.x, aisle.z) && space.clear(new Vector3(aisle.x, 1.57, aisle.z), true));
});

test('the rotisserie has a real axle, pairs of hubs, suspended spits and a clear front pane', () => {
  const name = 'rotissoire';
  const axis = bounds(name, 'axe'),
    discs = parts(name, 'disque').filter((p) => p.mesh.geometry.type === 'ExtrudeGeometry');
  assert.equal(discs.length, 2);
  near(axis.min.x, spindle.x - spindle.half);
  near(axis.max.x, spindle.x + spindle.half);
  for (const { at } of discs) {
    near(at.y, spindle.y);
    near(at.z, spindle.z);
  }
  const birds = parts(name, 'poulet-'),
    portions = parts(name, 'pilons');
  assert.equal(birds.length, 14);
  assert.equal(portions.length, 1);
  const pane = parts(name, 'vitre-gril').find((p) => p.mesh.material.transparent);
  const post = bounds(name, 'support-avant');
  assert.equal(spits.length, 6);
  for (const item of birds) {
    const { box, at } = item;
    const row = spits[Number(item.name.split('-')[2])];
    near(at.y, spindle.y + row.y);
    near(at.z, spindle.z + row.z);
    assert.ok(box.containsPoint(at));
    assert.ok(parts(name, 'broche').some((p) => p.box.containsPoint(at)));
  }
  const food = [...birds, ...portions];
  for (const [i, { box, name }] of food.entries()) {
    assert.ok(!box.intersectsBox(axis) && !box.intersectsBox(post), name);
    assert.ok(box.min.x > axis.min.x + 0.012 && box.max.x < axis.max.x - 0.012, name);
    assert.ok(box.max.z < pane.box.min.z - 0.035 && box.min.z > -0.338, name + ' door');
    assert.ok(box.min.y > 1.04 && box.max.y < 1.727, name + ' tray and lights');
    for (const j of food.slice(i + 1)) assert.ok(!box.intersectsBox(j.box), name + ' vs ' + j.name);
  }
  assert.ok(bounds('rotissoire', 'panier-broche').intersectsBox(portions[0].box));
  assert.equal(parts(name, 'manique').filter((p) => p.mesh.geometry.type === 'SphereGeometry').length, 4);
});

test('the control panels face opposite edges, the oven has racks in front of its fan and supported supplies', () => {
  const upper = parts('four', 'vitre-four').find((p) => p.mesh.material.transparent);
  assert.ok(bounds('four', 'panneau-four').max.x < upper.box.min.x);
  assert.ok(bounds('rotissoire', 'panneau-gril').min.x > spindle.x + 0.36);
  const fan = bounds('four', 'ventilateur'),
    slide = bounds('four', 'glissieres');
  assert.ok(fan.max.z < slide.min.z && slide.max.z < upper.box.min.z);
  near(bounds('four', 'stock-four').min.y, 0.121);
  assert.ok(bounds('four', 'stock-four').max.y < 0.806);
  assert.ok(bounds('four', 'pinces').min.y <= bounds('four', 'four').max.y + 0.001);
});

test('three mesh intakes and two lamps share a hood, leaving the grill to its own flue', () => {
  const filters = parts('hotte', 'filtre'),
    lamps = parts('hotte', 'spot-hotte');
  assert.equal(filters.length, 3);
  assert.equal(lamps.filter((p) => p.mesh.material === shared.led).length, 2);
  for (const [i, { at }] of filters.entries()) {
    near(at.x, plan.hood.filterCenters[i]);
    near(at.z, -plan.hood.filterDepth);
  }
  const pipe = bounds('hotte', 'conduit-rotissoire');
  near(pipe.min.y, spec('rotissoire').height);
  near(pipe.max.y, room.ceiling);
  assert.ok(pipe.max.x < plan.hood.u0);
  assert.equal(
    parts('hotte', 'conduits').filter(
      (p) => p.box.max.y - p.box.min.y > 0.1 && p.mesh.geometry.type === 'CylinderGeometry',
    ).length,
    2,
  );
});

const kitchenViews = [
  'presseAtelier',
  'planchaAtelier',
  'fourAtelier',
  'rotissoireAtelier',
  'pouletsBroche',
  'hotteAtelier',
  'plongeEntree',
  'pesageAtelier',
  'batteurAtelier',
  'petitMateriel',
  'tableAtelier',
  'emballageAtelier',
  'coupeLegumes',
  'faitoutAtelier',
  'plongeAtelier',
  'douchetteAtelier',
  'laveVaisselle',
  'chariotAtelier',
  'planchesAtelier',
  'tableauAtelier',
  'planningPrimeurs',
  'planningTakeAway',
  'congesAtelier',
  'releveAtelier',
  'consignesAtelier',
  'tachesAtelier',
  'fichesAtelier',
];
test('every authored kitchen close-up has a clear lens, a walkable return and a French name', () => {
  const views = roomViews();
  for (const key of kitchenViews) {
    const { eye, start } = views[key];
    assert.ok(decemberVisit.views[key]);
    assert.ok(space.clear(new Vector3(...eye)), key + ' lens');
    assert.ok(editor.pathOpen(start.x, start.z), key + ' walking start');
    assert.ok(space.clear(new Vector3(start.x, 1.57, start.z), true), key + ' touch start');
  }
  assert.deepEqual(
    Object.keys(views).slice(Object.keys(views).indexOf('sortieAtelier') + 1, Object.keys(views).indexOf('gifts')),
    kitchenViews,
  );
});

function verifyBowl(id, prefix, idx, expected) {
  const { node } = unit(id);
  node.updateWorldMatrix(true, true);
  const box = bounds(id, prefix + '-cuve-' + idx),
    drain = bounds(id, prefix + '-bonde-' + idx);
  const center = box.getCenter(new Vector3());
  near(box.max.x - box.min.x, expected.w);
  near(box.max.z - box.min.z, expected.d);
  near(box.min.y, plan.top - expected.h);
  near(drain.min.y, box.min.y);
  near(box.max.y, plan.top + 0.003);
  // Fire through the finished deck, not just the imported profile. The
  // first hit inside the rim must be on the bottom, including under taps.
  for (const side of [-1, 0, 1]) {
    const point = center.clone();
    point.x += side * expected.w * 0.19;
    point.z += 0.091;
    point.y = plan.top + 0.013;
    const ray = new Raycaster(point.applyMatrix4(node.matrixWorld), new Vector3(0, -1, 0));
    const hits = ray.intersectObject(node, true);
    assert.ok(hits.length);
    near(hits[0].point.y, box.min.y);
  }
  return box;
}

test('the small left hand basin and large right basin are open down to independent strainers', () => {
  assert.ok(handWash[0].w < handWash[1].w);
  const left = verifyBowl('preparation', 'evier', 0, handWash[0]);
  const right = verifyBowl('preparation', 'evier', 1, handWash[1]);
  assert.ok(left.max.x < right.min.x);
  for (const [name, box] of [
    ['robinet-court', left],
    ['mitigeur', right],
  ]) {
    const tap = bounds('preparation', name);
    near(tap.min.y, plan.top);
    assert.ok(tap.min.x > box.min.x && tap.max.x < box.max.x && tap.max.z > box.min.z);
  }
  near(bounds('preparation', 'lingettes').min.y, plan.top);
  near(bounds('preparation', 'reserve-gants').min.y, plan.top + 0.11);
  assert.ok(bounds('preparation', 'papier').max.y < 1.49);
  assert.ok(!bounds('preparation', 'papier').intersectsBox(bounds('preparation', 'savon')));
  near(bounds('bac', 'roues-bac').min.y, 0);
  assert.ok(bounds('bac', 'volet-bac').max.y > 0.968);
});

test('two and only two scale stations have a platform, column, paired screens, printer and power', () => {
  const scales = plan.prep.filter((p) => p.id.startsWith('balance-'));
  assert.deepEqual(
    scales.map((p) => p.id),
    ['balance-entree', 'balance-fond'],
  );
  for (const { id, u, h, w } of scales) {
    const get = (suffix) => bounds('preparation', id + '-' + suffix);
    const plate = get('plateforme'),
      face = get('ecran'),
      back = get('dos');
    near(plate.min.y, plan.top);
    near(get('colonne').min.y, plan.top);
    assert.ok(back.max.z < face.min.z && face.max.y <= plan.top + h);
    const cx = spec('preparation').u - u;
    assert.ok(face.min.x >= cx - w / 2 && face.max.x <= cx + w / 2);
    assert.ok(get('imprimante').min.x > cx && get('imprimante').max.y < face.min.y);
    assert.ok(get('cable').min.y >= plan.top - 0.0001);
  }
  assert.equal(
    parts('preparation', 'aeration').filter(
      (p) => p.mesh.geometry.type === 'PlaneGeometry' && p.box.max.y - p.box.min.y > 0.3,
    ).length,
    2,
  );
});

test('benchtop appliances, both loose plugs and stationery rest on the correct surfaces', () => {
  const get = (name) => bounds('preparation', name);
  for (const p of [
    'socle-blender',
    'socle-robot',
    'base-coupe',
    'derouleur',
    'portable',
    'fiche-blanche',
    'fiche-noire',
  ]) {
    near(get(p).min.y, plan.top);
  }
  for (const p of ['gourde', 'jus-atelier', 'gants', 'pesee-appoint', 'stylos', 'pinces-prix', 'rouleau-etiquettes']) {
    near(get(p).min.y, plan.top + 0.11, 0.0006);
  }
  assert.equal(
    parts('preparation', 'gants').filter(
      (p) => p.mesh.geometry.type !== 'PlaneGeometry' && p.box.max.y - p.box.min.y > 0.05,
    ).length,
    2,
  );
  assert.ok(get('couvercle-blender').min.y < get('bol-blender').max.y);
  assert.ok(get('couvercle-blender').max.y > get('bol-blender').max.y);
  assert.ok(get('protection-robot').max.x - get('protection-robot').min.x < 0.31);
  assert.ok(get('derouleur').max.z < get('portable').min.z);
  assert.ok(get('goulotte-large').max.x < get('goulotte-ronde').min.x);
  assert.ok(get('sortie-coupe').max.z > get('moteur-coupe').max.z);
  assert.ok(get('levier-coupe').max.y < plan.top + 0.52);
  // A 1.35 m strip between the appliances remains available along the edge.
  const bench = spec('preparation');
  near(bench.depth + bench.d / 2, 1.89);
  const free = new Box3(
    new Vector3(bench.u - 3.29, 0.917, 1.215 - bench.depth),
    new Vector3(bench.u - 1.94, 1.33, 1.88 - bench.depth),
  );
  for (const p of parts('preparation')) assert.ok(!p.box.intersectsBox(free), p.name);
});

function worldBounds(id, prefix = '') {
  const node = unit(id).node;
  node.updateWorldMatrix(true, false);
  return bounds(id, prefix).applyMatrix4(node.matrixWorld);
}

test('the wall sink reverses basin sizes, separates the spray and the little tap and keeps the liner on the bottom', () => {
  const big = verifyBowl('plonge', 'plonge', 0, scullery[0]);
  const little = verifyBowl('plonge', 'plonge', 1, scullery[1]);
  assert.ok(big.max.x < little.min.x && scullery[0].w > scullery[1].w);
  const hose = bounds('plonge', 'ressort'),
    nozzle = bounds('plonge', 'pommeau');
  assert.ok(hose.max.y > 1.77 && hose.max.y < 1.81 && hose.max.x < little.min.x);
  near(bounds('plonge', 'douche').min.y, plan.top);
  const spout = bounds('plonge', 'robinet-plonge');
  near(spout.min.y, plan.top);
  assert.ok(spout.min.x > little.min.x && spout.max.x < little.max.x);
  const grid = bounds('plonge', 'grille-evier');
  near(grid.min.y, little.min.y);
  assert.ok(grid.min.x > little.min.x + 0.04 && grid.max.x < little.max.x - 0.04);
  assert.ok(grid.min.z > little.min.z + 0.04 && grid.max.z < little.max.z - 0.04);
  assert.ok(grid.max.y < little.max.y);
  assert.ok(!grid.intersectsBox(bounds('plonge', 'plonge-bonde-1')));
  assert.ok(nozzle.min.y > plan.top + 0.19 && nozzle.max.y < hose.min.y);
  near(bounds('plonge', 'nettoyant').min.y, plan.top);
  near(worldBounds('plonge', 'plonge-plateau').min.z, plan.origin.z + 3.35);
  for (const part of ['faitout', 'eau', 'grilles-rangees']) near(bounds('meuble-bas', part).min.y, plan.top);
  assert.ok(!worldBounds('meuble-bas', 'faitout').intersectsBox(worldBounds('rotissoire', 'manique')));
  assert.ok(!worldBounds('plonge').intersectsBox(worldBounds('meuble-bas')));
  assert.ok(!worldBounds('plonge').intersectsBox(worldBounds('hobart')));
});

test('four cart wheels, five sets of runners, ten pans and the actual upper board support the stack', () => {
  const cart = bounds('chariot', 'pieds-chariot');
  near(cart.min.y, 0);
  near(cart.max.y, 0.879);
  const tyres = parts('chariot', 'pieds-chariot').filter((p) => p.box.min.y < 0.00001);
  assert.equal(tyres.length, 4);
  let top = 0;
  for (const [i, count] of [3, 1, 2, 2, 2].entries()) {
    const rails = parts('chariot', 'niveau-' + i);
    const pans = parts('chariot', 'bac-inox-' + i).sort((a, b) => a.at.y - b.at.y);
    assert.equal(pans.length, count);
    const first = pans[0].box;
    assert.ok(first.min.y > top);
    const supports = rails.filter((p) => Math.abs(p.box.max.y - first.min.y) < 0.00001);
    for (const side of [-1, 1]) {
      assert.ok(supports.some((p) => p.at.x * side > 0 && p.box.min.x <= side * 0.126 && p.box.max.x >= side * 0.126));
    }
    for (let j = 1; j < count; j++) {
      const prev = pans[j - 1].box,
        inner = pans[j].box;
      assert.ok(inner.min.y < prev.max.y && inner.max.y > prev.max.y);
      assert.ok(inner.min.x > prev.min.x && inner.max.x < prev.max.x);
    }
    top = pans.at(-1).box.max.y;
  }
  assert.ok(top < cart.max.y - 0.028);
  for (const set of ['saladiers', 'ustensiles', 'planches']) near(bounds('chariot', set).min.y, cart.max.y);
  assert.ok(bounds('chariot', 'couvercles').max.y < spec('chariot').height);
  assert.ok(!worldBounds('chariot').intersectsBox(worldBounds('seau')));
  assert.ok(!worldBounds('chariot').intersectsBox(worldBounds('extincteur')));
});

test('the folding steps, brush and supplies fit behind the washer and keep the through route open', () => {
  const side = worldBounds('armoire'),
    washer = worldBounds('hobart', 'caisson-hobart');
  const fire = worldBounds('extincteur'),
    foot = worldBounds('hobart', 'poubelle-grise');
  assert.ok(!foot.intersectsBox(fire) && !foot.intersectsBox(washer));
  for (const thing of ['escabeau', 'brosse', 'stockage-plonge']) {
    const obj = worldBounds('hobart', thing);
    near(obj.min.y, 0);
    assert.ok(obj.min.x > washer.max.x && obj.max.x < side.min.x);
    assert.ok(!obj.intersectsBox(fire) && !obj.intersectsBox(foot));
    assert.ok(!space.clear(obj.getCenter(new Vector3())));
  }
  near(bounds('extincteur', 'bouteille-feu').min.y, bounds('extincteur', 'extincteur').min.y + 0.02);
  assert.ok(bounds('hobart', 'levage').max.z > bounds('hobart', 'cloche-hobart').max.z);
  assert.ok(bounds('hobart', 'commandes-hobart').max.y <= 1.720001);
  near(side.max.y, 1.94);
  near(side.min.z, plan.origin.z + 2.545);
  near(worldBounds('armoire').min.x, plan.origin.x - 0.26);
  for (let u = 0.997; u <= 3.4; u += 0.01) {
    const p = inTakeAway(plan, u, 2.443);
    assert.ok(editor.pathOpen(p.x, p.z) && space.clear(new Vector3(p.x, 1.57, p.z), true));
  }
});

test('the printed periods span several pages, each with its own Monday to Sunday', () => {
  const [left, right] = rosters;
  assert.deepEqual(days, ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']);
  assert.deepEqual(left.printRange, ['28/12/2026', '17/01/2027']);
  assert.deepEqual(right.printRange, ['07/12/2026', '03/01/2027']);
  assert.deepEqual(left.dates, [
    '04/01/2027', '05/01/2027', '06/01/2027', '07/01/2027', '08/01/2027', '09/01/2027', '10/01/2027',
  ]);
  assert.deepEqual(right.dates, [
    '28/12/2026', '29/12/2026', '30/12/2026', '31/12/2026', '01/01/2027', '02/01/2027', '03/01/2027',
  ]);
  assert.deepEqual(rosters.map((r) => r.page), ['2/3', '4/4']);
  assert.ok(left.d < right.d && left.z > right.z);
  assert.ok(page.w > right.d - left.d && page.w - (right.d - left.d) < 0.008);
  const names = (r) => r.rows.map(({ employee }) => employee.name ?? employee.label);
  assert.deepEqual(names(left), [
    'Tiago Ferreira', 'Artiom Volkov', 'Beatriz Moreira', 'Miguel Almeida', 'Renfort', 'Leonor Teixeira',
  ]);
  assert.deepEqual(names(right), ['Arben Krasniqi', 'Inês Carvalho']);
  assert.equal(left.rows[4].employee.name, undefined);
  assert.deepEqual(tableRows(left).map((row) => row.number), ['1', '2', '3', '4', '–', '5']);
});

test('each work interval and explicit break reconciles with the printed day and week, except for leave credit', () => {
  const [left, right] = rosters;
  const minutes = (time) => {
    assert.match(time, /^\d{1,2}:[0-5]\d$/);
    const [h, m] = time.split(':').map(Number);
    return 60 * h + m;
  };
  for (const roster of rosters) {
    const fruit = roster === left;
    const counts = { work: 0, pause: 0, off: 0, vacation: 0, blank: 0, minutes: 0 };
    for (const { employee, days: week, printedWeek } of roster.rows) {
      assert.equal(week.length, 7);
      let credit = 0, worked = 0;
      for (const { entries, status, printed, worked: stored } of week) {
        let daily = 0;
        if (status === 'work') {
          assert.equal(entries.length % 2, 1);
          for (const [i, [start, end, job]] of entries.entries()) {
            assert.ok(minutes(start) < minutes(end) && minutes(end) < 1440);
            if (i) assert.equal(start, entries[i - 1][1]);
            if (i % 2) {
              assert.equal(job, 'Pause');
              counts.pause++;
            } else {
              assert.equal(job, fruit ? 'Vente' : 'Grill F');
              counts.work++;
              daily += minutes(end) - minutes(start);
            }
          }
        } else {
          assert.deepEqual(entries, []);
          if (status === 'Vacances') {
            assert.equal(employee, employees.miguel);
            assert.equal(printed, '2:31');
            counts.vacation++;
          } else if (status === 'Jour congé') counts.off++;
          else {
            assert.equal(status, '');
            counts.blank++;
          }
        }
        assert.equal(daily, stored);
        if (status !== 'Vacances') assert.equal(daily, minutes(printed));
        credit += minutes(printed);
        worked += daily;
      }
      assert.equal(week[6].status, '');
      if (!fruit) assert.equal(week[4].status, '');
      if (employee === employees.miguel) {
        assert.deepEqual(week.map((day) => day.status), [...Array(5).fill('Vacances'), 'Jour congé', '']);
        assert.equal(worked, 0);
        assert.equal(credit, minutes('12:35'));
        assert.equal(printedWeek, '12:36');
      } else {
        assert.equal(credit, worked);
        assert.equal(worked, minutes(printedWeek));
      }
      counts.minutes += worked;
    }
    assert.deepEqual(counts, fruit
      ? { work: 53, pause: 33, off: 6, vacation: 5, blank: 11, minutes: 8340 }
      : { work: 15, pause: 7, off: 2, vacation: 0, blank: 4, minutes: 4040 });
  }
  assert.deepEqual(left.rows.map((row) => row.printedWeek), ['27:00', '39:00', '42:00', '12:36', '8:45', '22:15']);
  assert.deepEqual(right.rows.map((row) => row.printedWeek), ['36:50', '30:30']);
  const [tiago, artiom, , , relief, leonor] = left.rows;
  assert.deepEqual(tiago.days[0].entries, [
    ['06:00', '09:30', 'Vente'], ['09:30', '10:00', 'Pause'], ['10:00', '13:00', 'Vente'],
  ]);
  assert.deepEqual(artiom.days[0].entries, [
    ...tiago.days[0].entries, ['13:00', '15:00', 'Pause'], ['15:00', '17:00', 'Vente'],
    ['17:00', '17:30', 'Pause'], ['17:30', '18:45', 'Vente'],
  ]);
  assert.deepEqual(relief.days.map((d) => d.status), ['', '', '', '', '', 'work', '']);
  assert.equal(leonor.days[4].entries.at(-1)[1], '20:15');
  assert.deepEqual(right.rows[0].days[0].entries, [
    ['05:30', '10:00', 'Grill F'], ['10:00', '10:40', 'Pause'], ['10:40', '15:30', 'Grill F'],
  ]);
  assert.deepEqual(right.rows[0].days[3].entries, [
    ['05:00', '09:00', 'Grill F'], ['09:00', '09:40', 'Pause'], ['09:40', '15:30', 'Grill F'],
  ]);
  assert.deepEqual(right.rows[1].days[5].entries, [['06:00', '11:00', 'Grill F']]);
});

// Collect the actual canvas text calls, including their baselines on the paper.
function printed(draw, ...args) {
  const lines = [];
  const noop = () => {};
  draw({
    fillRect: noop, strokeRect: noop, beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop,
    save: noop, restore: noop, translate: noop, rotate: noop,
    fillText(text, x, y) { lines.push({ text, x, y }); },
  }, ...args);
  return lines;
}

test('the staff list and January requests retain their own people and order without Renfort', () => {
  const roster = printed(staff, 924, 604).map(({ text }) => text);
  const requests = printed(leave, 888, 1216).map(({ text }) => text);
  assert.equal(Object.keys(employees).length, 7);
  assert.deepEqual(roster.slice(roster.indexOf('Fonction') + 1, -1), [
    'Artiom Volkov', 'Fruits / Légumes', 'Vente',
    'Beatriz Moreira', 'Fruits / Légumes', 'Vente',
    'Leonor Teixeira', 'Fruits / Légumes', 'Vente',
    'Tiago Ferreira', 'Fruits / Légumes', 'Vente',
    'Miguel Almeida', 'Fruits / Légumes', 'Vente',
    'Arben Krasniqi', 'Take Away', 'Vente',
    'Inês Carvalho', 'Take Away', 'Vente',
  ]);
  assert.ok(requests.includes('Janvier 2027'));
  assert.deepEqual(requests.slice(requests.indexOf('Période') + 1, -1), [
    'Arben Krasniqi', '11.01.2027', 'Matin',
    'Leonor Teixeira', '18.01.2027', 'Journée',
    'Inês Carvalho', '26.01.2027', 'Après-midi',
  ]);
});

test('a ray through each name, weekday and shift reaches that one curved physical sheet before the trim, magnet or equipment', () => {
  const board = unit('planning').node;
  board.updateWorldMatrix(true, true);
  const obstacles = ['planning', 'preparation', 'chariot', 'seau'].map((id) => unit(id).node);
  const camera = new PerspectiveCamera(14, 2.123, 0.023, 68);
  for (const [i, roster] of rosters.entries()) {
    const { eye, target, fov } = roomViews()[i === 0 ? 'planningPrimeurs' : 'planningTakeAway'];
    camera.position.fromArray(eye);
    camera.lookAt(new Vector3(...target));
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const hits = parts('planning', 'feuille-' + roster.id);
    assert.equal(hits.length, 1);
    const { mesh } = hits[0],
      matrix = new Matrix4();
    mesh.getMatrixAt(0, matrix);
    matrix.premultiply(mesh.matrixWorld);
    assert.equal(mesh.geometry.userData.sheet.id, roster.id);
    const cast = (x, y) => {
      const point = new Vector3((x / page.pixels - 0.5) * page.w, (0.5 - y / page.lines) * page.h, 0).applyMatrix4(
        matrix,
      );
      const view = point.clone().project(camera);
      assert.ok(Math.abs(view.x) < 0.995 && Math.abs(view.y) < 0.995, roster.id + ' lens');
      const ray = new Raycaster(camera.position, point.sub(camera.position).normalize());
      const hit = ray.intersectObjects(obstacles, true).find((r) => !r.object.material.transparent);
      assert.equal(hit?.object?.geometry.userData.sheet?.id, roster.id, [x, y, hit?.object?.name].join('/'));
    };
    const lines = printed(drawRoster, roster);
    const rows = tableRows(roster);
    assert.equal(rows.at(-1).bottom, i ? 500 : 1138);
    assert.equal(lines.filter((l) => l.text === 'Total').length, rows.length);
    assert.equal(lines.filter((l) => l.text.endsWith(' Pause')).length, i ? 7 : 33);
    assert.ok(lines.some((l) => l.text === 'Groupe : ' + roster.caption));
    for (const date of roster.dates) assert.ok(lines.some((l) => l.text === date));
    for (const { text, x, y } of lines) {
      if (y > rows.at(-1).bottom) continue; // Footer below the close-up.
      cast(x, y - 7);
      if (x >= 449 && x < 1877) {
        for (const dx of [-88, 88]) cast(x + dx, y - 7);
      } else if (x === 215) {
        cast(x + 95, y - 7);
        cast(x + 210, y - 7);
      } else if (x > 1877) {
        cast(x + 37, y - 7);
      }
      if (text.startsWith('Planning de travail')) {
        for (const dx of [400, 800, 900, 1030]) cast(x + dx, y - 23);
      }
    }
    for (const { member, top, subtotal, leading } of rows) {
      assert.ok(lines.some((l) => l.text === member.employee.label && l.y === top + 22));
      assert.ok(lines.some((l) => l.text === member.printedWeek && l.x === 1930.5 && l.y === subtotal + 21));
      member.days.forEach((day, j) => {
        const cell = lines.filter((l) => l.x === 551 + 204 * j && l.y > top && l.y < subtotal);
        assert.equal(cell.length, day.entries.length || Number(Boolean(day.status)));
        if (day.entries.length) assert.ok(top + 22 + (day.entries.length - 1) * leading < subtotal);
        else if (day.status) assert.equal(cell[0].text, day.status);
        assert.ok(lines.some((l) => l.text === day.printed && l.x === 551 + 204 * j && l.y === subtotal + 21));
      });
    }
  }
});

test('the notice board, mixer group and two strips of tape are on the intended individual walls', () => {
  const names = (id) =>
    parts(id, 'feuille-')
      .map((p) => p.mesh.geometry.userData.sheet.id)
      .sort();
  assert.deepEqual(names('planning'), ['calendrier', 'conges', 'fruits', 'note-decoupe', 'releve', 'suivi', 'takeout']);
  assert.deepEqual(names('preparation'), [
    'decoupe',
    'equipe',
    'fond-repertoire',
    'nettoyage',
    'note-balance',
    'repertoire',
    'taches',
  ]);
  assert.deepEqual(names('plonge'), ['rappel-plonge']);
  assert.equal(parts('preparation', 'ruban').length, 2);
  assert.equal(parts('planning', 'ruban').length, 2);
  assert.ok(bounds('planning', 'feuille-fruits').min.z > bounds('planning', 'feuille-takeout').max.z);
  assert.ok(bounds('planning', 'feuille-conges').min.z > bounds('planning', 'feuille-calendrier').max.z);
  assert.ok(bounds('preparation', 'feuille-equipe').min.z > bounds('preparation', 'feuille-nettoyage').max.z);
  const a = bounds('preparation', 'feuille-equipe'),
    b = bounds('preparation', 'feuille-taches');
  assert.ok(a.max.x < b.min.x);
  assert.ok(worldBounds('planning').min.x >= plan.origin.x - 0.282001);
});

test('static cabinet packing keeps the glass, roasts, editor proxy and paper separate and releases its buffers', () => {
  const triangles = (node) =>
    node.children.reduce((n, m) => {
      if (!m.isInstancedMesh) return n;
      return n + (m.count * (m.geometry.index?.count ?? m.geometry.attributes.position.count)) / 3;
    }, 0);
  const originals = fixtures.map(({ node }) => ({ node, children: [...node.children], count: triangles(node) }));
  const protectedNodes = fixtures.filter(({ node }) => !node.userData.kitchen);
  const before = unit('rotissoire').node.children.length;
  const undo = batchKitchen(fixtures);
  const buffers = new Set(),
    disposed = new Set();
  try {
    for (const { node, children, count } of originals) {
      assert.equal(triangles(node), count, node.name);
      if (protectedNodes.some((f) => f.node === node)) {
        assert.deepEqual(
          node.children.map((m) => m.uuid),
          children.map((m) => m.uuid),
        );
        continue;
      }
      for (const child of children) {
        if (child.material?.transparent || child.geometry?.userData.detailOffsets || child.geometry?.userData.sheet)
          assert.ok(node.children.includes(child), node.name);
      }
      for (const child of node.children) {
        if (children.includes(child)) continue;
        buffers.add(child.geometry);
        child.geometry.addEventListener('dispose', (e) => disposed.add(e.target));
        const p = child.geometry.attributes.position;
        assert.ok(p.count > 0 && p.count === child.geometry.attributes.normal.count);
        assert.ok(p.array.every(Number.isFinite));
        assert.ok(child.geometry.index.array.every((i) => i < p.count));
      }
    }
    assert.ok(unit('rotissoire').node.children.length < before);
    assert.ok(buffers.size > 10);
  } finally {
    undo();
  }
  assert.equal(disposed.size, buffers.size);
  for (const { node, children } of originals)
    assert.deepEqual(
      node.children.map((m) => m.uuid),
      children.map((m) => m.uuid),
    );
});

test('the spare rack clears the rotisserie flue and hanging utensils have a separate upper collision shape', () => {
  const rack = bounds('hotte', 'support-broches'),
    pipe = bounds('hotte', 'conduit-rotissoire');
  near(rack.min.y, spec('rotissoire').height);
  assert.ok(rack.max.z < pipe.min.z);
  const tools = bounds('mur', 'suspension');
  const guard = spec('mur').hitBoxes[1];
  assert.ok(tools.min.x > guard.x - guard.w / 2 && tools.max.x < guard.x + guard.w / 2);
  assert.ok(tools.max.z < guard.z + guard.d / 2);
  assert.ok(tools.min.y > guard.base && tools.max.y < guard.height);
  assert.ok(!space.clear(worldBounds('mur', 'suspension').getCenter(new Vector3())));
});
