import { cylinder, plane, tau, printFace } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { slip } from './print.js';

const { sin, cos, PI } = Math;

function crate(p, m, w, h, d) {
  // Open side towards the shopper. Top and bottom planks carry both
  // the bakery stock and the feet of the smaller crates above.
  const n = Math.round(d / .068);
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const z = (i + .5 - n / 2) * d / n;
      const tint = [0xffedd2, 0xfff1dc, 0xf7ddb9, 0xffecd0][i % 4];
      p.box(m.pine, [0, s < 0 ? .007 : h - .007, z], [w, .014, d / n - .012], undefined, tint);
      p.box(m.pine, [s * (w / 2 - .007), h / 2, z], [.014, h - .028, d / n - .015], undefined, tint);
      for (const x of [-w / 2 + .019, w / 2 - .019]) {
        p.put(cylinder, m.iron, [x, h, z + .01 * s], [.00124, .00036, .00124]);
      }
    }
    for (const end of [-1, 1]) {
      p.box(m.pine, [s * (w / 2 - .026), h / 2, end * (d / 2 - .025)], [.024, h - .028, .022]);
    }
  }
  const rows = Math.round(h / .072);
  for (let j = 0; j < rows; j++) {
    const pitch = (h - .028) / rows;
    p.box(m.pine, [0, .014 + (j + .5) * pitch, -d / 2 + .006], [w - .028, pitch - .013, .012],
      undefined, j % 2 ? 0xd8ac84 : 0xe5b98f);
  }
}

function slate(p, m, index, tilt = -.18) {
  p.box(m.iron, [0, .005, -.019], [.032, .009, .052]);
  p.box(m.iron, [0, -.017, .004], [.019, .036, .006]);
  const facing = p.child([0, -.043, .016], [tilt, 0, 0]);
  facing.box(m.frame, [0, 0, 0], [.126, .083, .005]);
  slip(facing, m, index, [0, 0, printFace(.005)], .124, .081);
}

export function pineDisplay(deck, m) {
  crate(deck.part('socle-bas').child([-.624, 0, -.246]), m, .34, .213, .284);
  crate(deck.part('socle-haut').child([-.141, 0, -.255]), m, .602, .406, .276);
  crate(deck.part('casier-haut').child([-.026, .406, -.255]), m, .35, .30, .273);
  crate(deck.part('casier-avant').child([-.079, 0, .146]), m, .328, .258, .48);
  crate(deck.part('casier-pains').child([.486, 0, -.27]), m, .615, .342, .249);
  slate(deck.part('prix-galette').child([-.22, .4055, -.092]), m, 2);
  slate(deck.part('prix-nature').child([.265, .3415, -.1455]), m, 4);
  const clip = deck.part('prix-chocolat');
  clip.rod(m.iron, [-.738, .042, .427], [-.738, .085, .401], .006);
  const left = clip.child([-.738, .091, .405], [-.954, 0, 0]);
  left.box(m.iron, [0, 0, -.0065], [.03, .024, .008]);
  left.box(m.frame, [0, 0, 0], [.126, .083, .005]);
  slip(left, m, 3, [0, 0, printFace(.005)], .124, .081);
}

export function spareCrate(base, m) {
  crate(base.part('caisse-au-sol').child([.765, 0, -.022], [0, PI / 2, 0]), m, .356, .577, .199);
}

// Split willow over radial stakes. One strand is instanced in alternately
// reversed courses. Distant baskets keep the woven silhouette at lower cost.
const strand = shape('Osier de boulangerie', (add, far) => {
  add(null, far ? 42 : 144, far ? 3 : 6, (u, v) => {
    const a = u * tau, b = v * tau;
    const over = cos(18 * a);
    const r = 1 + .018 * over + .024 * cos(b) + .006 * sin(7 * a);
    return [r * sin(a), sin(b) + .216 * cos(5 * a), r * cos(a), u, v,
      .692 + .23 * cos(b) + .067 * over + .074 * sin(7 * a)];
  }, false, true);
});
const stake = shape('Montant en osier', (add, far) => {
  add(null, far ? 3 : 6, far ? 3 : 9, (u, v) => {
    const a = tau * u, r = .486 + .476 * v ** .781;
    return [.017 * sin(a), .027 + .533 * v - .009 * cos(a), r + .011 * cos(a), u, v, .446 + .197 * v];
  }, false, true);
});
const border = shape('Tresse en saule', (add, far) => {
  add(null, far ? 60 : 216, far ? 3 : 6, (u, v) => {
    const a = u * tau, b = v * tau;
    const r = .959 + .021 * cos(b) + .017 * sin(26 * a);
    return [r * sin(a), .549 + .021 * sin(b) + .018 * cos(26 * a), r * cos(a), u, v, .72 + .159 * sin(b)];
  }, false, true);
});

function wicker(p, m, radius) {
  const bowl = p.child([0, 0, 0], undefined, [radius, radius, radius]);
  bowl.put(cylinder, m.reed, [0, .024, 0], [.487, .048, .487]);
  for (let i = 0; i < 36; i++) bowl.put(stake, m.weave, [0, 0, 0], undefined, [0, tau * i / 36, 0], 0xbea488);
  for (let row = 0; row < 15; row++) {
    const t = row / 15, r = .488 + .476 * t ** .781;
    bowl.put(strand, m.weave, [0, .027 + .53 * t, 0], [r, .019, r], [0, row % 2 * PI / 18, 0],
      [0xbfa78b, 0x9c846e, 0x887059, 0xb8a48d, 0xb19a80][row % 5]);
  }
  for (let i = 0; i < 4; i++) {
    bowl.put(border, m.weave, [0, 0, 0], undefined, [0, PI * i / 52, 0], i % 2 ? 0xbda895 : 0x968272);
  }
  return p.child([0, .048 * radius, 0]);
}

export function breadBaskets(deck, m) {
  function bowl(id, x, y, z, radius, tilt = 0) {
    const support = deck.part(id).child([x, y, z]);
    support.put(plane, m.shadow, [0, .001, 0], [radius * 1.79, radius * 1.69, 1], [-PI / 2, 0, 0]);
    const lift = tilt ? .057 : 0;
    if (tilt) {
      // The front rim is pitched down. Two cleats support the tilted foot.
      for (const s of [-1, 1]) {
        const depth = s * .072, h = lift - Math.tan(tilt) * depth;
        support.box(m.pine, [0, h / 2, depth], [.162, h, .018]);
      }
    }
    return wicker(support.child([0, lift, 0], [tilt, 0, 0]), m, radius);
  }
  return {
    chocolate: bowl('panier-chocolat', -.522, 0, .128, .246, .385),
    nature: bowl('panier-nature', .466, 0, .145, .246),
    assorted: bowl('panier-pains', .497, .342, -.217, .218),
  };
}
