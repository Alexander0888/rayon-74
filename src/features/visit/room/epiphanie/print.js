import { atlasUV, plane } from '../../model.js';
import { paintedTexture } from '../../texture.js';

const w = 512, h = 320;
const labels = new Map();

function text(ctx, line, x, y, font, color, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(line, x, y);
}

function card(ctx, product, kind, price, weight) {
  ctx.fillStyle = '#18191c';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#dedcd8';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = '#adca83';
  ctx.fillRect(16, 16, w - 32, 58);
  text(ctx, 'Frais & fait maison', w / 2, 48, 'bold 46px Georgia', '#20241e');
  const chalk = '#f8f9f5';
  ctx.translate(26, 120);
  ctx.rotate(-.042);
  const font = 'bold italic 59px "Chalkboard SE", cursive';
  text(ctx, product, 0, 0, font, chalk, 'left');
  text(ctx, 'des Rois', 46, 60, font, chalk, 'left');
  text(ctx, kind, 4, 104, 'italic 35px "Chalkboard SE", cursive', chalk, 'left');
  text(ctx, weight + ' g / pce', 1, 155, 'bold 31px "Chalkboard SE", sans-serif', chalk, 'left');
  text(ctx, price, 378, 135, 'bold italic 86px Georgia', chalk);
  text(ctx, product === 'Galette' ? '50' : '95', 448, 106, 'bold italic 43px Georgia', chalk);
}

function bottle(ctx, neck) {
  ctx.fillStyle = '#04aba9';
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 1.5;
  for (let j = 0; j < 51; j++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const a = x * .022 + j * .046;
      const y = j * 8 - 32 + 21 * Math.sin(a) + 11 * Math.sin(a * 2.13 + j * .03);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#00696d77';
    ctx.stroke();
  }
  const ink = '#081927';
  if (!neck) {
    for (const [x, y] of [[0, 98], [388, 280], [520, 130]]) {
      ctx.fillStyle = '#087e85';
      for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
        if (Math.hypot(i - 6, j - 6) > 6) continue;
        ctx.beginPath();
        ctx.arc(x + (i - 6) * 11, y + (j - 6) * 8 + (i % 2) * 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(228, 48); ctx.lineTo(256, 31); ctx.lineTo(284, 48); ctx.lineTo(256, 65); ctx.fill();
    text(ctx, 'R', 256, 50, 'italic 24px Georgia', '#cbe6c6');
    text(ctx, 'PROSECCO DOC', 256, 221, 'bold 34px Georgia', '#ffe1a6');
    text(ctx, 'E X T R A   D R Y', 256, 257, 'bold 18px Arial', '#ffe1a6');
  }
  text(ctx, 'CA’ DI RAJO', 256, neck ? 164 : 91, neck ? 'bold 69px Arial' : 'bold 31px Arial', ink);
}

function sticker(ctx) {
  ctx.fillStyle = '#fffdf4';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'GALETTE DES ROIS', 27, 49, 'bold 32px monospace', '#211f21', 'left');
  text(ctx, '450 g', 426, 49, '28px monospace', '#211f21');
  text(ctx, 'Frais & fait maison', 26, 103, '23px monospace', '#28262b', 'left');
  text(ctx, '18.50 CHF', 394, 103, 'bold 27px monospace', '#17161b');
  ctx.fillStyle = '#292829';
  ctx.fillRect(24, 134, 464, 2);
  text(ctx, 'MANOR FOOD', 26, 165, 'bold 24px monospace', '#363538', 'left');
  for (let i = 0; i < 98; i++) {
    ctx.fillRect(38 + 4.42 * i, 196, 1 + ((i * i + i * 13) % 7) * .45, 86);
  }
}

function band(ctx, bio) {
  ctx.fillStyle = bio ? '#86b045' : '#99b55a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f4e6b2';
  ctx.lineWidth = 8;
  ctx.strokeRect(2, 18, 508, 284);
  ctx.scale(1, 2.8);
  text(ctx, bio ? 'B I O' : 'MANOR FOOD', 256, 59, bio ? 'bold 74px Arial' : 'bold 52px Arial', '#fffce8');
}

function seal(ctx) {
  ctx.scale(1, h / w);
  ctx.beginPath();
  ctx.arc(256, 256, 245, 0, Math.PI * 2);
  ctx.fillStyle = '#11161a';
  ctx.fill();
  ctx.strokeStyle = '#fffde9';
  ctx.lineWidth = 11;
  ctx.stroke();
  text(ctx, 'Frais &', 256, 219, 'bold 98px Georgia', '#fffef9');
  text(ctx, 'fait maison', 256, 316, 'bold 60px Georgia', '#fffef9');
}

export function bakeryPrint() {
  const art = [bottle, (ctx) => bottle(ctx, true), (ctx) => card(ctx, 'Galette', '', '18,', 450),
    (ctx) => card(ctx, 'Couronne', 'au chocolat', '6,', 400),
    (ctx) => card(ctx, 'Couronne', '', '5,', 400), sticker, band, seal, (ctx) => band(ctx, true)];
  const map = paintedTexture(3 * w, 3 * h, (ctx) => {
    art.forEach((draw, i) => {
      ctx.save();
      ctx.translate(i % 3 * w, Math.floor(i / 3) * h);
      ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      draw(ctx);
      ctx.restore();
    });
  });
  map.anisotropy = 8;
  return map;
}

export function printUV(i, u, v) {
  return [(i % 3 + .009 + .982 * u) / 3, 1 - (Math.floor(i / 3) + .01 + .98 * (1 - v)) / 3];
}

export function slip(model, m, index, position, width, height, rotation) {
  if (!labels.has(index)) labels.set(index, atlasUV(plane.clone(), index, 3, 3, .009, .01));
  model.put(labels.get(index), m.ink, position, [width, height, 1], rotation);
}
