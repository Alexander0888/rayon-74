import { days, rosters } from './planning.js';

const workers = rosters.flatMap((group) => group.rows.map((row) => row.name));
const blue = '#2263a2',
  ink = '#24292d',
  grey = '#646b70';

// Form sizes below are print pixels. The printer lives on the reverse of
// the counter and uses only the seven display names in the weekly plan.
function pen(c, w, h) {
  function rect(x, y, width, height, color) {
    c.fillStyle = color;
    c.fillRect(x, y, width, height);
  }
  function txt(s, x, y, size = 27, style = '', color = ink, max = w - x - 32) {
    c.font = style + ' ' + size + 'px Arial, Helvetica, sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = color;
    c.fillText(s, x, y, max);
  }
  function title(s) {
    txt(s, 47, 68, 39, 'bold', ink, w - 98);
    rect(46, 110, w - 92, 3, ink);
  }
  function lines(rows, x, y, step = 38, size = 26) {
    rows.forEach((str, i) => txt(str, x, y + step * i, size));
  }
  function ruled(x, y, width, height, columns, rows) {
    for (const left of [0, ...columns, 1]) rect(x + left * width, y, 2, height, grey);
    for (let j = 0; j <= rows; j++) rect(x, y + (height * j) / rows, width, 2, grey);
  }
  function footer(t) {
    rect(44, h - 68, w - 88, 2, grey);
    txt(t, 45, h - 42, 19, '', grey);
  }
  return { rect, txt, title, lines, ruled, footer };
}

export function staff(c, w, h) {
  const { rect, txt, ruled, footer } = pen(c, w, h);
  rect(22, 32, w - 44, 57, '#202329');
  txt('Liste des collaborateurs', 42, 60, 29, 'bold', '#fff');
  const x = 28,
    y = 111,
    width = w - 56;
  rect(x, y, width, 47, '#e0e3e6');
  ruled(x, y, width, 376, [0.52, 0.808], 8);
  for (const [label, dx] of [
    ['Prénom et nom', 12],
    ['Rayon', 0.52 * width + 12],
    ['Fonction', 0.808 * width + 10],
  ]) {
    txt(label, x + dx, y + 25, 23, 'bold');
  }
  workers.forEach((name, i) => {
    const row = y + 71 + i * 47;
    txt(name, x + 12, row, 26);
    txt(i < 5 ? 'Fruits / Légumes' : 'Take Away', x + 0.52 * width + 12, row, 23);
    txt('Vente', x + 0.808 * width + 12, row, 23);
  });
  footer('Équipe du rayon 74');
}

export function cleaning(c, w, h) {
  const { rect, txt, ruled, footer } = pen(c, w, h);
  txt('Plan de nettoyage', 48, 70, 38, 'bold');
  rect(36, 121, w - 72, 45, '#22262a');
  txt('Atelier  •  Contrôles de la semaine', 44, 142, 26, 'bold', '#fff');
  const tasks = [
    'Plans de travail',
    'Éviers et robinets',
    'Balance et imprimante',
    'Petit matériel',
    'Étagères',
    'Bacs inox',
    'Planches',
    'Chariot',
    'Poignées',
    'Vitrines',
    'Sol',
  ];
  const cols = [0.434, 0.543, 0.652, 0.761, 0.87];
  ruled(36, 187, w - 72, 864, cols, 12);
  cols.forEach((v, i) => txt(['LUN', 'MAR', 'MER', 'JEU', 'SAM'][i], 47 + (w - 72) * v, 222, 21, 'bold'));
  tasks.forEach((t, i) => {
    txt(t, 46, 292 + i * 72, 22);
    for (let j = 0; j < 5; j++) {
      const x = 46 + (w - 72) * cols[j],
        y = 292 + i * 72;
      txt((j + i) % 4 ? '✓' : '', x + 14, y, 26, '', '#31445a');
    }
  });
  footer('Rangement et entretien  /  Décembre');
}

export function decoration(c, w, h) {
  const { rect } = pen(c, w, h);
  rect(0, 0, w, h, '#f8f1e5');
  for (let i = 0; i < 24; i++)
    for (const x of [19, w - 20]) {
      c.save();
      c.translate(x, 23 + 48 * i);
      c.rotate(i % 2 ? 0.48 : -0.48);
      c.fillStyle = ['#9ca99c', '#c4a887', '#657a87'][i % 3];
      c.beginPath();
      c.ellipse(0, 0, 8, 17, 0.13, 0, 6.29);
      c.fill();
      c.restore();
    }
  for (let i = 0; i < 17; i++) {
    rect(17 + 43 * i, h - 19, 19, 8, i % 2 ? '#b49a77' : '#77868f');
  }
}

export function directory(c, w, h) {
  const { txt, rect, footer } = pen(c, w, h);
  txt('Répertoire du rayon', 32, 62, 37, 'bold');
  const titles = ['Vente', 'Réserve', 'Services'];
  const groups = [
    ['Fruits et légumes', 'Take Away', 'Épicerie', 'Boulangerie'],
    ['Réception', 'Quai', 'Chambre froide'],
    ['Accueil', 'Entretien', 'Assistance', 'Direction'],
  ];
  let y = 116,
    index = 0;
  groups.forEach((group, i) => {
    rect(24, y, w - 48, 49, '#e4e5ea');
    txt(titles[i], 37, y + 23, 28, 'bold');
    y += 75;
    for (const role of group) {
      txt(role, 37, y, 25);
      txt('Poste ' + String.fromCharCode(65 + index++), w * 0.681, y, 24, 'bold');
      rect(36, y + 24, w - 72, 1, '#b2b5b8');
      y += 55;
    }
    y += 21;
  });
  footer('Accueil  /  Vente  /  Réserve');
}

export function sharedJobs(c, w, h) {
  const { rect, txt, ruled, footer } = pen(c, w, h);
  txt('Tâches partagées du rayon 74', 39, 62, 38, 'bold');
  const list = [
    ['Ouverture', 'Mettre les étiquettes du jour en place.'],
    ['Fruits', 'Préparer les fruits à découper.'],
    ['Légumes', 'Sortir les bacs pour la préparation.'],
    ['Pesée', 'Contrôler le stock de rouleaux.'],
    ['Emballage', 'Préparer les barquettes et couvercles.'],
    ['Vitrine', 'Compléter les rangées de salades.'],
    ['Comptoir', 'Ranger la vaisselle propre.'],
    ['Matériel', 'Rendre les pinces et les plateaux.'],
    ['Relève', 'Signaler les manques à la prochaine équipe.'],
    ['Fermeture', 'Compléter la feuille de suivi.'],
  ];
  const y = 206,
    rh = 61;
  rect(37, y, w - 74, rh, '#82bedc');
  txt('Zone', 49, y + rh / 2, 26, 'bold');
  txt('À faire ensemble', w * 0.327, y + rh / 2, 26, 'bold');
  ruled(37, y, w - 74, rh * (1 + list.length), [0.29], 1 + list.length);
  list.forEach(([a, b], i) => {
    txt(a, 49, y + (i + 1.5) * rh, 23, 'bold');
    txt(b, w * 0.327, y + (i + 1.5) * rh, 23, '', ink, w * 0.609);
  });
  txt('En fin de service', 43, y + rh * 12, 25, 'bold');
  txt('Laisser la place libre pour la prochaine équipe.', 43, y + rh * 12 + 43, 24);
  footer('Rayon 74  •  Organisation du travail');
}

export function leave(c, w, h) {
  const { rect, txt, ruled, footer } = pen(c, w, h);
  txt('Demandes de congé', 48, 65, 36, 'bold');
  txt('Janvier 2027', w * 0.7, 66, 28, 'bold');
  txt('Demandes à confirmer avec la personne responsable.', 45, 142, 24);
  const x = 44,
    y = 197,
    rh = 67;
  rect(x, y, w - 88, rh, '#e7e9ea');
  ruled(x, y, w - 88, rh * 13, [0.41, 0.68], 13);
  for (const [title, dx] of [
    ['Nom', 56],
    ['Date', w * 0.436],
    ['Période', w * 0.69],
  ])
    txt(title, dx, y + 35, 24, 'bold');
  const records = [
    [workers[5], '11.01.2027', 'Matin'],
    [workers[2], '18.01.2027', 'Journée'],
    [workers[6], '26.01.2027', 'Après-midi'],
  ];
  records.forEach((record, i) =>
    record.forEach((value, j) => {
      c.save();
      c.translate([54, w * 0.43, w * 0.69][j], y + (i + 1.5) * rh);
      c.rotate([-0.027, 0.019, -0.033][i]);
      c.fillStyle = ['#2c4b84', '#253763', '#41455d'][i];
      c.font = 'italic 34px "Bradley Hand", "Noteworthy", cursive';
      c.textBaseline = 'middle';
      c.fillText(value, 0, 0, w * (j ? 0.228 : 0.34));
      c.restore();
    }),
  );
  footer('Une demande ne vaut pas confirmation.');
}

export function calendar(c, w, h) {
  const { title, txt, ruled } = pen(c, w, h);
  title('Présences  •  Janvier');
  const columns = Array.from({ length: 6 }, (_, i) => (i + 1) / 7);
  ruled(41, 142, w - 82, 456, columns, 6);
  const cell = (w - 82) / 7;
  days.forEach((d, i) => txt(d.slice(0, 3), 54 + cell * i, 178, 24, 'bold'));
  for (let i = 0; i < 31; i++) txt(String(i + 1), 59 + cell * ((i + 4) % 7), 254 + 76 * Math.floor((i + 4) / 7), 27);
}

export function shortList(c, w, h) {
  const { txt, rect, ruled } = pen(c, w, h);
  txt('Préparations', 23, 42, 32, 'bold');
  const items = [
    'Rampon',
    'La Bianca',
    'Salade Terre',
    'La Grèce',
    'Avocat',
    'Fermière',
    'Taboulé',
    'Tomates',
    'Carottes',
    'Pâtes',
    'Pesto',
    'Mini-burgers',
    'Rôti',
    'Demi-poulet',
    'Cuisses',
    'Sauce',
    'Jus frais',
    'Fruits',
    'Sandwichs',
    'Desserts',
    'Boissons',
    'Barquettes',
    'Sachets',
    'Couverts',
  ];
  rect(22, 103, w - 44, 41, '#d4d8db');
  ruled(22, 103, w - 44, 41 * (items.length + 1), [0.657, 0.823], items.length + 1);
  txt('Article', 32, 124, 22, 'bold');
  txt('Mat.', w * 0.66, 124, 20, 'bold');
  txt('Soir', w * 0.805, 124, 20, 'bold');
  items.forEach((t, i) => {
    txt(t, 32, 165 + 41 * i, 22);
    txt(String(2 + (i % 6)), w * 0.682, 165 + 41 * i, 21);
    txt(String(1 + (i % 4)), w * 0.852, 165 + 41 * i, 21);
  });
}

export function memo(c, w, h) {
  const { title, txt, lines, footer } = pen(c, w, h);
  title('Relève du comptoir');
  const sections = [
    [
      'Avant la pause',
      'Informer la personne qui prend le relais.',
      'Laisser la liste du jour près du planning.',
      'Noter les produits à compléter.',
    ],
    [
      'À la reprise',
      'Regarder la liste des préparations.',
      'Faire le tour des deux vitrines.',
      'Vérifier les réserves de barquettes et de film.',
    ],
    [
      'Avant le départ',
      'Ranger le chariot et les planches.',
      'Rapporter les bacs propres à leur place.',
      'Laisser le plan de travail dégagé.',
    ],
  ];
  sections.forEach(([t, ...items], i) => {
    const y = 218 + 244 * i;
    txt(t, 56, y, 30, 'bold');
    lines(items, 56, y + 58, 46, 26);
  });
  txt('Merci à toute l’équipe !', 51, 1029, 33, 'italic', '#2b4463');
  footer('Rappel  /  Atelier Take Away');
}

export function guide(c, w, h, plonge = false) {
  const { rect, txt, lines } = pen(c, w, h);
  const contact = plonge === 'contact';
  const jobs = contact
    ? [
        ['Mise en place', 'Prévoir les sandwichs du jour.', 'Préparer les emballages.'],
        ['Commande', 'Confirmer le choix du client.', 'Vérifier le nombre de portions.'],
        ['Relève', 'Noter les produits à compléter.', 'Ranger les ustensiles.'],
      ]
    : plonge
      ? [
          ['Trier les bacs', 'Séparer les petits ustensiles', 'des grands récipients.'],
          ['Ranger la vaisselle', 'Rassembler les couvercles.', 'Empiler les bacs par format.'],
          ['Libérer le chariot', 'Remettre les planches', 'dans le support.'],
        ]
      : [
          ['Préparation', 'Prévoir les légumes du jour.', 'Choisir les bacs et les planches.'],
          ['Étiquetage', 'Noter le nom de la préparation.', 'Vérifier la date et le poids.'],
          ['Rangement', 'Remettre les accessoires en place.', 'Laisser le plan de travail dégagé.'],
        ];
  const title = contact ? 'Comptoir chaud' : plonge ? 'Organisation de la plonge' : 'Préparations de l’atelier';
  rect(40, 137, w - 80, 78, blue);
  txt(title, 76, 177, 36, 'bold', '#ffffff');
  txt('MANOR FOOD', 48, 72, 25, 'bold', blue);
  jobs.forEach(([name, ...steps], i) => {
    const y = 256 + i * 236;
    rect(42, y, w - 84, 44, blue);
    txt(name, 133, y + 21, 25, 'bold', '#fff');
    rect(42, y + 44, 76, 145, '#efd544');
    txt(String(i + 1), 65, y + 111, 39, 'bold', blue);
    lines(steps, 139, y + 89, 45, 24);
  });
  rect(41, 983, w - 82, 24, blue);
  txt('À voir avec la personne responsable en cas de doute.', 46, 1056, 23, '', grey);
}

export function slip(c, w, h, price) {
  const { txt, rect } = pen(c, w, h);
  const lines = price
    ? ['Balances', 'Rouleaux', 'Étiquettes', 'Pinces', 'Feutre noir', 'Ruban adhésif', 'Gants', 'Taille M', 'Taille L']
    : ['Découpe', 'Carottes', 'Concombres', 'Radis', 'Chou rouge', 'Salade', 'Tomates', 'Oignons', 'Herbes'];
  for (const [i, t] of lines.entries()) {
    const y = 58 + i * 69;
    txt(t, 21, y, i ? 25 : 32, i ? '' : 'bold');
    rect(20, y + 30, w - 40, i ? 1.5 : 3, grey);
    if (i) txt('□', w - 48, y, 24, '', grey, 26);
  }
}
