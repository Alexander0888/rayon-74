import { Color, Vector3 } from 'three';
import { FoodGeometry } from '../foodGeometry.js';
import { contactLight } from '../contact.js';
import { saladBed } from '../leaves.js';
import { halfEgg, cherry, mozzarella } from '../bianca.js';
import { rosette } from '../rampon.js';
import { packedKernel } from './packed-nuts.js';
import { lardon } from './bacon.js';
import { cutCherry } from './cherry.js';
import { settleLeaves } from './canopy.js';

// Closed-pack geometry for the six approved servings. Shares the A+B packaging.
const blend = (a, b, t) => new Color(a).lerp(new Color(b), Math.max(0, Math.min(t, 1)));
function packedTopping(g, item) {
  lardon(
    {
      patch(cols, rows, sample, options) {
        const nx = 16,
          ny = 18;
        g.patch(
          nx,
          ny,
          (u, v) => {
            const p = sample(u, v),
              { r, g } = p[3];
            p[3] = blend(0xbc3f21, 0xffae5e, g).lerp(new Color(0x691309), r * 0.4);
            return p;
          },
          options,
        );
      },
    },
    item,
  );
}
function packedCherry(g, item) {
  if (!item.cutUp) return cherry(g, item);
  let outer;
  cherry(
    {
      patch(n, m, sample) {
        outer ??= sample;
      },
    },
    item,
  );
  const buffer = new Float64Array(14);
  const id = new Vector3(),
    inv = g.matrix.clone().invert();
  const grid = {
    grid(nx, ny, wrap, emit) {
      const shell = nx === 120;
      g.patch(shell ? 40 : 6, shell ? 20 : 4, (u, v, i, j) => {
        const row = shell ? (j <= 9 ? j * 3 : 27 + (j - 9) * 4) : Math.round(v * ny);
        emit(buffer, u, row / ny, shell ? i * 3 : Math.round(u * nx), row);
        id.fromArray(buffer).applyMatrix4(inv);
        const code = buffer[8];
        let color =
          code === 11
            ? 0xf68f29
            : code === 9
              ? 0xeb1009
              : blend(0xf8230a, 0x960000, buffer[13]).lerp(new Color(0xff8e49), Math.min(1, 0.46 * buffer[3]));
        return [id.x, id.y, id.z, color, 1, code, buffer[6], buffer[7]];
      });
    },
  };
  cutCherry(
    grid,
    { grid() {} },
    (p, u, v) => {
      const [x, y, z, tint, light, kind, s, t] = outer(u, v, Math.round(u * 40), Math.round(v * 20));
      id.set(x, y, z).applyMatrix4(g.matrix).toArray(p);
      p[6] = s;
      p[7] = t;
      p[8] = kind;
      p[9] = 1;
    },
    item,
    false,
  );
}
function packedEgg(g, item) {
  const f = (item.seed % 347) * 0.723,
    factor = 0.917 + 0.043 * Math.sin(f * 1.56);
  halfEgg(
    {
      patch(nx, ny, fn) {
        g.patch(nx, ny, (u, v, i, j) => {
          const p = fn(u, v, i, j);
          if (j >= 11) {
            const t = j === 11 ? 0.42 : j === 12 ? 0.88 : 1;
            const bias = item.size[2] * -78;
            p[0] += t * (p[0] * (factor - 1) + 0.874 * Math.sin(f * 4.31));
            p[2] += t * ((p[2] - bias) * (factor - 1) + 0.85 * Math.cos(f * 2.21));
          }
          return p;
        });
      },
    },
    item,
  );
}
class ShopGeometry extends FoodGeometry {
  blades = [];
  start(item) {
    super.start(item);
    this.item = item;
  }
  patch(cols, rows, fn, opts) {
    const start = this.positions.length / 3;
    const f = this.full.length;
    super.patch(cols, rows, fn, opts);
    if (opts?.wrap !== false || !['lettuce', 'radicchio', 'rosette', 'rib'].includes(this.item.kind)) return;
    const data = new Float64Array(2 * 14 * (cols + 1) * (rows + 1));
    for (let k = 0; k < (cols + 1) * (rows + 1); k++)
      for (let i = 0; i < 3; i++) data[14 * k + i] = this.positions[3 * (start + k) + i];
    const indices = this.full.slice(f).map((i) => i - start);
    this.blades.push({
      geometry: { indices, data },
      start: 0,
      first: start,
      cols,
      rows,
      faceStart: 0,
      faceEnd: indices.length,
    });
  }
  finish(name) {
    settleLeaves(this.blades);
    for (const { first, geometry, cols, rows } of this.blades)
      for (let k = 0; k < (cols + 1) * (rows + 1); k++)
        this.positions[3 * (first + k) + 1] = geometry.data[14 * k + 1];
    contactLight(this);
    for (let i = 0; i < this.detail.length; i += 4) {
      const kind = this.detail[i + 2];
      if (kind === 6 || kind === 8) this.detail[i + 3] = 0.75 + 0.25 * this.detail[i + 3];
      if (kind === 12 || kind === 13) this.detail[i + 3] = 0.172 + 0.828 * this.detail[i + 3];
    }
    return super.finish(name);
  }
}
export function filling(recipe) {
  const g = new ShopGeometry();
  let slot = 0;
  const shapes = {
    egg: packedEgg,
    cherry: packedCherry,
    mozzarella,
    lardon: packedTopping,
    walnut: (g) => packedKernel(g, recipe.variant, slot++),
  };
  for (const item of recipe.items) {
    g.start(item);
    shapes[item.kind](g, item);
  }
  saladBed(g, recipe, recipe.type === 'rampon' ? rosette : undefined);
  return g.finish(recipe.type + ' · ' + recipe.variant);
}
