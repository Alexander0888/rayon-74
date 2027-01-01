import * as THREE from 'three';
import { decalOffset, Model, plane } from '../model.js';
import { paintedTexture } from '../texture.js';

// Draw the lettering on transparent acrylic. Reuse the same map on repeated signs.
export function roomMaterials(m, cart) {
  const labels = new Map();
  let sequence = 0;
  function print(width, height, draw, glow = 0) {
    const map = paintedTexture(width, height, draw);
    map.anisotropy = 4;
    m.textures['room-print-' + sequence++] = map;
    return m.material({ map, roughness: 0.54, transparent: true, alphaTest: 0.035, depthWrite: false,
      ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) });
  }

  function letters(model, text, pos, width, height, style = 'lit', rotation) {
    const key = style + text;
    if (!labels.has(key)) {
      const big = style === 'lit';
      const engraved = style === 'engraved';
      const light = big || style === 'white';
      const mat = print(1024, 192, (ctx, w, h) => {
        ctx.font = engraved ? '300 148px "Helvetica Neue", Helvetica, sans-serif' :
          big ? 'bold 122px Georgia,serif' : style === 'wood' ? '116px Georgia,serif' : 'bold 119px Arial,sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.translate(w / 2, h * 0.52);
        if ('letterSpacing' in ctx) ctx.letterSpacing = engraved ? '37px' : style === 'wood' ? '9px' : '4px';
        ctx.scale((w - 46) / ctx.measureText(text).width, 1);
        if (big) {
          ctx.shadowColor = '#fff5dc';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#160f12';
          ctx.fillText(text, 0, 7);
          ctx.shadowBlur = 0;
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#211b20';
          ctx.strokeText(text, 0, 1);
        }
        ctx.fillStyle = engraved ? '#160f12' : light ? '#fff9ec' : style === 'wood' ? '#45281a' : '#172323';
        ctx.fillText(text, 0, 0);
      }, big ? 1.6 : 0.12);
      labels.set(key, mat);
    }
    model.put(plane, labels.get(key), pos, [width, height, 1], rotation);
  }

  const exit = print(384, 192, (ctx, w, h) => {
    ctx.fillStyle = '#008863';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(86, 25); ctx.lineTo(86, 155); ctx.moveTo(25, 98); ctx.lineTo(86, 158); ctx.lineTo(147, 98);
    ctx.stroke();
    ctx.fillRect(233, 18, 112, 155);
    ctx.fillRect(178, 160, 61, 13);
    ctx.strokeStyle = ctx.fillStyle = '#008863';
    ctx.beginPath(); ctx.arc(283, 46, 13, 0, 2 * Math.PI); ctx.fill();
    ctx.lineWidth = 15; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(238, 96); ctx.lineTo(258, 66); ctx.lineTo(289, 70); ctx.lineTo(313, 90); ctx.lineTo(334, 82);
    ctx.moveTo(279, 68); ctx.lineTo(266, 103); ctx.lineTo(288, 116); ctx.lineTo(276, 156);
    ctx.moveTo(269, 104); ctx.lineTo(246, 134); ctx.lineTo(229, 136);
    ctx.stroke();
  }, 1.55);
  Object.assign(exit, decalOffset);
  const wood = m.material({ map: m.textures['carrot-stand-oak'], roughness: 0.55, color: 0xf4e3c9 });
  const led = m.material({ color: 0xfff9ee, emissive: 0xfff7e4, emissiveIntensity: 5.2 });
  const cool = m.material({ color: 0xe5f6ff, emissive: 0xc7e7ff, emissiveIntensity: 2.2 });
  const glass = m.material({ color: 0xbdd7de, metalness: 0.16, roughness: 0.11, transparent: true,
    opacity: 0.126, depthWrite: false, side: THREE.DoubleSide });
  return { ...cart, print, letters, wood, led, cool, exit, glass,
    cyan: m.material({ color: 0x008dd9, emissive: 0x0094ff, emissiveIntensity: 2.24 }),
    roof: m.material({ color: 0xa19895, metalness: 0.39, roughness: 0.4, emissive: 0x211e1d }),
    charcoal: m.paint(0x27252a, 0.73), frame: m.paint(0x1f2021, 0.35, 0.45),
    satin: m.paint(0x949594, 0.42, 0.48), tile: m.paint(0xe3e7e7, 0.34),
    produce: m.paint(0xffffff, 0.44, 0.015), pack: m.paint(0xffffff, 0.36, 0.07),
    interior: m.material({ color: 0xf4f6ff, emissive: 0xd7ecff, emissiveIntensity: 0.27 }),
  };
}

export function roomFixtures(group) {
  const fixtures = [];
  function place(id, object, { x, z, yaw = 0 }, w, d, height, options = {}) {
    const node = object instanceof Model ? object.finish(id, !options.fixed) : object;
    node.name = id;
    node.position.set(x, 0, z);
    node.rotation.y = yaw;
    group.add(node);
    fixtures.push({ id, node, w, d, height, ...options });
    return node;
  }
  return { fixtures, place };
}

export function exitPanel(model, m, x, y, z, yaw = 0) {
  const sign = model.child([x, y, z], [0, yaw, 0]);
  sign.box(m.satin, [0, 0, 0], [0.548, 0.282, 0.055]);
  for (const side of [-1, 1]) {
    sign.put(plane, m.exit, [0, 0, side * 0.028], [0.53, 0.265, 1], [0, side === 1 ? 0 : Math.PI, 0]);
  }
}
