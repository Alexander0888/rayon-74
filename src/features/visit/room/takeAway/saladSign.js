import { ExtrudeGeometry, Path, Shape } from 'three';

// Narrow, widely spaced applied lettering. Plot the outlines directly so
// the lower-case a, tilted e and open terminals don't depend on local fonts.
function glyphs() {
  const shapes = [];
  function outline(x, path, hole) {
    const draw = (s, entries) => {
      for (const [i, row] of entries.entries()) {
        const coords = row.map((n, j) => (j % 2 ? n : n + x));
        if (!i) s.moveTo(...coords);
        else if (row.length === 2) s.lineTo(...coords);
        else s.bezierCurveTo(...coords);
      }
      s.closePath();
      return s;
    };
    const shape = draw(new Shape(), path);
    if (hole) shape.holes.push(draw(new Path(), hole));
    shapes.push(shape);
  }
  outline(0, [[26,41],[22,43,19,44,15,44],[9,44,6,41,6,37],[6,26,28,28,28,13],
    [28,4,21,0,13,0],[7,0,3,1,0,2],[0,8],[4,6,9,5,13,5],
    [19,5,22,8,22,12],[22,24,0,21,0,36],[0,45,7,49,15,49],[19,49,23,48,26,47]]);
  function a(x) {
    outline(x, [[2,29],[2,34],[5,36,10,37,14,37],[23,37,26,33,26,25],[26,8],
      [26,5,27,4,30,4],[30,1],[25,-1,21,0,20,5],[16,1,12,0,9,0],
      [-4,0,-6,22,16,22],[20,22],[20,26],[20,33,12,34,2,29]],
    [[20,18],[17,18],[3,18,3,5,11,5],[14,5,18,7,20,10]]);
  }
  a(53);
  outline(109, [[0,0],[5.8,0],[5.8,54],[0,54]]);
  a(143);
  outline(195, [[22,0],[21,5],[17,1,14,0,10,0],[-7,0,-4,37,15,37],
    [18,37,19,37,21,36],[21,54],[27,54],[27,0]],
  [[21,31],[19,32,17,32,15,32],[3,32,2,5,12,5],[16,5,19,8,21,11]]);
  outline(249, [[26,3],[21,1,18,0,13,0],[-6,0,-5,37,14,37],[23,37,28,29,27,17],
    [6,17],[6,4,14,2,26,8]], [[6,21],[21,21],[21,36,8,37,6,21]]);
  outline(301, [[22,30],[12,35,2,31,9,24],[15,20,24,20,24,11],
    [24,0,10,-2,1,2],[1,8],[10,3,22,5,17,13],[12,17,0,17,0,27],[0,36,11,40,22,35]]);
  return shapes;
}

const word = new ExtrudeGeometry(glyphs(), {
  depth: .7, bevelSegments: 1, bevelSize: .075, bevelThickness: .08, curveSegments: 10,
});
word.translate(-162.5,-27,0);
word.scale(.00149,.00142,.001);

export function saladSign(model, material, center) {
  model.put(word, material, center);
}
