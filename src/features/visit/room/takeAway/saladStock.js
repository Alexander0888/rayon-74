import * as THREE from 'three';
import { plane, ring, tubes } from '../../model.js';
import { pieceTemplate, stockMeshes } from '../../groceries/stockMeshes.js';
import { saladVisibility } from './saladVisibility.js';
import { lightPackages } from './saladLight.js';
import { createSaladShelf } from '../saladBowls/accepted/shelf.js';
import { releaseBowls } from '../saladBowls/packaging.js';
import { createSamplePacks } from './samplePacks.js';
import { cellAt, packageSize } from './saladSample.js';
import { canStack, openCells, poseAt } from './saladMoves.js';

function contactMaterial() {
  // One shadow per package, on the deck or the annular seat of the PET lid.
  const material = new THREE.MeshBasicMaterial({
    color: 0x26170e, transparent: true, depthWrite: false, toneMapped: false,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 foot;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfoot = position.xy * 2.;');
    shader.fragmentShader = 'varying vec2 foot;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float radius = length(foot);
      diffuseColor.a *= .43 * (1. - smoothstep(.77, .85, radius)) +
                        .24 * (1. - smoothstep(.68, 1., radius));
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function createSampleStock(root) {
  const shelf = createSaladShelf(), { templates } = shelf;
  const disposeSamples = createSamplePacks(shelf);
  const frame = new THREE.Group();
  const shade = contactMaterial();
  const flat = new THREE.MeshBasicMaterial({ color: 0x170f0a, transparent: true, opacity: .37, depthWrite: false });
  const pads = new THREE.Group();
  root.add(pads);
  let stock, pieces, round, square, visibility, current;
  const transform = new THREE.Matrix4(), contact = new THREE.Matrix4(), scale = new THREE.Vector3();
  const matrices = [];
  function rebuild(next) {
    if (pieces?.length === next.length && next.every((p, i) =>
      p.id === pieces[i].id && p.type === pieces[i].type && p.variant === pieces[i].variant)) return;
    visibility?.dispose();
    releaseBowls(frame);
    root.add(frame);
    for (const mesh of pads.children) mesh.dispose();
    pads.clear();
    pieces = next;
    stock = stockMeshes(frame, pieces, templates);
    lightPackages(frame);
    visibility = saladVisibility(root, stock, pieces);
    // Lighting on the inside of the cabinet is local. No salad contributes
    // to the hall's directional shadow atlas on every move.
    for (const mesh of frame.children) mesh.castShadow = false;
    function contacts(mat) {
      const mesh = new THREE.InstancedMesh(plane, mat, pieces.length);
      mesh.renderOrder = 3;
      mesh.userData.contact = true;
      pads.add(mesh);
      return mesh;
    }
    round = contacts(shade);
    square = contacts(flat);
    matrices.length = pieces.length;
  }
  function show(positions) {
    current = positions;
    positions.forEach((position, i) => {
      const { x, y, z, yaw } = poseAt(pieces[i], position);
      const pose = (matrices[i] ??= new THREE.Matrix4()).makeRotationY(yaw).setPosition(x, y, z);
      stock.set(i, pose);
      const size = packageSize(pieces[i]);
      const footprint = size.diameter ? round : square;
      const width = size.diameter ? size.supportRadius * (position.layer ? 2.24 : 2.55) : size.width - .002;
      const depth = size.diameter ? width : size.depth - .002;
      contact.makeRotationX(-Math.PI / 2).scale(scale.set(width, depth, 1));
      contact.premultiply(pose);
      contact.elements[13] += .0004;
      footprint.setMatrixAt(i, contact);
      (footprint === round ? square : round).setMatrixAt(i, transform.makeScale(0, 0, 0).setPosition(x,y,z));
    });
    stock.update(true);
    for (const mesh of pads.children) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  // Target the actual closed shell (including wrap and folded paper), not
  // its bounding box or the tens of thousands of triangles inside it.
  // Picking always uses committed transforms, even during a live exchange.
  const shapes = new Map(), hits = [], caster = new THREE.Raycaster();
  function hit(piece, ray, limit) {
    const template = pieceTemplate(templates, piece);
    if (!shapes.has(template)) {
      const parts = [];
      for (const { geometry, material, entries, parts: names } of template.batches.values()) {
        entries.forEach(([matrix], i) => {
          if (names?.[i] === 'food' || names?.[i] === 'stamp') return;
          const mesh = new THREE.Mesh(geometry, material);
          mesh.matrixWorld.copy(matrix);
          parts.push(mesh);
        });
      }
      shapes.set(template, parts);
    }
    caster.ray.copy(ray);
    caster.far = limit;
    hits.length = 0;
    for (const mesh of shapes.get(template)) mesh.raycast(caster, hits);
    let nearest = Infinity;
    for (const h of hits) nearest = Math.min(nearest, h.distance);
    return nearest;
  }

  function dispose() {
    visibility.dispose();
    releaseBowls(frame);
    for (const mesh of pads.children) mesh.dispose();
    pads.removeFromParent();
    shade.dispose();
    flat.dispose();
    disposeSamples();
    shelf.dispose();
  }
  return {
    rebuild, show, hit, dispose, templates, root,
    prepareView: (camera, height, hidden) => visibility.update(camera, height, matrices, current, hidden),
    get stock() { return stock; },
    get pieces() { return pieces; },
    readPose: i => matrices[i].clone(),
    shadow: i => packageSize(pieces[i]).diameter ? round : square,
  };
}

export function selectionGuides(root) {
  const frame = new THREE.Group();
  root.add(frame);
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb743, toneMapped: false });
  const green = new THREE.MeshBasicMaterial({ color: 0x79f6ab, toneMapped: false });
  const free = new Map();
  const empty = new THREE.MeshBasicMaterial({ color: 0x6af9c7, toneMapped: false,
    transparent: true, opacity: .87, depthWrite: false });
  const geometry = new Map();
  function outline(index, pieces, positions, material) {
    const piece = pieces[index], size = packageSize(piece);
    if (!geometry.has(size)) {
      const w = size.width / 2 + .001, d = size.depth / 2 + .001;
      const paths = [.004, size.height + .001].map(y => size.diameter ? ring(w,y,80) :
        [[-w,y,d],[w,y,d],[w,y,-d],[-w,y,-d],[-w,y,d]]);
      geometry.set(size, tubes(paths, .0018, 6));
    }
    const { x, y, z, yaw } = poseAt(piece, positions[index]);
    const mesh = new THREE.Mesh(geometry.get(size), material);
    mesh.position.set(x,y,z);
    mesh.rotation.y = yaw;
    frame.add(mesh);
  }
  return {
    draw(index, pieces, positions, preview, moving, stacking) {
      frame.clear();
      if (index === undefined) return;
      if (moving && !preview) {
        const piece = pieces[index], size = packageSize(piece);
        if (!free.has(size)) {
          const x = size.width*.42, z = size.depth*.42;
          free.set(size, size.diameter ? new THREE.RingGeometry(x-.003, x+.003, 48).rotateX(-Math.PI/2) :
            tubes([[[-x,0,z],[x,0,z],[x,0,-z],[-x,0,-z],[-x,0,z]]], .0028, 6));
        }
        function guide(seat, height) {
          const mesh = new THREE.Mesh(free.get(size), empty);
          mesh.position.set(seat.u, seat.level.y + height + .001, -seat.depth);
          mesh.rotation.y = positions[index].yaw;
          mesh.renderOrder = 4;
          frame.add(mesh);
        }
        if (stacking) {
          positions.forEach((p, other) => {
            if (canStack(pieces,positions,index,other)) {
              guide(cellAt(piece,p.slot), size.height + p.layer*size.stackStep);
            }
          });
        } else {
          for (const cell of openCells(pieces,positions,piece)) guide(cell,0);
        }
      }
      outline(index, pieces, positions, preview ? green : amber);
      if (preview?.action === 'swap') outline(preview.other, pieces, positions, amber);
    },
    dispose() {
      frame.removeFromParent();
      for (const shape of geometry.values()) shape.dispose();
      amber.dispose();
      green.dispose();
      for (const shape of free.values()) shape.dispose();
      empty.dispose();
    },
  };
}
