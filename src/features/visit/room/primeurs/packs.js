import * as THREE from 'three';
import { plane } from '../../model.js';
import { paintedTexture } from '../../texture.js';
import { miniRomainePack } from '../../salads/littleGem.js';
import { ramponTray } from '../../salads/rampon.js';
import { clearFilm } from '../champignons/surface.js';
import { floor, reducePatches } from './mesh.js';

function labels(stock) {
  const label = paintedTexture(256, 166, (ctx) => {
    ctx.fillStyle = '#f8f8f4';
    ctx.fillRect(0, 0, 256, 166);
    ctx.fillStyle = '#262a22';
    ctx.font = 'bold 29px sans-serif';
    ctx.fillText('Rampon', 14, 40);
    ctx.font = '20px sans-serif';
    ctx.fillText('200 g', 181, 39);
    ctx.fillRect(15, 52, 226, 1);
    ctx.font = '17px sans-serif';
    ctx.fillText('Mâche', 15, 77);
    ctx.fillText('Nüsslisalat', 15, 104);
    ctx.fillText('Formentino', 15, 131);
    ctx.beginPath();
    ctx.ellipse(196, 105, 24, 38, 0.53, 0, Math.PI * 2);
    ctx.moveTo(175, 144);
    ctx.lineTo(206, 88);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#64745a';
    ctx.stroke();
  });
  stock.textures['primeurs-rampon'] = label;
  return stock.material({ map: label, roughness: 0.72 });
}

// In both columns, the upper pack is carried by the lid or the folded
// film of the one underneath. Keep the ticket clearance at the back.
export function ramponCrate(model, stock, random) {
  const { shell, foliage, leaf, plastic } = ramponTray(stock, reducePatches);
  const sticker = labels(stock);
  const sheen = stock.material({
    color: 0xf6ffff,
    transparent: true,
    opacity: 0.094,
    depthWrite: false,
    roughness: 0.35,
  });
  const w = 1.056,
    h = 0.962,
    d = 1.358;
  for (let row = 0; row < 4; row++)
    for (const sign of [-1, 1]) {
      for (let level = 0; level < 2; level++) {
        const x = sign * 0.087 + 0.002 * (random() - 0.5),
          z = (row - 1.5) * 0.128 + 0.009 + 0.002 * (random() - 0.5);
        const pack = model.child([x, floor + 0.0701 * h * level, z], [0, 0.037 * (random() - 0.5), 0], [w, h, d]);
        const index = (row + (sign === 1 ? 1 : 0) + level) % 3;
        pack.put(foliage[index], leaf, [0, 0, 0], undefined, undefined, level ? 0xeefecf : 0x96aa81);
        pack.put(shell, plastic, [0, 0, 0]);
        if (!level) continue;
        pack.put(plane, sheen, [0, 0.07035, 0], [0.147, 0.081, 1], [-Math.PI / 2, 0, 0]);
        pack.put(
          plane,
          sticker,
          [0.034 * (random() - 0.5), 0.07053, 0.009 * (random() - 0.5)],
          [0.065, 0.034, 1],
          [-Math.PI / 2, 0, (random() - 0.5) * 0.69],
        );
      }
    }
}

export function miniLettuceCrate(model, stock, random) {
  const bumpMap = stock.textures['salad-little-gem-relief'];
  bumpMap.colorSpace = THREE.NoColorSpace;
  const leaf = stock.material({
    map: stock.textures['salad-little-gem-leaves'],
    bumpMap,
    bumpScale: 0.00053,
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });
  const film = clearFilm(stock, true);
  film.side = THREE.DoubleSide;
  film.forceSinglePass = true;
  const packs = [97431, 72461, 39734].map((seed) => miniRomainePack(seed, reducePatches));
  for (const pack of packs) pack.film.computeBoundingBox();
  for (let row = 0; row < 4; row++)
    for (const sign of [-1, 1]) {
      let y = floor;
      const z = 0.011 + (row - 1.5) * 0.127;
      for (let level = 0; level < 2; level++) {
        const index = (row + (sign === 1 ? 2 : 0) + level) % packs.length;
        const data = packs[index],
          box = data.film.boundingBox;
        const yaw = (random() - 0.5) * 0.043 + (random() < 0.44 ? Math.PI : 0);
        const scale = [0.747, 0.882, 0.888];
        const pack = model.child([sign * 0.087, y - box.min.y * scale[1], z], [0, yaw, 0], scale);
        pack.put(data.foliage, leaf, [0, 0, 0], undefined, undefined, level ? 0xfffee7 : 0x9ca889);
        pack.put(data.film, film, [0, 0, 0]);
        y += (box.max.y - box.min.y) * scale[1];
      }
    }
}
