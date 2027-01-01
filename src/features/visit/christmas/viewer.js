import { withSaladInspection } from '../focus/saladMode.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createHudScene } from '../hud/hudScene.js';
import { departmentBounds } from '../departmentLayout.js';
import { marketShiftZ } from '../salads/marketPosition.js';
import { containsFootprint, coversFloor, halfExtents, localOffset, overlapsFootprint, worldOffset } from '../floorGeometry.js';
import { createFixtureEditor } from '../fixtureEditor.js';
import { defaultDecemberLayout, maxCopies, openLayoutStorage, parseLayout } from '../layoutStorage.js';
import { createLayoutHistory } from '../layoutHistory.js';
import { nearbyPose } from '../sceneCopies.js';
import { createCameraNavigation, overviewFov } from './cameraNavigation.js';
import { originalItems, standBounds, types } from './layout.js';
import { makeMaterials } from './materials.js';
import { makeTree } from './tree.js';
import { buildWorld } from './world.js';
import { room } from '../room/plan.js';
import { restoreDairyLayout } from '../room/cremerie/restore.js';
import { restoreCoffeeLayout } from '../room/sortie/coffeeLayout.js';
import { christmasFixtures, treeFixture } from './fixtures.js';
import { createInventory } from './inventory.js';
import { itemTop, noelBounds, onSurface, placementOnRay, placementSurfaces, rearrange, supportedHeight, withinAisle } from './arrangement.js';

const clamp = THREE.MathUtils.clamp;
const walkingKeys = {
  ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'forward', KeyZ: 'forward', KeyS: 'back',
  KeyA: 'strafeLeft', KeyQ: 'strafeLeft', KeyD: 'strafeRight',
};
const editingFields = 'dialog, input, textarea, select, [contenteditable]';

export async function openChristmasViewer(canvas, {
  signal, showDepartment, december = false, startSpot = 'aisle', initialLayout, onLayoutChange, onFailure, onView, onSpot, onSelection, onCount, onShake,
  touchNavigation = false, onBlocked,
  hudLayer, onHudChange, onSaveFailure, onHistoryChange, frameMeter, onFocusChange, onInspectionError, benchmarkOnly = false,
}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const density = Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.60 : 1.65);
  renderer.setPixelRatio(density);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(overviewFov, 1, 0.023, 68);
  const orbit = new OrbitControls(camera, canvas);
  orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  orbit.minDistance = 0.32;
  orbit.maxDistance = showDepartment ? 38 : 17.5;
  orbit.maxPolarAngle = Math.PI - .23;
  orbit.minPolarAngle = .009;
  orbit.zoomToCursor = true;
  orbit.listenToKeyEvents(canvas);

  const cleanup = [], held = new Map();
  const controls = canvas.closest('main') ?? canvas;
  const bounds = december ? room.bounds : showDepartment ? departmentBounds : noelBounds;
  const storage = openLayoutStorage(initialLayout, december);
  const history = createLayoutHistory();
  let materials, tree, inventory, department, film, fixtures, hud, navigation, focus;
  let mobile, resumeAfterEdit;
  const rackEditors = new Map();
  let editing = false;
  let location = december ? startSpot : showDepartment ? 'cart' : 'noel';
  let items = storage.state.christmas ?? originalItems(), selected = null, moving = false, proposed = null, boards = [];
  let placementBlocked = false, stacking = false;
  let frame = 0, last = 0, ready = false, disposed = false, mode = 'free', adjusted = false;
  let gesture = null, bumpTime = -Infinity;
  const raycaster = new THREE.Raycaster(), point = new THREE.Vector2();
  const intersection = new THREE.Vector3();

  function crateEditor(item) {
    return rackEditors.get(item?.kind);
  }

  function placeableBoards(excluded) {
    return [...fixtures.entries.values()].flatMap(({ id, boards = [] }) => {
      if (id === excluded) return [];
      const pose = fixtures.location(id);
      return boards.map((board) => ({ ...board, ...worldOffset(pose, board.x, board.z), yaw: pose.yaw, owner: id }));
    });
  }

  function boardFor(item, boards) {
    return boards.find((support) => item.y >= support.y - 0.027 &&
      (!support.hanging || item.type === 'giftBag' && item.y < .43) && onSurface(item.x, item.z, support, .024));
  }

  function withCarriedItems(id, pose) {
    if (!fixtures.entries.get(id).boards) return items;
    const from = fixtures.location(id);
    const boards = placeableBoards().sort((a, b) => b.y - a.y);
    return items.map((item) => {
      if (boardFor(item, boards)?.owner !== id) return item;
      const { x, z } = localOffset(from, item.x, item.z);
      return { ...item, ...worldOffset(pose, x, z), rotation: item.rotation + pose.yaw - from.yaw };
    });
  }

  function persistLayout(next, remember = true) {
    if (remember && !history.record(storage.state, next)) return;
    storage.replace(next);
    mobile?.layoutChanged();
    hud?.layoutChanged();
    onLayoutChange?.(storage.state);
    onSaveFailure?.(!storage.persisted);
    onHistoryChange?.(history.buttons);
  }

  function save(patch) {
    persistLayout({ ...storage.state, ...patch });
  }

  function selectionKey() {
    if (!selected) return null;
    const editor = crateEditor(selected);
    return { kind: selected.kind, id: editor ? editor.ids[selected.id] : selected.id };
  }

  function resolveSelection(key) {
    if (!key) return null;
    if (!key.kind) return items.find(({ id }) => id === key.id) ?? null;
    if (key.kind === 'fixture') return fixtures.itemById(key.id);
    return crateEditor(key)?.itemById(key.id) ?? null;
  }

  function loadPositions(layout, previous) {
    focus?.releaseSalad?.();
    if (layout.fixtures !== previous?.fixtures || layout.copies !== previous?.copies) {
      fixtures.apply(layout.fixtures, layout.copies);
    }
    if (layout.crates !== previous?.crates || layout.copies !== previous?.copies) {
      loadCrates(layout.crates, layout.copies);
    }
  }

  function restoreDecember(layout, rollback) {
    // Convert the old sparse addresses together, before the next copy,
    // undo or export can combine two generations of salad positions.
    const salads = rackEditors.get('takeaway-salad');
    if (salads?.migrated) {
      const rest = withoutEntries(layout.crates, new Set(salads.ids));
      layout = { ...layout, crates: { ...rest, ...salads.record() } };
    }
    // Repair the aisle first, even if the machine itself was moved there.
    // Nespresso must then see the new locations of all floor obstacles.
    const crates = floorCrates();
    const dairy = restoreDairyLayout(layout, fixtures, crates);
    if (dairy) {
      if (dairy !== layout) loadPositions(dairy, layout);
      const next = restoreCoffeeLayout(dairy, fixtures, dairy.crates === layout.crates ? crates : floorCrates());
      if (next) {
        if (next !== dairy) loadPositions(next, dairy);
        return next;
      }
    }
    // Neither an import nor a draft may retain a partial repair.
    loadPositions(rollback);
    return null;
  }

  function applyLayout(layout, key = selectionKey(), { remember = true, importing = false } = {}) {
    cancelGesture();
    const before = storage.state;
    const previousKey = importing ? selectionKey() : null;
    loadPositions(layout, before);
    if (december && importing) {
      layout = restoreDecember(layout, before);
      if (!layout) {
        select(resolveSelection(previousKey));
        changed();
        return false;
      }
    }
    if (layout.christmas !== before.christmas) showItems(layout.christmas ?? originalItems());
    persistLayout(layout, remember);
    select(resolveSelection(key));
    changed();
    return true;
  }

  function historyStep(direction) {
    if (!editing) return;
    const layout = history[direction]();
    if (layout) applyLayout(layout, selectionKey(), { remember: false });
  }

  function floorCrates(excluded) {
    return [...rackEditors.values()].flatMap((editor) => editor === excluded ? [] : editor.floorCrates());
  }

  function cratesBlock(ray, distance, excluded) {
    for (const editor of rackEditors.values()) {
      if (editor !== excluded && editor.standId !== excluded && editor.pick(ray, undefined, distance - 0.003)) return true;
    }
    return false;
  }

  let pendingSize = null;
  let pendingSpot = null;
  let hasInput = false;
  let borrowed = false;
  function recordFrame() {
    frameMeter?.record(renderer.info.render, Boolean(frame), hasInput);
  }
  function applySize() {
    // Resizing clears the WebGL canvas. Apply the new size in the frame
    // that paints it, so fullscreen and rotation keep the previous image.
    if (pendingSize) {
      renderer.setSize(pendingSize.width, pendingSize.height, false);
      pendingSize = null;
    }
  }
  function renderScene() {
    applySize();
    department?.constrainFree?.(camera, orbit, mode === 'free' && adjusted && !editing);
    department?.prepareView?.(camera, scene.fog);
    renderer.render(scene, camera);
  }

  function requestDraw() {
    if (ready && !disposed && !borrowed && !frame) {
      frameMeter?.requested();
      frame = requestAnimationFrame(draw);
    }
  }
  function draw(time) {
    frame = 0;
    if (disposed) return;
    const dt = Math.min((time - last) / 1000, .225);
    if (focus?.active) {
      applySize();
      if (focus.draw(time)) requestDraw();
      if (focus.active) {
        last = time;
        recordFrame();
        return;
      }
      // Resume the normal scene (including gates and HUD) on this frame.
    }
    // A load cancellation or reduced-motion exit can finish between frames.
    if (pendingSpot !== null) {
      goTo(pendingSpot.key, pendingSpot.link);
      pendingSpot = null;
    }
    if (held.size && !mobile?.active) moveCamera(dt);
    const travelling = mobile?.tick(time);
    if (mode === 'walk' && !mobile) navigation.faceWalkingDirection();
    const shaking = tree.update(time);
    const settling = film?.update(time);
    const opening = department?.reserve?.update(time);
    const animatingHud = hud?.draw(time);
    renderScene();
    last=time;
    if (held.size || travelling || shaking || settling || opening || animatingHud) requestDraw();
    recordFrame();
  }

  function itemFootprint({ type, x, z, rotation }) {
    const [w, , d] = types[type].size;
    return { x, z, w, d, yaw: rotation };
  }

  function stepEffects(x, z) {
    department?.reserve?.bump(camera.position, x, z, performance.now());
    const treePose = fixtures.location('noel-tree');
    const { radius } = fixtures.entries.get('noel-tree');
    const atTree = Math.hypot(x - treePose.x, z - treePose.z) < radius + .135;
    if (atTree && performance.now() - bumpTime > 3200) {
      bumpTime = performance.now();
      shake();
    }
  }
  function fixedPath(x, z, moving = true) {
    if (!moving && department?.reserve && !department.reserve.canStart(x, z)) return false;
    if (moving) stepEffects(x, z);
    if (!containsFootprint(bounds, { x, z, w: 0, d: 0 }) || !fixtures.pathOpen(x, z) ||
        floorCrates().some((crate) => coversFloor(crate, x, z, .135))) return false;
    return !items.some((item) => item.y < .12 && types[item.type].size[1] > .08 &&
      coversFloor(itemFootprint(item), x, z, .12));
  }

  function moveCamera(seconds) {
    const actions = new Set(held.values());
    const forward = Number(actions.has('forward')) - Number(actions.has('back'));
    const strafe = Number(actions.has('strafeRight')) - Number(actions.has('strafeLeft'));
    if (mobile?.active) {
      mobile.input('move', strafe, -forward);
      mobile.input('look', Number(actions.has('right')) - Number(actions.has('left')), 0);
    } else if (mode === 'walk') {
      const turn = Number(actions.has('left')) - Number(actions.has('right'));
      navigation.walk(forward, strafe, turn, seconds);
    } else if (mode === 'free' && (forward || strafe)) {
      navigation.fly(forward, strafe, seconds);
      adjusted = true;
    }
  }

  function start(action, input = action) {
    if (focus?.active || held.has(input) || mode === 'top') return;
    const idle = held.size === 0;
    held.set(input, action);
    if (mobile?.active) { moveCamera(0); return; }
    if (idle) {
      hud?.cancelFocus();
      moveCamera(0.055);
      last = performance.now();
    }
    requestDraw();
  }

  function stop(input) {
    if (held.delete(input) && mobile?.active) moveCamera(0);
  }

  function cameraPose(view, framing) {
    mode = view;
    held.clear();
    gesture = null;
    orbit.enabled = view !== 'walk';
    focus?.resetLens();
    hud?.cancelFocus();
    navigation.setPose(view, location, canvas.clientWidth, framing);
    onView(view);
    if (december) onSpot?.(location);
    requestDraw();
  }
  function view(preset) {
    if (focus?.active) return;
    if (mobile) {
      cancelGesture();
      mobile.view(preset);
      return;
    }
    if (department && mode === 'walk') location = navigation.closestLandmark();
    adjusted = false;
    cancelGesture();
    cameraPose(preset);
  }
  function goTo(spot, link = false) {
    if (!department) return;
    // Links and browser history can change while inspection owns the camera.
    // Keep only the latest destination until the crate is back in the room.
    if (focus?.active) {
      pendingSpot = { key: spot, link };
      return;
    }
    location = spot;
    adjusted = false;
    cancelGesture();
    if (mobile) {
      resumeAfterEdit = null;
      mobile.goTo(spot, link, editing);
      return;
    }
    cameraPose(mode === 'top' ? 'free' : mode);
  }
  function resize() {
    if (borrowed || disposed) return;
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    pendingSize = { width, height };
    hud?.resize(width, height);
    navigation.resize(width, height);
    focus?.resize(width, height);
    if (mobile) {
      if (!ready) {
        mobile.goTo(location, true);
      } else if (!focus?.active) {
        mobile.stop();
        held.clear();
        mobile.resize();
      }
    } else if (!focus?.active && !adjusted && mode !== 'walk') cameraPose(mode);
    requestDraw();
  }
  function zoom(multiplier) {
    if (mode === 'walk' || mobile?.active || focus?.active) return;
    adjusted = true;
    navigation.zoom(multiplier);
    requestDraw();
  }

  function highlight() {
    const active = placing() || Boolean(proposed);
    inventory.highlight(selected?.kind ? null : proposed || selected, active);
    for (const editor of rackEditors.values()) {
      editor.highlight(selected?.kind === editor.kind ? selected.id : undefined, proposed, active, stacking);
    }
    fixtures.highlight(selected?.kind === 'fixture' ? selected.id : undefined, proposed, active);
  }
  function placing() {
    return moving || Boolean(gesture?.drag && gesture.moved);
  }
  function sendSelection() {
    highlight();
    const step = crateEditor(selected)?.step(selected.id);
    const key = selectionKey();
    const isCopy = Boolean(key?.kind && Object.hasOwn(storage.state.copies, key.id));
    onSelection(selected ? { ...selected, moving: placing(), placementBlocked, step, isCopy,
      stacking, action: proposed?.action, targetItem: proposed?.targetItem } : null);
    requestDraw();
  }
  function clearPreview() {
    if (!proposed || !selected) return;
    const editor = crateEditor(selected);
    if (editor) editor.preview(selected.id, null);
    else if (selected.kind === 'fixture') {
      fixtures.preview(selected.id, null);
      if (fixtures.entries.get(selected.id).boards) inventory.show(items);
    } else inventory.preview(selected);
    proposed = null;
  }
  function select(item) {
    clearPreview();
    selected = editing ? item : null;
    moving = placementBlocked = stacking = false;
    sendSelection();
  }
  function aimForPlacement(stack = false) {
    if (!editing || !selected || placing()) return;
    moving = true;
    stacking = stack;
    placementBlocked = false;
    if (!selected.kind) boards = placementSurfaces(items, selected.id, placeableBoards());
    sendSelection();
  }
  function cancelMove() {
    if (!editing || !selected || !placing()) return;
    cancelGesture();
    select(selected);
  }
  function changed() {
    renderer.shadowMap.needsUpdate = true;
    requestDraw();
  }
  function place(item, preserveStack = false) {
    if (!editing || !selected || !item) return;
    if (['x', 'y', 'z', 'rotation', 'tiltX', 'tiltZ'].every((field) => Math.abs(selected[field] - item[field]) < 0.0001)) {
      select(selected);
      return;
    }
    const next = preserveStack ? items.map((piece) => piece.id === item.id ? item : piece) :
      rearrange(items, selected.id, item, placeableBoards());
    commitItems(next, item.id);
  }
  function showItems(next) {
    items = next;
    inventory.show(next);
    onCount(next.length);
  }
  function commitItems(next, id) {
    clearPreview();
    showItems(next);
    save({ christmas: next });
    select(next.find((item) => item.id === id) ?? null);
    changed();
  }
  function saveCrateRecords(editors) {
    const next = { ...storage.state.crates };
    for (const editor of editors) {
      editor.ids.forEach((id) => delete next[id]);
      Object.assign(next, editor.record());
    }
    save({ crates: next });
  }
  function commitCrates(editor, next) {
    proposed = null;
    editor.commit(next);
    saveCrateRecords([editor]);
    select(selected);
    changed();
  }
  function commitFixture(pose) {
    const { id } = selected;
    const from = fixtures.location(id);
    if (['x', 'z', 'yaw'].every((field) => Math.abs(from[field] - pose[field]) < 0.0001)) {
      select(selected);
      return;
    }
    proposed = null;
    const carriesItems = Boolean(fixtures.entries.get(id).boards);
    const next = withCarriedItems(id, pose);
    fixtures.commit(id, pose);
    if (next !== items) showItems(next);
    const record = { ...storage.state.fixtures, [id]: pose };
    save(carriesItems ? { fixtures: record, christmas: items } : { fixtures: record });
    select(selected);
    changed();
  }
  function withoutEntries(record, excluded) {
    return Object.fromEntries(Object.entries(record).filter(([id]) => !excluded.has(id)));
  }
  function remove() {
    if (!editing || !selected) return;
    if (!selected.kind) {
      commitItems(rearrange(items, selected.id, null, placeableBoards()), null);
      return;
    }
    const { id, kind } = selectionKey();
    const layout = storage.state;
    if (!Object.hasOwn(layout.copies, id)) return;
    const excluded = new Set([id]);
    const field = kind === 'fixture' ? 'fixtures' : 'crates';
    const editor = crateEditor(selected);
    if (editor?.removeCopy) {
      const positions = editor.removeCopy(selected.id);
      const crates = { ...withoutEntries(layout.crates, new Set(editor.ids)), ...positions };
      applyLayout({ ...layout, crates, copies: withoutEntries(layout.copies, excluded) }, null);
      return;
    }
    const christmas = kind === 'fixture' ? itemsAfterFixtureRemoval(id) : items;
    applyLayout({
      ...layout, [field]: withoutEntries(layout[field], excluded), copies: withoutEntries(layout.copies, excluded),
      christmas: christmas === items ? layout.christmas : christmas,
    }, null);
  }
  function itemsAfterFixtureRemoval(id) {
    if (!fixtures.entries.get(id).boards) return items;
    const boards = placeableBoards().sort((a, b) => b.y - a.y);
    const displaced = items.filter((item) => boardFor(item, boards)?.owner === id).sort((a, b) => a.y - b.y);
    if (!displaced.length) return items;
    const removed = new Set(displaced.map(({ id }) => id));
    const remaining = items.filter(({ id }) => !removed.has(id));
    const supports = boards.filter(({ owner }) => owner !== id);
    for (const item of displaced) {
      const y = supportedHeight(item.x, item.z, placementSurfaces(remaining, item.id, supports), item.y + 0.002);
      remaining.push({ ...item, y, tiltX: 0, tiltZ: 0 });
    }
    return remaining;
  }
  function turn(direction = 1) {
    if (!editing || !selected) return;
    const editor = crateEditor(selected);
    if (selected.kind) {
      clearPreview();
      moving = false;
      const obstacles = placementObstacles(selected);
      const next = editor ? editor.rotate(selected.id, direction, obstacles) :
        fixtures.rotate(selected.id, direction * Math.PI / 12, obstacles);
      if (next) {
        if (editor) commitCrates(editor, next);
        else commitFixture(next);
      } else {
        placementBlocked = true;
        sendSelection();
      }
    } else {
      place({ ...selected, rotation: (selected.rotation + direction * Math.PI / 6) % (Math.PI * 2) }, true);
    }
  }
  function lift(delta) {
    if (!editing || !selected || selected.kind) return;
    const support = supportedHeight(selected.x, selected.z, placementSurfaces(items, selected.id, placeableBoards()), selected.y + .005);
    const y = clamp(selected.y + delta, delta < 0 ? support : 0, 3.1);
    if (Math.abs(y - selected.y) > .0001) place({ ...selected, y });
  }
  function nudge(dx, dz) {
    if (!editing || !selected || selected.kind) return;
    camera.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    right.y = 0;
    right.normalize();
    const { x, z } = withinAisle(selected.x + right.x * dx - right.z * dz,
      selected.z + right.z * dx + right.x * dz, selected.type, bounds, selected.rotation);
    const available = placementSurfaces(items, selected.id, placeableBoards());
    const before = supportedHeight(selected.x, selected.z, available, selected.y + .01);
    const after = supportedHeight(x, z, available, Math.max(selected.y + .014, before + .065));
    const target = { ...selected, x, z, y: Math.min(3.1, after + Math.max(0, selected.y - before)) };
    if (giftFits(target)) place(target);
  }
  function newId() {
    return globalThis.crypto?.randomUUID?.() || 'objet-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
  }

  function giftCopyPose(item) {
    const shape = itemFootprint(item);
    const surfaces = placementSurfaces(items, item.id, placeableBoards());
    function open(pose, y) {
      const box = { ...shape, ...pose };
      const target = { ...item, ...pose, y };
      return giftFits(target) && !items.some((other) => y < itemTop(other) - 0.002 &&
        itemTop(target) > other.y + 0.002 && overlapsFootprint(box, itemFootprint(other)));
    }
    const originalSurface = surfaces.filter((board) => Math.abs(board.y - item.y) <= 0.008 && !board.hanging);
    if (item.y > 0.012 && originalSurface.length) {
      const beside = nearbyPose(shape, shape, (pose) => originalSurface.some((board) => {
        const relative = localOffset(board, pose.x, pose.z);
        const half = halfExtents(shape, (pose.yaw ?? 0) - (board.yaw ?? 0));
        return board.radius ? Math.hypot(Math.abs(relative.x) + half.x, Math.abs(relative.z) + half.z) <= board.radius :
          Math.abs(relative.x) + half.x <= board.w / 2 && Math.abs(relative.z) + half.z <= board.d / 2;
      }) && open(pose, item.y));
      if (beside) return { x: beside.x, z: beside.z, y: item.y };
    }
    const floor = nearbyPose(shape, shape, (pose) => open(pose, 0) &&
      (mode !== 'walk' || !overlapsFootprint({ ...shape, ...pose }, { x: camera.position.x, z: camera.position.z, w: 0.28, d: 0.28 })));
    return floor ? { x: floor.x, z: floor.z, y: 0 } : null;
  }

  function duplicate() {
    if (!editing || !selected || placing()) return null;
    if (!selected.kind) {
      if (items.length >= 4000) return 'limit';
      const pose = giftCopyPose(selected);
      if (!pose) return 'space';
      const item = { ...selected, ...pose, id: newId() };
      commitItems([...items, item], item.id);
      return 'created';
    }

    const layout = storage.state;
    if (Object.keys(layout.copies).length >= maxCopies) return 'limit';
    const key = selectionKey();
    const editor = crateEditor(selected);
    const obstacles = placementObstacles(selected);
    const pose = editor ? editor.copyDestination(selected.id, obstacles) : fixtures.copyDestination(key.id, obstacles);
    if (!pose) return 'space';
    const id = 'copy-' + newId();
    const source = layout.copies[key.id] ?? key.id;
    const field = editor ? 'crates' : 'fixtures';
    applyLayout({ ...layout, [field]: { ...layout[field], [id]: pose }, copies: { ...layout.copies, [id]: source } },
      { kind: key.kind, id });
    return 'created';
  }

  function add(type) {
    if (december || !editing || !Object.hasOwn(types, type)) return;
    if (department && (location !== 'noel' || mode === 'top')) goTo('noel');
    const viewpoint = mode === 'walk' ? camera.position : orbit.target;
    const offset = navigation.landmarkOffset('noel');
    const baseX = clamp(viewpoint.x, standBounds.left + .28 + offset.x, standBounds.right - .28 + offset.x);
    const centerZ = marketShiftZ + offset.z;
    const rear = camera.position.z < centerZ;
    const [w, , d] = types[type].size;
    for (let trial = 0; trial < 160; trial++) {
      const sx = (trial % 8 - 3.5) * .31, sz = Math.floor(trial / 8) * .22;
      const { x, z } = withinAisle(baseX + sx, centerZ + (rear ? standBounds.back - .42 - sz : standBounds.front + .42 + sz), type, bounds);
      const item = { type, x, y: 0, z, rotation: rear ? Math.PI : 0, tiltX: 0, tiltZ: 0 };
      if (!giftFits(item) || items.some((piece) => piece.y < .085 &&
        Math.abs(piece.x - x) < (types[piece.type].size[0] + w) * .48 + .015 &&
        Math.abs(piece.z - z) < (types[piece.type].size[2] + d) * .48 + .015)) continue;
      item.id = newId();
      commitItems([...items, item], item.id);
      aimForPlacement();
      return;
    }
  }

  function resetCrates(...kinds) {
    if (!editing) return;
    const ids = new Set(kinds.flatMap((kind) => rackEditors.get(kind)?.ids ?? []));
    if (!ids.size) return;
    const layout = storage.state;
    for (const [copy, source] of Object.entries(layout.copies)) {
      if (ids.has(source)) ids.add(copy);
    }
    applyLayout({ ...layout, crates: withoutEntries(layout.crates, ids), copies: withoutEntries(layout.copies, ids) }, null);
  }

  function loadCrates(record, copies) {
    rackEditors.forEach((editor) => editor.load(record, copies));
  }
  function restoreNoel() {
    if (!editing) return;
    if (december) return applyLayout(defaultDecemberLayout(), null);
    const layout = storage.state;
    const ids = new Set(Object.keys(layout.fixtures).filter((id) => id.startsWith('noel-')));
    for (const [copy, source] of Object.entries(layout.copies)) {
      if (source.startsWith('noel-')) ids.add(copy);
    }
    applyLayout({
      ...layout, fixtures: withoutEntries(layout.fixtures, ids), copies: withoutEntries(layout.copies, ids),
      christmas: originalItems(),
    }, null);
  }
  function importArrangement(text) {
    if (!editing) return false;
    const layout = parseLayout(text, december);
    if (!layout) return false;
    for (const editor of rackEditors.values()) {
      if (editor.canLoad && !editor.canLoad(layout.crates, layout.copies)) return false;
      if (editor.accepts && !editor.accepts(layout.crates, layout.copies)) return false;
    }
    return applyLayout(layout, null, { importing: true });
  }
  function inspect() {
    if (!selected || selected.kind) return;
    cancelGesture();
    const size = types[selected.type].size;
    const target = new THREE.Vector3(selected.x, selected.y + size[1] * 0.51, selected.z);
    cameraPose('free', { target, size: Math.max(...size) });
    adjusted = true;
  }
  function shake() {
    tree.shake(performance.now());
    onShake();
    requestDraw();
  }

  function pointerRay(e) {
    const bounds=canvas.getBoundingClientRect();
    point.set(((e.clientX-bounds.left)/bounds.width)*2-1,1-((e.clientY-bounds.top)/bounds.height)*2);
    camera.updateMatrixWorld();
    raycaster.setFromCamera(point,camera);
    return raycaster.ray;
  }
  function placementObstacles(item) {
    const editor = crateEditor(item);
    const solid = editor ? fixtures.floorObstacles() : [];
    solid.push(...floorCrates(editor));
    solid.push(...items.filter(({ y }) => y < .12).map(itemFootprint));
    if (mode === 'walk') solid.push({ x: camera.position.x, z: camera.position.z, w: .28, d: .28 });
    return solid;
  }

  function fixtureBlocks(ray, distance, except, hudRay = false) {
    const limit = distance - 0.003;
    return Boolean(fixtures.pick(ray, { except, limit, blockersOnly: true, hud: hudRay }));
  }

  function giftFits(item) {
    const box = itemFootprint(item);
    if (!containsFootprint(bounds, box)) return false;
    return item.y >= .012 || !fixtures.footprints().concat(floorCrates()).some((solid) => overlapsFootprint(box, solid));
  }

  function targetFor(e, grip) {
    if (!editing || !selected) return null;
    // A stand and its previewed contents must never block their own destination.
    if (selected.kind === 'fixture') clearPreview();
    const ray = pointerRay(e);
    const editor = crateEditor(selected);
    if (editor || selected.kind === 'fixture') {
      const { id } = selected;
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
      const except = editor?.standId ?? id;
      const prop = grip ? null : inventory.pick(ray);
      const blocked = (distance) => fixtureBlocks(ray, distance, except) ||
        cratesBlock(ray, distance, editor ?? id) ||
        Boolean(prop && prop.distance < distance - .003);
      const obstacles = placementObstacles(selected);
      return editor ? editor.destination(ray, id, blocked, obstacles, stacking) :
        fixtures.destination(ray, id, blocked, obstacles, grip);
    }
    const target = placementOnRay(ray, boards, selected, bounds);
    if (!target || !giftFits(target)) return null;
    const distance = intersection.set(target.x, target.y, target.z).distanceTo(ray.origin);
    if (fixtureBlocks(ray, distance) || cratesBlock(ray, distance)) return null;
    return target;
  }
  function hover(e) {
    const previous = proposed;
    const target=targetFor(e, gesture?.grip);
    if (!target) clearPreview();
    proposed=target;
    if (target) {
      const editor = crateEditor(selected);
      if (editor) editor.preview(selected.id, target);
      else if (selected.kind === 'fixture') {
        fixtures.preview(selected.id, target);
        const carried = withCarriedItems(selected.id, target);
        if (carried !== items) inventory.show(carried);
      } else inventory.preview(target);
    }
    highlight();
    const blocked = !target && selected?.kind === 'takeaway-salad';
    if ((target && placementBlocked) || (blocked && !placementBlocked) ||
        previous?.action !== target?.action || previous?.other !== target?.other) {
      placementBlocked = blocked;
      sendSelection();
    }
    requestDraw();
  }
  function pointerDown(e) {
    if (e.button !== 0 || disposed || borrowed || focus?.active || mobile?.active) return;
    if (gesture) { gesture.moved = true; return; }
    // On touch devices the editor toolbar may have just disappeared.
    // Sync the lens before picking, even if ResizeObserver hasn't run yet.
    if (focus && !editing && camera.aspect !== canvas.clientWidth / canvas.clientHeight) resize();
    canvas.focus({ preventScroll: true });
    hud?.cancelFocus();
    const ray = pointerRay(e);
    const unitsPerPixel = 2 * Math.max(0, camera.position.y) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) /
      Math.max(1, canvas.clientHeight);
    const padding = Math.min(.17, unitsPerPixel * (e.pointerType === 'touch' ? 2 : .7));
    const fixture = fixtures.pick(ray, { padding: editing ? padding : 0 });
    const picks = [fixture];
    if (editing) {
      picks.push(inventory.pick(ray));
      for (const editor of rackEditors.values()) picks.push(editor.pick(ray));
    }
    const object = picks.reduce((best, candidate) => candidate && (!best || candidate.distance < best.distance) ? candidate : best, null);
    const filmHit = editing && !moving && !e.shiftKey ? film?.pick(ray) : null;
    const grabbingFilm = Boolean(filmHit && (!object || filmHit.distance < object.distance + .002));
    const hit = object?.item;
    const same = selected && hit?.kind === selected.kind && hit?.id === selected.id;
    const drag = !grabbingFilm && editing && !e.shiftKey && Boolean(!moving && hit && e.pointerType !== 'touch' ||
      same && moving && !hit.kind);
    const grip = drag && hit?.kind === 'fixture' ? fixtures.grab(hit.id, ray, object.distance) : null;
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY,
      moved: false, drag, hit, grip, placement: moving, film: grabbingFilm, unitsPerPixel,
      pressedAt: e.timeStamp,
      inspect: focus && !editing && mode !== 'top' && e.isPrimary && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey &&
        focus.pick(ray, e.pointerType) };
    if (moving && e.pointerType === 'touch' && selected?.kind === 'takeaway-salad') hover(e);
    if (grabbingFilm) film.grab(filmHit.uv);
    if (drag || grabbingFilm) orbit.enabled = false;
    if (drag || grabbingFilm || mode === 'walk') canvas.setPointerCapture(e.pointerId);
  }

  function pointerMove(e) {
    const current = gesture;
    if (!current || e.pointerId !== current.id) {
      if (moving && e.pointerType !== 'touch' && !current) hover(e);
      return;
    }
    const dx = e.clientX - current.x, dy = e.clientY - current.y;
    current.x = e.clientX;
    current.y = e.clientY;
    const startedDrag = !current.moved && Math.hypot(current.x - current.sx, current.y - current.sy) > 6;
    if (startedDrag) current.moved = true;
    // OrbitControls listens on document. Suppress sub-threshold jitter
    // on a potential tap only; a drag or a second finger still reaches it.
    if (current.inspect && !current.moved && mode === 'free') e.stopPropagation();
    if (current.film) {
      film.lift((current.sy - e.clientY) * Math.min(.04, current.unitsPerPixel * 1.3));
      requestDraw();
    } else if (current.drag && current.moved) {
      if (current.hit.kind !== selected?.kind || current.hit.id !== selected?.id) select(current.hit);
      else if (startedDrag) sendSelection();
      if (!current.hit.kind) boards = placementSurfaces(items, selected.id, placeableBoards());
      hover(e);
    } else if (current.placement && proposed?.action && current.moved) {
      clearPreview();
      sendSelection();
    } else if (mode === 'walk' && current.moved) {
      navigation.look(dx, dy);
      requestDraw();
    } else if (december && mode === 'free' && current.moved && orbit.enabled && (dx || dy)) {
      // OrbitControls changes the camera even below its change-event
      // threshold. Keep slow, precise drags smooth on a close-up. The
      // normal change event coalesces into this same request.
      requestDraw();
    }
  }

  function pointerUp(e) {
    if (!gesture || e.pointerId !== gesture.id) return;
    const { drag, hit, grip, moved, placement, film: grabbedFilm, inspect, pressedAt, sx, sy } = gesture;
    gesture = null;
    orbit.enabled = mode !== 'walk' && mode !== 'fly';
    // An immediately released capture can skip lostpointercapture entirely.
    if (inspect && !moved && e.button === 0 && e.timeStamp - pressedAt < 480 &&
        canvas.hasPointerCapture(e.pointerId) &&
        Math.hypot(e.clientX - sx, e.clientY - sy) <= 6 && focus.pick(pointerRay(e), e.pointerType) === inspect) {
      focus.open(inspect);
      return;
    }
    if (grabbedFilm) {
      film.release(performance.now());
    } else if (!moved && !placement && hud?.selectFromRay(pointerRay(e))) {
      select(null);
    } else if (!editing && !moved && hit?.id === 'noel-tree') {
      shake();
    } else if (editing && (drag && moved || placement && !moved)) {
      const target = targetFor(e, grip);
      const editor = crateEditor(selected);
      if (target && editor) commitCrates(editor, target.locations);
      else if (target && selected.kind === 'fixture') commitFixture(target);
      else if (target) place(target);
      else if (selected) {
        clearPreview();
        placementBlocked = true;
        sendSelection();
      }
    } else if (editing && !moved && !placement) {
      select(hit ?? null);
    }
    requestDraw();
  }

  function cancelGesture() {
    if (focus?.active || borrowed) return;
    const pointer = gesture?.id;
    const dragged = gesture?.drag && gesture.moved;
    if (gesture?.film) film.release(performance.now());
    gesture = null;
    if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    orbit.enabled = mode !== 'walk' && mode !== 'fly';
    clearPreview();
    if (dragged || (moving && selected?.kind === 'takeaway-salad')) {
      if (selected?.kind === 'takeaway-salad') placementBlocked = false;
      sendSelection();
    }
    else {
      highlight();
      requestDraw();
    }
  }

  function editKeyAction(event) {
    if (borrowed || !editing || event.defaultPrevented || event.target.closest?.(editingFields)) return;
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && !event.altKey) {
      const direction = key === 'z' ? (event.shiftKey ? 'redo' : 'undo') : key === 'y' && !event.metaKey ? 'redo' : null;
      if (direction) {
        event.preventDefault();
        historyStep(direction);
      }
      return;
    }
    if (key === 'escape' && selected) {
      event.preventDefault();
      if (placing()) cancelMove();
      else select(null);
    }
    if ((key === 'delete' || key === 'backspace') && selected && event.target === canvas &&
        (!selected.kind || Object.hasOwn(storage.state.copies, selectionKey().id))) {
      event.preventDefault();
      remove();
    }
  }

  function isMovementTarget(target) {
    // Hiding a HUD hotspot or face can return focus to the document during a walk.
    if ((mode === 'walk' || mode === 'fly') && (!target || target === document.body)) return true;
    return controls.contains(target) && !target.closest(editingFields);
  }

  function walkKeyAction(event) {
    if (borrowed || focus?.active || mode === 'top' || (mobile && editing) ||
        event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const { target } = event;
    const key = event.key.length === 1 ? `Key${event.key.toUpperCase()}` : event.key;
    const action = walkingKeys[event.code] ?? walkingKeys[key];
    if (!action || !isMovementTarget(target) || document.querySelector('dialog[open]')) return;
    if (key.startsWith('Arrow') && (mode !== 'walk' || target.closest?.('.hud-history-scroll'))) return;
    event.preventDefault();
    start(action, event.code || key);
  }

  function listen(target,type,handler,options) {
    target.addEventListener(type,handler,options);
    cleanup.push(()=>target.removeEventListener(type,handler,options));
  }
  // Lend the existing GPU resources, never the user's camera or storage.
  // loadPositions is deliberately below applyLayout's persistence / undo layer.
  function borrowForBenchmark() {
    if (!december || borrowed || disposed || focus?.active) return;
    const key = selectionKey();
    cancelGesture();
    held.clear();
    mobile?.stop();
    borrowed = true;
    cancelAnimationFrame(frame);
    frame = 0;
    frameMeter?.pause();
    orbit.enabled = false;
    let prepared = false, restoreGate;
    return {
      canvas, scene, renderer, department,
      prepare() {
        if (prepared) return;
        prepared = true;
        select(null);
        loadPositions(defaultDecemberLayout());
        tree.update(performance.now() + 60000);
        restoreGate = department.reserve?.park();
        renderer.shadowMap.needsUpdate = true;
      },
      release() {
        if (!borrowed || disposed) return;
        if (prepared) {
          restoreGate?.();
          loadPositions(storage.state);
          select(resolveSelection(key));
          renderer.shadowMap.needsUpdate = true;
        }
        borrowed = false;
        orbit.enabled = mode !== 'walk' && mode !== 'fly';
        frameMeter?.pause();
        resize();
      },
    };
  }
  function dispose() {
    if(disposed) return;
    disposed=true;
    mobile?.stop();
    cancelAnimationFrame(frame);
    frameMeter?.dispose();
    focus?.dispose();
    orbit.dispose();
    cleanup.forEach((fn)=>fn());
    inventory?.dispose();
    fixtures?.dispose();
    tree?.dispose();
    const geometries=new Set();
    scene.traverse((node)=>{
      if (node.geometry && !node.isInstancedMesh) geometries.add(node.geometry);
      if (node.isInstancedMesh && node.parent !== scene) {
        node.dispose();
        geometries.add(node.geometry);
      }
    });
    geometries.forEach((g)=>g.dispose());
    department?.dispose();
    materials?.dispose();
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  }

  listen(signal,'abort',dispose,{once:true});
  if (signal.aborted) { dispose(); return; }
  try {
    const [departmentModule, touchCamera, touchObstacles] = await Promise.all([
      december ? import('../room/department.js') : showDepartment ? import('../department.js') : null,
      december && touchNavigation ? import('../mobile/camera.js') : null,
      december && touchNavigation ? import('../mobile/obstacles.js') : null,
    ]);
    if (disposed) return;
    const loaded = await makeMaterials(renderer, { includeFloor: !showDepartment });
    if (disposed) { loaded.dispose(); return; }
    materials = loaded;
    if (departmentModule) {
      department = await departmentModule.createDepartment(materials, renderer, signal);
      if (disposed) {
        department?.dispose();
        return;
      }
      department.editors.forEach((editor) => rackEditors.set(editor.kind, editor));
      film = department.film;
    }
    tree = makeTree(materials);
    tree.root.traverse((node) => {
      if (node.isMesh && !node.isInstancedMesh) node.castShadow = node.receiveShadow = true;
    });
    const noel = december ? [treeFixture(tree)] : christmasFixtures(materials, tree);
    if (december) tree.root.position.set(room.tree.x, 0, room.tree.z);
    noel.forEach(({ node }) => scene.add(node));
    const specs = [...noel, ...(department?.fixtures ?? [])];
    cleanup.push(buildWorld(scene, renderer, materials, department, specs));
    fixtures = createFixtureEditor(scene, specs, bounds, storage.state.fixtures, storage.state.copies);
    navigation = createCameraNavigation({
      camera, orbit, bounds, fixtures, showDepartment, fog: scene.fog, canWalk: fixedPath, views: department?.views,
    });
    loadCrates(storage.state.crates, storage.state.copies);
    if (december) {
      const restored = restoreDecember(storage.state, storage.state);
      if (restored && restored !== storage.state) persistLayout(restored, false);
    }
    if (department && hudLayer) {
      hud = createHudScene({
        scene, camera, getSources: () => department.hudSources, layer: hudLayer, orbit, redraw: requestDraw,
        onChange(selection) {
          if (selection && orbit.enabled) {
            adjusted = true;
            if (mode === 'top') {
              mode = 'free';
              onView(mode);
            }
          }
          onHudChange?.(selection);
        },
        hides: (ray, distance) => fixtureBlocks(ray, distance, undefined, true) || cratesBlock(ray, distance),
        aimOnFoot: navigation.aimOnFoot,
      });
      cleanup.push(hud.dispose);
    }
    inventory=createInventory(scene,materials);
    inventory.show(items);
    if (december) {
      cleanup.push(departmentModule.prepareRoomRendering(renderer, scene, department));
      await renderer.compileAsync(scene, camera);
      if (disposed) return;
      departmentModule.warmRoom(renderer, scene, department.room);
    }
    // Direct benchmark links don't install navigation, editing or tour RAFs.
    // The caller owns resizing, context loss handling and the abort signal.
    if (benchmarkOnly) {
      orbit.enabled = false;
      return { canvas, scene, renderer, department };
    }
    onCount(items.length);
    if (department?.focusObjects?.length) {
      focus = departmentModule.createFocusMode({
        objects: department.focusObjects, renderer, world: scene, camera, canvas, redraw: requestDraw,
        canOpen: () => !editing && mode !== 'top' && !disposed,
        blocked(target, ray, distance) {
          if (target.visibleOnly) return departmentModule.visibleObstruction(scene, target.source, ray, distance, camera);
          if (fixtureBlocks(ray, distance)) return true;
          const own = rackEditors.get(target.kind);
          if (own?.pick(ray, own.ids.indexOf(target.id), distance - .003)) return true;
          return cratesBlock(ray, distance, own) || inventory.pick(ray)?.distance < distance;
        },
        onChange(state) {
          held.clear();
          gesture = null;
          mobile?.stop();
          orbit.enabled = !state && mode !== 'walk' && mode !== 'fly';
          adjusted = true;
          onFocusChange?.(state);
        },
      });
      const editor = rackEditors.get('takeaway-salad');
      if (december && editor) {
        let inspectingSalad = false;
        focus = withSaladInspection(focus, {
          editor, renderer, world:scene, camera, canvas, redraw:requestDraw, touch:touchNavigation,
          canOpen: () => ready && !editing && !borrowed && !disposed && mode !== 'top',
          onError: message => onInspectionError?.(message),
          onChange(state) {
            if (state && !inspectingSalad) {
              held.clear();
              gesture = null;
              mobile?.stop();
            }
            inspectingSalad = !!state;
            orbit.enabled = !state && mode !== 'walk' && mode !== 'fly';
            onFocusChange?.(state);
          },
        });
      }
      // A second finger may land outside the canvas. Cancel only the
      // inspection tap so navigation and editor gestures remain independent.
      listen(document, 'pointerdown', (event) => {
        if (gesture && gesture.id !== event.pointerId) gesture.inspect = false;
      }, true);
      listen(document, 'wheel', () => { if (gesture) gesture.inspect = false; }, { capture: true, passive: true });
    }
    if (december && touchNavigation) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
      const makeSpace = touchObstacles.roomSpaceFactory(department, fixtures, rackEditors, () => items.map(item => ({
        ...itemFootprint(item), base: item.y, height: item.y + types[item.type].size[1],
      })));
      orbit.maxPolarAngle = Math.PI - .009;
      mobile = touchCamera.createMobileCamera({
        camera, orbit, scene, navigation, room, views: department.views, makeSpace,
        canStart: department.reserve.canStart, onStep: stepEffects, reducedMotion: () => reduce.matches,
        blocked: onBlocked, redraw: requestDraw,
        modeChanged(next) {
          held.clear();
          focus?.resetLens();
          mode = next;
          onView(next);
          onSpot?.(location);
        },
      });
    }
    orbit.addEventListener('change', () => {
      if (mode === 'free') navigation.keepAboveFloor(mobile?.matchedLens ? .10 : undefined);
      requestDraw();
    });
    orbit.addEventListener('start',()=>{
      hud?.cancelFocus();
      adjusted=true;
      if (mobile) mobile.orbitStarted();
      else if (mode==='top') { mode='free'; onView(mode); }
    });
    if (frameMeter) {
      // Initial renders and ResizeObserver callbacks should only report geometry.
      const begin = () => { hasInput = true; };
      listen(controls, 'pointerdown', begin, { capture: true, once: true });
      listen(controls, 'keydown', begin, { capture: true, once: true });
      listen(canvas, 'wheel', begin, { passive: true, once: true });
    }
    listen(canvas,'pointerdown',pointerDown,true);
    listen(canvas,'pointermove',pointerMove);
    listen(canvas,'pointerup',pointerUp,true);
    listen(canvas,'pointercancel',cancelGesture);
    listen(canvas,'lostpointercapture',(e)=>{ if (gesture?.id===e.pointerId) cancelGesture(); });
    listen(canvas,'pointerleave',()=>{ if (!gesture && proposed) cancelGesture(); });
    listen(canvas,'contextmenu',(e)=>e.preventDefault());
    listen(controls, 'keydown', editKeyAction);
    listen(document, 'keydown', walkKeyAction);
    listen(window, 'keyup', (event) => stop(event.code || (event.key.length === 1 ? `Key${event.key.toUpperCase()}` : event.key)));
    function clearMovement() {
      held.clear();
      mobile?.stop();
    }
    listen(controls, 'focusout', (event) => {
      if (!isMovementTarget(event.relatedTarget)) clearMovement();
    });
    listen(document, 'focusin', (event) => {
      if (!isMovementTarget(event.target)) clearMovement();
    });
    listen(document, 'visibilitychange', () => {
      if (document.hidden) {
        clearMovement();
        if (gesture) gesture.inspect = false;
      }
      // Loading can finish in a background tab before the first animation frame.
      frameMeter?.pause();
    });
    listen(window,'blur',()=>{ clearMovement(); cancelGesture(); });
    listen(canvas,'webglcontextlost',(e)=>{
      e.preventDefault();
      dispose();
      onFailure();
    });
    const observer=new ResizeObserver(resize);
    observer.observe(canvas);
    cleanup.push(()=>observer.disconnect());
    resize();
    renderer.shadowMap.needsUpdate = true;
    renderScene();
    ready=true;
    requestDraw();
    recordFrame();
    return {
      view,goTo,zoom,start,stop,add,remove,turn,lift,nudge,inspect,aimForPlacement,cancelMove,duplicate,focus,
      borrowForBenchmark,
      mobile, clearMovement,
      touchTarget(event) {
        if (!mobile?.active || borrowed || editing || focus?.active) return;
        const ray = pointerRay(event);
        return focus?.pick(ray, event.pointerType) ?? (fixtures.pick(ray)?.item?.id === 'noel-tree' ? 'tree' : null);
      },
      activateTarget(target) {
        if (!target || !mobile?.active || borrowed || editing || focus?.active) return;
        if (target === 'tree') shake();
        else focus?.open(target);
      },
      undo: () => historyStep('undo'),
      redo: () => historyStep('redo'),
      clearSelection: () => select(null),
      setEditing(value) {
        if (focus?.active) return;
        cancelGesture();
        editing = value;
        select(null);
        if (mobile) {
          clearMovement();
          if (value && mobile.active) {
            resumeAfterEdit = mode;
            mobile.view('free');
          } else if (!value && resumeAfterEdit) {
            mobile.view(resumeAfterEdit);
            resumeAfterEdit = null;
          }
        }
        if (value) hud?.setMode(null);
      },
      setHudMode(value) {
        // The overview toolbar can resize the fullscreen canvas. Keep the current view.
        if (value === 'losses' && !editing) adjusted = true;
        hud?.setMode(editing ? null : value);
      },
      hudProducts: hud?.products,
      setHudLosses: hud?.setLosses,
      closeHud: hud?.close,
      restore: restoreNoel,
      restoreTropical: () => resetCrates('tropical-crate', 'tropical-half-crate'),
      restoreBerries: () => resetCrates('berry-crate', 'berry-half-crate'),
      restoreClementines: () => resetCrates('clementine-crate', 'clementine-lower-crate'),
      restoreAgrumes: () => resetCrates('citrus-crate'),
      restoreJus: () => resetCrates('daval-product'),
      restoreCoffrets: () => resetCrates('sushi-gift'),
      restoreBulbes: () => resetCrates('bulb-crate', 'bulb-half-crate', 'bulb-lower-crate'),
      restoreSoleil: () => resetCrates('soleil-crate', 'soleil-half-crate'),
      restoreChoux: () => resetCrates('choux-crate', 'choux-half-crate'),
      restorePears: () => resetCrates('pear-crate', 'pear-half-crate'),
      restoreCarrots: () => resetCrates('crate'),
      restoreSalads: () => resetCrates('salad-crate', 'mushroom-crate'),
      saladPlan() {
        if (!december || !editing) return null;
        const editor = rackEditors.get('takeaway-salad');
        return editor.plan(selected?.kind === editor.kind ? selected.id : undefined);
      },
      selectSalad(id) {
        if (!december || !editing) return;
        cancelGesture();
        select(rackEditors.get('takeaway-salad').itemById(id));
      },
      placeSalad(id, slot, otherId, stack) {
        if (!december || !editing || selected?.kind !== 'takeaway-salad' || selected.packageId !== id) return false;
        const editor = crateEditor(selected);
        const next = editor.planMove(selected.id, slot, otherId, stack);
        if (!next) return false;
        commitCrates(editor, next);
        return true;
      },
      restoreTakeAway: () => resetCrates('takeaway-salad'),
      restoreGroceries: () => resetCrates('olive-pack', 'herb-bunch'),
      restorePastry: () => resetCrates('chilled-pastry', 'counter-pastry'),
      empty: () => { if (editing) commitItems([], null); },
      exportArrangement: storage.export,
      importArrangement,
      resetLayout(layout) {
        history.clear();
        applyLayout(layout, null, { remember: false });
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
