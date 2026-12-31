import { ExtrudeGeometry, Path, Shape } from 'three';

// Narrow, widely spaced applied lettering. Plot the outlines directly so
// the lower-case a, tilted e and open terminals don't depend on local fonts.
function glyphs(extra = false) {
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
  if (!extra) return shapes;
  // The same single-storey a, terminals and letter weight continue along
  // both returns. Accents are separate pieces of black applied lettering.
  const [,smallA,l,,d,e,s]=shapes;
  const alphabet={a:[smallA],l:[l],d:[d],e:[e],s:[s]};
  const letter=(key,points,hole)=>{
    outline(0,points,hole);
    (alphabet[key]??=[]).push(shapes.pop());
  };
  letter('P',[[0,0],[6,0],[6,19],[14,19],[36,19,35,49,15,49],[0,49]],
    [[6,24],[6,44],[14,44],[27,44,28,24,14,24]]);
  letter('t',[[7,46],[13,48],[13,36],[22,36],[22,31],[13,31],[13,9],
    [13,3,18,4,22,6],[22,1],[11,-2,7,1,7,9],[7,31],[1,31],[1,36],[7,36]]);
  letter('c',[[25,35],[25,30],[1,41,0,-5,25,7],[25,2],[-8,-12,-8,49,25,35]]);
  letter('u',[[1,36],[7,36],[7,12],[7,3,13,2,22,9],[22,36],[28,36],[28,0],[23,0],[22,4],
    [12,-4,1,-1,1,11]]);
  letter('i',[[0,0],[6,0],[6,36],[0,36]]);
  letter('i',[[3,45],[-2,45,-2,53,3,53],[8,53,8,45,3,45]]);
  letter('n',[[0,0],[6,0],[6,28],[12,33,21,35,21,25],[21,0],[27,0],[27,26],
    [27,38,17,41,6,32],[5,36],[0,36]]);
  letter('D',[[0,0],[12,0],[40,0,41,49,12,49],[0,49]],
    [[6,5],[6,44],[12,44],[32,44,33,5,12,5]]);
  letter('r',[[0,0],[6,0],[6,25],[10,31,15,32,20,31],[20,37],[14,38,9,35,6,31],[5,36],[0,36]]);
  letter('C',[[32,48],[32,42],[-2,56,-2,-8,32,7],[32,1],[-10,-13,-10,61,32,48]]);
  letter('o',[[14,0],[-5,0,-5,37,14,37],[34,37,34,0,14,0]],
    [[14,5],[26,5,26,32,14,32],[3,32,3,5,14,5]]);
  letter('v',[[0,36],[6,36],[15,7],[24,36],[30,36],[18,0],[12,0]]);
  letter('é',[[11,42],[18,42],[28,55],[20,55]]);
  return alphabet;
}

const word = new ExtrudeGeometry(glyphs(), {
  depth: .7, bevelSegments: 1, bevelSize: .075, bevelThickness: .08, curveSegments: 10,
});
word.translate(-162.5,-27,0);
word.scale(.00149,.00142,.001);

export function saladSign(model, material, center) {
  model.put(word, material, center);
}

const alphabet = glyphs(true), words=new Map();
function lettering(text) {
  const shapes=[];
  let x=0;
  for(const ch of text) {
    if(ch===' ') {x+=28;continue;}
    const group=alphabet[ch==='é'?'e':ch];
    const pts=group.flatMap(s=>s.getPoints(14));
    const left=Math.min(...pts.map(p=>p.x));
    const right=Math.max(...pts.map(p=>p.x));
    function offset(path,dx) {
      return path.getPoints(14).map(p=>p.setX(p.x+dx));
    }
    for(const path of group) {
      const shape=new Shape(offset(path,x-left));
      for(const hole of path.holes)shape.holes.push(new Path(offset(hole,x-left)));
      shapes.push(shape);
    }
    if (ch==='é')shapes.push(new Shape(offset(alphabet['é'][0],x)));
    x+=right-left+24;
  }
  const mesh=new ExtrudeGeometry(shapes,{depth:1.6,bevelEnabled:false});
  const width={'Plats cuisinés':.967,Desserts:.638,Conveniences:.965}[text];
  mesh.translate(-(x-24)/2,-27,0);
  mesh.scale(width/(x-24),.00176,.001);
  mesh.userData.sign=text;
  return mesh;
}

export function counterSign(model,material,text,center) {
  if(!words.has(text))words.set(text,lettering(text));
  model.part('enseigne-'+text).put(words.get(text),material,center);
}
