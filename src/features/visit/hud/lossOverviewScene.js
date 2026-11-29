import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { productHud as copy } from '../../../content/fr.js';
import { paintedTexture } from '../texture.js';
import { formatLossPercentage, lossTone } from './productData.js';

const cardHeight = 0.63;
const cardDepth = 0.055;
const warnY = cardHeight / 2 + 0.039;
const palettes = {
  low: { metal: 0x107653, shade: '#042b21', core: '#086247', rim: '#53ffab', glint: '#42ffc280' },
  medium: { metal: 0xb85715, shade: '#4b2009', core: '#a34d12', rim: '#ffc06b', glint: '#ffad527d' },
  high: { metal: 0x9d1d38, shade: '#360b1a', core: '#7f1730', rim: '#ff7d88', glint: '#ff5b717d' },
  unknown: { metal: 0x4f5667, shade: '#1b202a', core: '#3d4556', rim: '#b5c2d1', glint: '#b4cad957' },
};

function wrapName(ctx, name, width) {
  const lines = [];
  for (const word of name.split(/\s+/)) {
    const last = lines.at(-1);
    if (last && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

function faceMaterial(tone, name, rate, date) {
  const { shade, core, rim, glint } = palettes[tone];
  const map = paintedTexture(384, 240, (ctx) => {
    const width = 512, height = 320;
    ctx.scale(0.75, 0.75);
    ctx.beginPath();
    ctx.roundRect(2, 2, width - 4, height - 4, 25);
    ctx.clip();
    const ground = ctx.createLinearGradient(100, 0, width - 30, height);
    ground.addColorStop(0, core);
    ground.addColorStop(0.65, shade);
    ground.addColorStop(1, core);
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);

    // The reflected light remains at the edges, away from the text.
    ctx.save();
    ctx.translate(55, 0);
    ctx.scale(2.9, 0.63);
    const reflection = ctx.createRadialGradient(0, 0, 0, 0, 0, 113);
    reflection.addColorStop(0, glint);
    reflection.addColorStop(1, '#ffffff00');
    ctx.fillStyle = reflection;
    ctx.fillRect(-110, 0, 226, 125);
    ctx.restore();
    const edge = ctx.createLinearGradient(0, 0, width, height);
    edge.addColorStop(0, rim);
    edge.addColorStop(0.44, glint);
    edge.addColorStop(0.72, '#c6daec4d');
    edge.addColorStop(1, rim);
    ctx.lineWidth = 5;
    ctx.strokeStyle = edge;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#060811aa';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#fffefa';
    ctx.font = 'bold 118px Arial, sans-serif';
    ctx.fillText(rate, width / 2, 89, width - 52);

    ctx.font = 'bold 48px Arial, sans-serif';
    const lines = wrapName(ctx, name, width - 40);
    const lineHeight = Math.min(49, 102 / lines.length);
    if (lineHeight < 45) ctx.font = `bold ${lineHeight - 1}px Arial, sans-serif`;
    lines.forEach((line, index) => ctx.fillText(line, width / 2,
      (date ? 198 : 216) + (index - (lines.length - 1) / 2) * lineHeight, width - 36));

    if (date) {
      ctx.fillStyle = '#f7f1e9';
      ctx.font = 'bold 39px Arial, sans-serif';
      ctx.fillText(date, width / 2, 282);
    }
  });
  map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, toneMapped: false });
}

function warningGeometry() {
  const stem = new THREE.Shape();
  stem.moveTo(0, 0.118);
  stem.bezierCurveTo(-0.031, 0.118, -0.043, 0.133, -0.049, 0.155);
  stem.lineTo(-0.089, 0.315);
  stem.bezierCurveTo(-0.098, 0.353, -0.077, 0.373, -0.046, 0.379);
  stem.quadraticCurveTo(0, 0.387, 0.046, 0.379);
  stem.bezierCurveTo(0.077, 0.373, 0.098, 0.353, 0.089, 0.315);
  stem.lineTo(0.049, 0.155);
  stem.bezierCurveTo(0.043, 0.133, 0.031, 0.118, 0, 0.118);
  const dot = new THREE.Shape();
  dot.absarc(0, 0.051, 0.037, 0, 2 * Math.PI, false);
  return new THREE.ExtrudeGeometry([stem, dot], {
    depth: 0.048, bevelThickness: 0.011, bevelSize: 0.01, bevelSegments: 3, curveSegments: 12,
  }).translate(0, 0, -0.024);
}

export function createLossOverviewScene({ scene, camera, layer, reducedMotion }) {
  const root = new THREE.Group();
  root.name = copy.lossOverview;
  scene.add(root);
  const list = document.createElement('ul');
  list.className = 'hud-sr-only';
  list.setAttribute('aria-label', copy.lossOverview);
  list.hidden = true;
  layer.append(list);

  const shell = new RoundedBoxGeometry(1, cardHeight, cardDepth, 2, 0.027);
  const face = new THREE.PlaneGeometry(0.977, cardHeight - 0.029);
  const warning = warningGeometry();
  const alertMaterials = [
    new THREE.MeshPhysicalMaterial({ color: 0xe9082e, roughness: 0.23, metalness: 0.22, clearcoat: 1, emissive: 0x36000b }),
    new THREE.MeshPhysicalMaterial({ color: 0x500a1c, roughness: 0.28, metalness: 0.37, clearcoat: 0.75 }),
  ];
  const shells = Object.fromEntries(Object.entries(palettes).map(([tone, { metal }]) => [
    tone, new THREE.MeshPhysicalMaterial({ color: metal, metalness: 0.44, roughness: 0.3, clearcoat: 0.62 }),
  ]));
  const finishes = new Map();
  const frustum = new THREE.Frustum(), clipMatrix = new THREE.Matrix4();
  const animationBounds = new THREE.Sphere(new THREE.Vector3(), 0.25);
  let cards = [];
  let data;

  function update() {
    const used = new Set();
    for (const { product, label, body, front, alert, item } of cards) {
      const summary = data?.summaries.get(product);
      const name = label ?? summary?.name ?? copy.product;
      const tone = lossTone(summary?.percentage, data?.thresholds);
      const rate = !summary && data?.loading ? '…' : formatLossPercentage(summary?.percentage, summary?.estimated, data?.thresholds);
      const date = summary?.end ? copy.asOf(summary.end.split('-').reverse().join('.')) : '';
      const key = JSON.stringify([tone, name, rate, date]);
      if (!finishes.has(key)) finishes.set(key, faceMaterial(tone, name, rate, date));
      used.add(key);
      body.material = shells[tone];
      front.material = finishes.get(key);
      alert.visible = tone === 'high';
      item.dataset.lossTone = tone;
      item.textContent = [rate, name, date].filter(Boolean).join(' · ');
    }
    for (const [key, material] of finishes) {
      if (used.has(key)) continue;
      material.map.dispose();
      material.dispose();
      finishes.delete(key);
    }
  }

  function setCards(placements) {
    root.clear();
    cards = placements.map(({ position, yaw, width, lift, product, label, targets }, index) => {
      const mount = new THREE.Group();
      mount.position.copy(position);
      mount.position.y += lift + (cardHeight / 2) * width;
      mount.rotation.set(-0.24, yaw, 0, 'YXZ');
      mount.scale.setScalar(width);
      const body = new THREE.Mesh(shell, shells.unknown);
      const front = new THREE.Mesh(face, shells.unknown);
      front.position.z = cardDepth / 2 + 0.001;
      const alert = new THREE.Mesh(warning, alertMaterials);
      alert.position.y = warnY;
      alert.rotation.y = 0.14;
      mount.add(body, front, alert);
      root.add(mount);
      const item = document.createElement('li');
      item.dataset.lossProduct = product;
      item.dataset.lossTargets = targets.join(' ');
      return { product, label, mount, body, front, alert, item, phase: index * 613 };
    });
    list.replaceChildren(...cards.map(({ item }) => item));
    list.hidden = !cards.length;
    update();
  }

  function draw(time) {
    if (!cards.some(({ alert }) => alert.visible)) return false;
    if (reducedMotion.matches) {
      for (const { alert } of cards) {
        alert.position.y = warnY;
        alert.scale.setScalar(1);
      }
      return false;
    }
    clipMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clipMatrix);
    let animating = false;
    for (const { mount, alert, phase } of cards) {
      if (!alert.visible || !frustum.intersectsSphere(animationBounds.set(mount.position, 0.25))) continue;
      const elapsed = time + phase;
      const jump = Math.min(1, (elapsed % 4300) / 610);
      alert.position.y = warnY + 0.11 * Math.sin(Math.PI * jump) ** 2;
      alert.scale.setScalar(1 + 0.036 * Math.sin(elapsed * 0.0032));
      animating = true;
    }
    return animating;
  }

  return {
    setCards, draw,
    setData(next) {
      data = next;
      update();
    },
    dispose() {
      setCards([]);
      list.remove();
      root.removeFromParent();
      [shell, face, warning, ...Object.values(shells), ...alertMaterials].forEach((resource) => resource.dispose());
    },
  };
}
