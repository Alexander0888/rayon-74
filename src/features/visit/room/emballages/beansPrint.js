import { randomSource } from '../../model.js';
import { paintedTexture } from '../../texture.js';

// One sheet for the Italian packer’s label, the sleeve, cut kraft and
// four green skin tones. Coordinates in the artwork are in pixels.
const tiles = {
  label: [8, 8, 424, 562], kraft: [452, 12, 556, 342],
  long: [6, 588, 1012, 175], end: [460, 379, 550, 185],
};

export function beanUV(tile, u, v, light = 1) {
  const [x, y, w, h] = tiles[tile];
  return [(x + w * u) / 1024, 1 - (y + h * v) / 1024, light];
}

function brand(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.21);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.ellipse(0, 0, 80, 48, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e0efec';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fff7dd';
  ctx.stroke();
  ctx.fillStyle = '#177751';
  ctx.font = 'italic 700 30px Georgia, serif';
  ctx.fillText('Accademia', 0, -1, 140);
  ctx.fillText('Verde', 0, 30);
  ctx.beginPath();
  ctx.moveTo(-8, -39);
  ctx.bezierCurveTo(16, -67, 42, -33, 70, -49);
  ctx.bezierCurveTo(43, -8, 12, -44, -8, -39);
  ctx.fillStyle = '#72a838';
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function sticker(ctx, random) {
  ctx.fillStyle = '#fbfaff';
  ctx.fillRect(0, 0, 443, 581);
  brand(ctx, 84, 68, 0.82);
  ctx.fillStyle = '#11805c';
  ctx.fillRect(0, 116, 443, 8);
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('ACCADEMIA VERDE SRL', 286, 44);
  ctx.font = '17px Arial, sans-serif';
  ctx.fillText('Figino Serenza (CO)', 286, 69);
  ctx.fillText('ITALIA', 286, 94);
  ctx.fillStyle = '#17131e';
  ctx.font = 'bold 46px monospace';
  ctx.fillText('FAGIOLINI EXTRA', 164, 204, 246);
  ctx.font = '21px monospace';
  ctx.fillText('CATEGORIA: I     CALIBRO: FINI', 216, 252);
  ctx.fillText('ORIGINE: ITALIA', 216, 279);
  ctx.fillText('TARA: 0,036 kg', 216, 311);
  ctx.fillText('PESO NETTO:', 110, 353);
  ctx.font = 'bold 31px monospace';
  ctx.fillText('0.500 kg', 290, 353);
  for (let x = 96; x < 360;) {
    const width = 2 + Math.floor(random() * 5);
    ctx.fillRect(x, 370, width, 76);
    x += width + 2 + Math.floor(random() * 5);
  }
  ctx.font = '23px monospace';
  ctx.fillText('8 054111  412780', 225, 470);
  ctx.font = '15px monospace';
  ctx.fillText('FILM ESTERNO PVC3: RACCOLTA PLASTICA', 137, 510, 230);
  ctx.fillText('SEGUI LE REGOLE DEL TUO COMUNE', 130, 539, 211);
  ctx.fillText('LAVARE PRIMA DEL CONSUMO', 335, 539, 150);
}

function sleeve(ctx) {
  ctx.fillStyle = '#392d29';
  ctx.fillRect(0, 578, 1024, 193);
  ctx.fillRect(450, 368, 574, 210);
  ctx.fillStyle = '#688438';
  ctx.fillRect(0, 706, 1024, 65);
  ctx.fillRect(450, 503, 574, 70);
  brand(ctx, 735, 478, 1.4);
  brand(ctx, 187, 681, 1.11);
  ctx.fillStyle = '#fbf8ec';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('FRESCHEZZA E NATURA', 512, 657);
  ctx.fillText('SULLA TUA TAVOLA', 512, 691);
  ctx.fillStyle = '#211e17';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('WWW.ACCADEMIAVERDE.IT', 512, 741);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fffaed';
  ctx.fillStyle = '#367541';
  ctx.beginPath();
  ctx.moveTo(794, 697);
  ctx.lineTo(807, 638);
  ctx.lineTo(845, 638);
  ctx.lineTo(850, 668);
  ctx.lineTo(882, 674);
  ctx.lineTo(882, 700);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const [x, r] of [[810, 23], [870, 15]]) {
    ctx.beginPath();
    ctx.arc(x, 701, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, 701, r * 0.45, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const [x, y, angle] of [[751, 659, 0.86], [781, 641, 0.72], [761, 702, -0.37]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 20, 8, angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function beanPrint() {
  return paintedTexture(1024, 1024, (ctx) => {
    const random = randomSource(8524);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c29661';
    ctx.fillRect(0, 0, 1024, 1024);
    sticker(ctx, random);
    sleeve(ctx);
    ['#69903a', '#91ac4b', '#57852d', '#87ac49'].forEach((tint, i) => {
      const y = 772 + i * 63;
      ctx.fillStyle = tint;
      ctx.fillRect(0, y, 1024, 63);
      ctx.fillStyle = '#b5c662';
      ctx.fillRect(0, y, 110, 63);
      ctx.fillStyle = '#85602f';
      ctx.fillRect(0, y, 23, 63);
      ctx.fillRect(95, y, 20, 63);
      ctx.fillStyle = '#53721f';
      ctx.fillRect(115, y + 48, 862, 2);
      ctx.fillStyle = '#acbf6c';
      ctx.fillRect(115, y + 50, 864, 2);
    });
    // Fine fibres on the kraft and the slightly mottled waxy surface.
    const pixels = ctx.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (random() - 0.5) * (i > 772 * 4096 ? 31 : 19);
      for (let c = 0; c < 3; c++) pixels.data[i + c] += noise;
    }
    ctx.putImageData(pixels, 0, 0);
  });
}
