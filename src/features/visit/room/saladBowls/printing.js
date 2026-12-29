const TAU = Math.PI * 2;
// Artwork is drawn in a local canvas. No external images or fonts are loaded.
function type(ctx, text, x, y, width, font) {
  ctx.save();
  ctx.font = font;
  ctx.translate(x,y);
  ctx.scale(width / ctx.measureText(text).width, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function flower(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size / 2, size / 2);
  for (let i=0; i<4; i++) {
    ctx.beginPath();
    ctx.moveTo(.12,.12);
    ctx.lineTo(.56,.12);
    ctx.arc(.56,.56,.44,-Math.PI/2,Math.PI);
    ctx.fill();
    ctx.rotate(Math.PI/2);
  }
  ctx.restore();
}

function wordmark(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x - w / 2,y);
  ctx.scale(w/280,w/280);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 7.6;
  ctx.lineJoin = 'bevel';
  ctx.beginPath();
  for (const shape of [
    [3,20,13,-16,30,13,47,-16,57,20], [67,20,86,-16,105,20],
    [73,9,99,9], [119,20,119,-16,154,16,154,-20],
    [222,20,222,-18,242,-18],
  ]) {
    ctx.moveTo(shape[0],shape[1]);
    for (let i=2; i<shape.length; i+=2) ctx.lineTo(shape[i],shape[i+1]);
  }
  ctx.arc(242,-6,12,-Math.PI/2,Math.PI/2);
  ctx.lineTo(239,6);
  ctx.lineTo(254,20);
  ctx.moveTo(208,0);
  ctx.arc(189,0,19,0,Math.PI*2);
  ctx.stroke();
  flower(ctx,269,-22,23);
  ctx.restore();
}

export function bandArt(ctx, w, h, { color = '#c2c450', side = 'right', draw }) {
  if (draw) return draw(ctx,w,h);
  ctx.fillStyle = color;
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#fffef3';
  for (const y of [.08,.87]) ctx.fillRect(0,y*h,w,h*.05);
  if (side === 'left') {
    ctx.translate(w,h);
    ctx.rotate(Math.PI);
  }
  const at = (f) => (side === 'left' ? 1-f : f)*w;
  wordmark(ctx,at(.265),h*.51,h*1.67);
  wordmark(ctx,at(.72),h*.51,h*1.67);
  for (const x of [.047,.957]) flower(ctx,at(x),h*.50,h*.40);
}

export function sealArt(ctx,w,h, { drawSeal }) {
  if (drawSeal) return drawSeal(ctx,w,h);
  ctx.fillStyle = '#11131a';
  ctx.fillRect(0,0,w,h);
  ctx.translate(w/2,h/2);
  ctx.rotate(Math.PI/2);
  ctx.strokeStyle = ctx.fillStyle = '#fffdf6';
  ctx.lineWidth = w*.018;
  ctx.beginPath();
  ctx.arc(0,0,w*.447,0,Math.PI*2);
  ctx.stroke();
  type(ctx, 'Frais &',-w*.286,-h*.025,w*.572,'bold 93px Georgia, serif');
  type(ctx, 'fait maison',-w*.282,h*.127,w*.564,'bold 65px Georgia, serif');
}

export function baseArt(ctx,w,h) {
  ctx.scale(w/420,h/96);
  ctx.lineWidth=3;
  ctx.fillStyle=ctx.strokeStyle='#674124';
  ctx.beginPath();
  ctx.moveTo(8,10); ctx.lineTo(14,40); ctx.lineTo(28,40); ctx.lineTo(34,10); ctx.closePath();
  ctx.moveTo(21,40); ctx.lineTo(21,54); ctx.moveTo(9,54); ctx.lineTo(33,54);
  for (const x of [41,47,53]) { ctx.moveTo(x,10); ctx.lineTo(x,26); }
  ctx.moveTo(41,26); ctx.lineTo(53,26); ctx.moveTo(47,26); ctx.lineTo(47,54);
  ctx.moveTo(64,49); ctx.lineTo(90,5); ctx.lineTo(116,49); ctx.closePath();
  ctx.roundRect(142,8,172,48,6);
  ctx.moveTo(197,28); ctx.ellipse(177,28,20,13,0,0,TAU);
  ctx.moveTo(261,30); ctx.ellipse(243,30,18,7,0,0,TAU);
  ctx.rect(279,20,20,26); ctx.moveTo(274,16); ctx.lineTo(304,16);
  ctx.stroke();
  ctx.textAlign='center';
  ctx.font='bold 17px Arial';
  ctx.fillText('21',90,42);
  ctx.fillText('PAP',90,68);
  ctx.fillText('+',210,36);
  ctx.fillText('MADE IN',367,27);
  ctx.font='bold 35px Arial';
  ctx.fillText('EU',367,58);
  ctx.font='bold 11px Arial';
  for (let i=0; i<12; i++) ctx.fillText('★',367+43*Math.cos(i*TAU/12),40+34*Math.sin(i*TAU/12));

}

// The optional number is a transcription, never generated from a product name.
export function barcodePattern(value) {
  const left = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const parity = ['AAAAAA','AABABB','AABBAB','AABBBA','ABAABB','ABBAAB','ABBBAA','ABABAB','ABABBA','ABBABA'];
  if (!/^\d{13}$/.test(value) || [...value].reduce((n,c,i) => n+Number(c)*(i%2 ? 3 : 1),0)%10) {
    throw new Error('Invalid EAN-13');
  }
  const inverse = (word) => [...word].map((c) => c==='0' ? '1' : '0').join('');
  const a = [...value.slice(1,7)].map((c,i) => parity[value[0]][i] === 'A'
    ? left[c] : [...inverse(left[c])].reverse().join('')).join('');
  return '101' + a + '01010' + [...value.slice(7)].map((c) => inverse(left[c])).join('') + '101';
}

function barcode(ctx, code, y) {
  const bars = barcodePattern(code);
  for (let i=0; i<bars.length; i++) {
    if (bars[i] === '1') ctx.fillRect(156+i*5,y,5,i<3 || (i>=45 && i<50) || i>=92 ? 137 : 124);
  }
  type(ctx,code[0],131,y+145,17,'25px monospace');
  for (let i=0; i<12; i++) type(ctx, code[1+i],182+i*35+(i>=6?25:0),y+145,17,'25px monospace');
}

export function labelArt(ctx,w,h, label) {
  ctx.fillStyle = '#fffef9';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#231e20';
  if (label.draw) return label.draw(ctx,w,h);
  // Position in mm from the upper edge, so changing ticket length does not
  // move the name or weight around the bottom fold.
  const mm = w/58;
  const mono = 'bold 30px "Courier New", monospace';
  if (label.title) type(ctx,label.title,68,17.1*mm,Math.min(647,21.5*label.title.length),'bold 57px "Courier New", monospace');
  if (label.price) type(ctx,label.price,564,22.8*mm,169,'bold 57px "Courier New", monospace');
  if (label.packed) type(ctx,'Emballé le: '+label.packed,67,27.4*mm,517,mono);
  if (label.until) {
    type(ctx,'zu verbrauchen bis:',67,30.15*mm,362,mono);
    type(ctx,label.until,541,30.15*mm,193,mono);
  }
  for (let x=68;x<735;x+=20) ctx.fillRect(x,mm*32.6,8,1.7);
  let y = mm*38.5;
  function block(lines, font, advance) {
    ctx.font=font;
    for (const line of lines ?? []) {
      ctx.fillText(line,43,y,w-78);
      y += mm*advance;
    }
    y += mm*1.8;
  }
  block(label.description,'29px Georgia, serif',2.65);
  block(label.ingredients,'28px Georgia, serif',2.54);
  if (label.warning) block(label.warning,'bold 26px Arial, sans-serif',2.47);
  block(label.storage,'28px Georgia, serif',2.5);
  const bottom = h - mm*23;
  ctx.textAlign='center';
  ctx.font='bold 29px "Courier New", monospace';
  label.address?.forEach((line,i) => ctx.fillText(line,w/2,bottom - (label.address.length-i)*31));
  if (label.barcode) barcode(ctx,label.barcode,bottom-12);
}
