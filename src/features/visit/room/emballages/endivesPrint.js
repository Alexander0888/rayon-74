import * as THREE from 'three';
import { paintedTexture } from '../../texture.js';
import { randomFrom } from '../../christmas/geometry.js';
import { ribbedSkin } from '../../salads/miniEndives.js';

function oval(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, text, x, y, width, font, color) {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y, width);
}

// Each roll repeats the small bilingual seal over the large end label.
function crunchi(ctx, x, y, large, french) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(large ? -0.32 : -0.04);
  if (large) ctx.scale(1.92, 1.92);
  const fade = ctx.createLinearGradient(-32, -44, 24, 62);
  fade.addColorStop(0, '#a4bf4c');
  fade.addColorStop(0.62, '#ebeea2');
  fade.addColorStop(1, '#fff5cc');
  oval(ctx, 0, 0, 68, 52, fade);
  oval(ctx, -5, -25, 51, 26, '#307838');
  oval(ctx, -4, -34, 15, 6, '#fff8de');
  oval(ctx, -6, -32, 13, 5, '#ffdb44');
  ctx.scale(0.75, 1);
  ctx.strokeStyle = '#fff5dc';
  ctx.lineWidth = 2;
  ctx.textAlign = 'center';
  ctx.font = '900 35px Arial, sans-serif';
  ctx.strokeText('CRUNCHI', 0, 11, 146);
  ctx.fillStyle = '#92142f';
  ctx.fillText('CRUNCHI', 0, 11, 146);
  line(ctx, french ? 'Jeunes pousses' : 'Jungchicorée', 0, 31, 126, 'italic bold 18px Georgia', '#184629');
  if (large) line(ctx, 'L’endive à croquer !', 0, 42, 110, 'italic 11px Georgia', '#193627');
  ctx.restore();
}

function miniPrint() {
  const random = randomFrom(491);
  return paintedTexture(640, 1152, (ctx, w, h) => {
    crunchi(ctx, 290, 222, true, true);
    for (let i = 0; i < 6; i++) crunchi(ctx, 249, 148 + i * 169, false, i % 2);
    const lime = ctx.createLinearGradient(0, 0, 180, 0);
    lime.addColorStop(0, '#7a9700');
    lime.addColorStop(0.75, '#b1c900');
    lime.addColorStop(1, '#ccdf01');
    ctx.fillStyle = lime;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y <= h; y += 3) ctx.lineTo(139 + 28 * random(), y);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#69632c';
    ctx.fillRect(4, 394, 127, 3);
    // Narrow blank strip used for the underside of the wrap.
    ctx.clearRect(w - 4, 0, 4, h);
  });
}

function diva(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  oval(ctx, 0, 0, 316, 62, '#fffaf5');
  line(ctx, 'SWISS DIVA', -8, -4, 431, 'bold 57px Georgia', '#b91810');
  oval(ctx, 190, -29, 13, 13, '#c9260f');
  ctx.fillStyle = '#fff';
  ctx.fillRect(188, -37, 4, 16);
  ctx.fillRect(182, -31, 16, 4);
  line(ctx, 'CHICORÉE / ENDIVE', 0, 24, 285, 'bold 23px Arial', '#372249');
  line(ctx, 'SCHWEIZ / SUISSE / SVIZZERA', 0, 44, 274, 'bold 15px Arial', '#372249');
  ctx.restore();
}

function divaPrint(front) {
  return paintedTexture(1536, 640, (ctx, w, h) => {
    // Preserve the existing illustration. Its old red fastener is outside the crop.
    ctx.drawImage(front.image, 208, 0, 608, 474, 0, 0, 768, h);
    const lower = ctx.createLinearGradient(0, 447, 0, 630);
    lower.addColorStop(0, '#48186400');
    lower.addColorStop(0.62, '#471768f0');
    lower.addColorStop(1, '#431865');
    ctx.fillStyle = lower;
    ctx.fillRect(0, 447, 768, 193);
    ctx.fillStyle = '#431865';
    ctx.fillRect(0, 0, 60, 640);
    ctx.fillRect(690, 0, 78, 640);
    diva(ctx, 384, 496, 1);
    ctx.fillRect(768, 436, 768, 204);
    diva(ctx, 1152, 509, 0.86);
    ctx.fillStyle = '#fff7e9';
    ctx.fillRect(805, 289, 89, 107);
    ctx.fillStyle = '#d7321d';
    ctx.fillRect(818, 295, 63, 62);
    ctx.fillStyle = '#fff';
    ctx.fillRect(842, 303, 15, 46);
    ctx.fillRect(827, 319, 45, 15);
    line(ctx, 'SUISSE', 849, 373, 75, 'bold 17px Arial', '#2b2827');
    line(ctx, 'GARANTIE', 849, 388, 75, 'bold 13px Arial', '#2b2827');
    line(ctx, '500 g', 849, 425, 85, 'bold 26px Georgia', '#3b2237');
    ctx.strokeStyle = '#6e4539';
    ctx.lineWidth = 2;
    ctx.strokeRect(906, 280, 482, 85);
    for (const [i, text] of [
      'Wichtige Nährstoffe. Schnelle Zubereitung. Besonderes Genusserlebnis.',
      'Des nutriments essentiels. Préparation rapide. Une belle expérience culinaire.',
      'Nutrienti importanti. Preparazione rapida. Un’esperienza speciale di piacere.',
    ].entries()) line(ctx, text, 1147, 303 + i * 26, 464, 'bold 22px Arial', '#bd420e');
    line(ctx, 'Einfach gesund und gut – Rezepte auf: swissdiva.ch | Simplement sain et bon –',
      1147, 392, 476, 'bold 19px Arial', '#412d30');
    line(ctx, 'recettes sur : swissdiva.ch | Semplicemente sano e buono – ricette su: swissdiva.ch',
      1147, 415, 476, 'bold 19px Arial', '#412d30');
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(1405, 197, 98, 230);
    ctx.fillStyle = '#30232d';
    const random = randomFrom(952);
    for (let y = 206; y < 417; y += 3 + random() * 4) ctx.fillRect(1413, y, 77, 1 + random() * 2.7);
    // The narrow yellow band at the top of this atlas is mapped only onto the clip.
    ctx.fillStyle = '#f4c414';
    ctx.fillRect(0, 0, 768, 17);
  });
}

function contactShade() {
  return paintedTexture(96, 96, (ctx) => {
    for (let r = 48; r > 28; r--) {
      ctx.fillStyle = '#0a051510';
      ctx.beginPath();
      ctx.roundRect(48 - r, 48 - r, 2 * r, 2 * r, 14);
      ctx.fill();
    }
  });
}

function trayShadows() {
  return paintedTexture(192, 384, (ctx, w, h) => {
    ctx.fillStyle = '#faf5ef';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(94, 194 + (i - 2.5) * 57.6);
      ctx.scale(2.3, 1);
      const shade = ctx.createRadialGradient(0, 0, 4, 0, 0, 37);
      shade.addColorStop(0, '#413203ed');
      shade.addColorStop(0.68, '#58451d9c');
      shade.addColorStop(1, '#58341a00');
      oval(ctx, 0, 0, 37, 37, shade);
      ctx.restore();
    }
  });
}

export function endiveMaterials(m, mini) {
  const skin = m.textures['december-endive-ribs'] ??= ribbedSkin();
  const shade = m.textures['december-endive-contact'] ??= contactShade();
  const contact = m.material({ map: shade, transparent: true, depthWrite: false, roughness: 1 });
  const map = mini ? miniPrint() : divaPrint(m.textures['salad-swiss-diva-print']);
  map.anisotropy = 4;
  m.textures[mini ? 'december-crunchi' : 'december-diva'] = map;
  const leaf = m.material({ map: skin, bumpMap: skin, bumpScale: 0.00039, vertexColors: true,
    roughness: 0.53, side: THREE.DoubleSide });
  if (mini) m.textures['december-crunchi-card'] = trayShadows();
  const paper = mini && m.material({ map: m.textures['december-crunchi-card'], color: 0xcfcac6,
    vertexColors: true, bumpMap: m.textures.paper, bumpScale: 0.00014, roughness: 0.91 });
  const ink = m.material({ map, color: 0xe4e0df, alphaTest: 0.37, roughness: 0.53, side: THREE.DoubleSide });
  if (!mini) ink.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      if (!gl_FrontFacing) diffuseColor.rgb = vec3(.052,.011,.105);
    `);
  };
  const normalMap = m.textures['salad-swiss-diva-folds'];
  normalMap.colorSpace = THREE.NoColorSpace;
  const film = m.material({ normalMap, normalScale: new THREE.Vector2(0.76, 0.76),
    roughness: 0.17, metalness: 0.15, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  // A single reflective surface covers both bare film and print. Reflections
  // change with the viewing angle, including over the folds near the ends.
  film.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float spec = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
      diffuseColor.a = .012 + .14 * grazing * grazing + min(.42, spec * 1.34);
      #include <opaque_fragment>
    `);
  };
  return { leaf, ink, film, paper, contact };
}
