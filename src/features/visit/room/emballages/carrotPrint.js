import { paintedTexture } from '../../texture.js';
import { randomSource } from '../../model.js';

function swiss(ctx, x, y, size) {
  ctx.fillStyle = '#df2420';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + size * .39, y + size * .14, size * .22, size * .72);
  ctx.fillRect(x + size * .14, y + size * .39, size * .72, size * .22);
}

// Decorative bars only. No real lot or machine-readable code.
function barcode(ctx, x, y, width, height) {
  const random = randomSource(8524);
  ctx.fillStyle = '#231918';
  for (let u = 0; u < width; u += 3 + random() * 5) {
    ctx.fillRect(x + u, y, 1.1 + random() * 2.3, height);
  }
}

function bio(ctx) {
  ctx.fillStyle = 'rgba(255,226,221,.95)';
  ctx.fillRect(100, 62, 424, 907);
  ctx.fillStyle = '#282023';
  ctx.font = 'bold 33px Arial';
  ctx.fillText('M A N O R', 151, 148);
  ctx.font = 'bold 23px Arial';
  ['KAROTTEN', 'CAROTTES', 'CAROTE', '', '1 kg'].forEach((line, i) => ctx.fillText(line, 344, 198 + i * 33));
  ctx.save();
  ctx.translate(304, 545);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#80aa22';
  ctx.font = '1000 195px Arial Black, sans-serif';
  ctx.fillText('BIO', 0, 0, 374);
  ctx.restore();
  swiss(ctx, 348, 445, 50);
  ctx.fillStyle = '#82af36';
  ctx.beginPath();
  ctx.roundRect(418, 422, 93, 99, [2, 54, 51, 51]);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px Georgia';
  ctx.fillText('bio', 435, 479);
  ctx.font = 'bold 10px Arial';
  ctx.fillText('natur plus', 438, 497);
  ctx.fillStyle = '#332828';
  ctx.font = '14px Arial';
  ['Au frais et à l’abri de la lumière', 'Kühl und dunkel aufbewahren', 'Conservare al fresco', '', 'MANOR AG', 'Basel · Suisse'].forEach(
    (line, i) => ctx.fillText(line, 151, 600 + 18 * i),
  );
  ctx.save();
  ctx.translate(161, 916);
  ctx.rotate(-Math.PI / 2);
  barcode(ctx, 0, 0, 143, 82);
  ctx.restore();
}

function mascot(ctx) {
  const random = randomSource(743);
  for (let i = 0; i < 21; i++) {
    const x = 160 + random() * 184, y = 142 + random() * 253;
    ctx.strokeStyle = i % 2 ? '#557541' : '#93a761';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(178, 543);
    ctx.lineTo(x, y);
    for (let j = 0; j < 11; j++) {
      const t = random() * .63;
      const px = x + t * (178 - x), py = y + t * (543 - y);
      ctx.moveTo(px, py);
      ctx.lineTo(px + (random() - .5) * 54, py - 35 * random());
    }
    ctx.stroke();
  }
  const carrot = new Path2D('M103 547 Q193 432 294 544 Q333 599 183 984 Q151 991 105 691 Q74 600 103 547');
  const gradient = ctx.createLinearGradient(96, 0, 300, 0);
  gradient.addColorStop(0, '#a9370e');
  gradient.addColorStop(.29, '#ff922a');
  gradient.addColorStop(.66, '#e95307');
  gradient.addColorStop(1, '#891d09');
  ctx.fillStyle = gradient;
  ctx.fill(carrot);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#441409';
  ctx.lineWidth = 5;
  for (const x of [156, 227]) {
    ctx.beginPath();
    ctx.ellipse(x, 635, 36, 60, .16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1b18';
    ctx.beginPath();
    ctx.ellipse(x + 5, 644, 17, 29, .15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'white';
    ctx.fillRect(x + 5, 623, 8, 12);
    ctx.stroke(new Path2D(`M${x - 30} 565 q32 -54 64 -11`));
  }
  ctx.fill(new Path2D('M127 778 Q212 799 298 726 Q189 882 127 778'));
  ctx.stroke(new Path2D('M78 726 Q195 866 343 680 M320 677 Q343 675 355 702'));
}

function classique(ctx) {
  ctx.strokeStyle = 'rgba(89,32,12,.48)';
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  for (let x = -980; x < 2100; x += 18) {
    ctx.moveTo(x, 170); ctx.lineTo(x - 689, 941);
    ctx.moveTo(x, 170); ctx.lineTo(x + 689, 941);
  }
  ctx.stroke();
  ctx.fillStyle = '#1d572d';
  ctx.fillRect(0, 114, 1024, 59);
  ctx.fillRect(0, 929, 1024, 53);
  ctx.save();
  ctx.translate(431, 353);
  ctx.rotate(-.13);
  ctx.font = '900 84px Arial Rounded MT Bold, Arial, sans-serif';
  ['KAROTTEN', 'CAROTTES', 'CAROTE'].forEach((line, i) => ctx.fillText(line, -11 * i, 149 * i, 485));
  ctx.restore();
  ctx.fillStyle = '#291b13';
  ctx.font = 'bold 57px Arial';
  ctx.fillText('1 kg', 778, 674);
  mascot(ctx);
  ctx.fillStyle = '#fffafa';
  ctx.fillRect(286, 282, 121, 172);
  swiss(ctx, 302, 297, 89);
  ctx.fillStyle = '#211b19';
  ctx.font = 'bold 26px Arial';
  ctx.fillText('SUISSE', 300, 415);
  ctx.font = '19px Arial';
  ctx.fillText('GARANTIE', 297, 435);
  ctx.fillStyle = '#fff8eb';
  ctx.fillRect(339, 810, 303, 105);
  ctx.fillRect(723, 724, 230, 222);
  barcode(ctx, 363, 821, 258, 69);
  ctx.fillStyle = 'rgba(66,45,28,.53)';
  ctx.font = '13px monospace';
  ctx.fillText('Suisse Garantie', 768, 824);
  ctx.fillText('Carottes  1 kg', 768, 847);
}

export function carrotPrint(organic) {
  return paintedTexture(1024, 1024, organic ? bio : classique);
}
