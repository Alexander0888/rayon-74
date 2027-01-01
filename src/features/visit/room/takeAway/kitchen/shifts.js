// Fictional staff. Neither a printed position nor a relief shift identifies a person.
function person(key, first, last, department = 'Fruits / Légumes') {
  return { key, name: first + ' ' + last, label: last + ', ' + first, department };
}

export const employees = {
  artiom: person('fruit-2', 'Artiom', 'Volkov'),
  beatriz: person('fruit-3', 'Beatriz', 'Moreira'),
  leonor: person('fruit-5', 'Leonor', 'Teixeira'),
  tiago: person('fruit-1', 'Tiago', 'Ferreira'),
  miguel: person('fruit-4', 'Miguel', 'Almeida'),
  arben: person('counter-1', 'Arben', 'Krasniqi', 'Take Away'),
  ines: person('counter-2', 'Inês', 'Carvalho', 'Take Away'),
};
const support = { key: 'support', label: 'Renfort' };

export const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

function minutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function duration(value) {
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
}

// Consecutive local clock readings delimit work, pause, work, etc.
// Each boundary is written once. Only the work segments count towards a shift.
function shift(task, times) {
  const boundaries = times.split(' ');
  let worked = 0;
  const entries = boundaries.slice(1).map((end, i) => {
    const start = boundaries[i];
    if (i % 2 === 0) worked += minutes(end) - minutes(start);
    return [start, end, i % 2 ? 'Pause' : task];
  });
  return { status: 'work', entries, worked, printed: duration(worked) };
}

const blank = { status: '', entries: [], worked: 0, printed: '0:00' };
const off = { ...blank, status: 'Jour congé' };
const vacation = { ...blank, status: 'Vacances', printed: '2:31' };

function row(employee, week, printedWeek) {
  const worked = week.reduce((sum, day) => sum + day.worked, 0);
  return { employee, days: week, printedWeek: printedWeek ?? duration(worked) };
}

const vente = (times) => shift('Vente', times);
const grill = (times) => shift('Grill F', times);
const morning = vente('06:00 09:30 10:00 13:00');
const early = vente('06:00 09:00 09:30 11:00');
const split = vente('06:00 09:00 09:30 11:00 13:00 15:00');
const long = vente('06:00 09:30 10:00 13:00 15:00 17:00 17:30 18:45');
const counter = grill('06:00 10:00 10:40 15:30');

export const rosters = [
  {
    id: 'fruits',
    caption: 'Vente FRUITS / LÉGUMES',
    printRange: ['28/12/2026', '17/01/2027'],
    dates: ['04/01/2027', '05/01/2027', '06/01/2027', '07/01/2027', '08/01/2027', '09/01/2027', '10/01/2027'],
    page: '2/3',
    d: 1.947,
    y: 1.351,
    angle: -0.017,
    z: 0.0066,
    magnet: [-0.011, 0.119],
    rows: [
      row(employees.tiago, [morning, vente('06:00 09:00'), split, split, off, early, blank]),
      row(employees.artiom, [long, split, long, morning, morning, off, blank]),
      row(employees.beatriz, [
        split, long, off, long, vente('06:00 09:30 10:00 14:00 15:00 17:00'), morning, blank,
      ]),
      // The printed weekly credit is one minute above 5 × 2:31. No time was worked.
      row(employees.miguel, [vacation, vacation, vacation, vacation, vacation, off, blank], '12:36'),
      row(support, [blank, blank, blank, blank, blank, vente('06:00 09:00 09:30 11:00 13:00 17:15'), blank]),
      row(employees.leonor, [off, off, morning, early, vente('13:00 17:00 17:30 20:15'), early, blank]),
    ],
  },
  {
    id: 'takeout',
    caption: 'Vente Takeout, Consumtation',
    printRange: ['07/12/2026', '03/01/2027'],
    dates: ['28/12/2026', '29/12/2026', '30/12/2026', '31/12/2026', '01/01/2027', '02/01/2027', '03/01/2027'],
    page: '4/4',
    d: 2.297,
    y: 1.347,
    angle: 0.013,
    z: 0.002,
    magnet: [-0.029, 0.013],
    rows: [
      row(employees.arben, [
        grill('05:30 10:00 10:40 15:30'), counter, counter, grill('05:00 09:00 09:40 15:30'), blank, off, blank,
      ]),
      row(employees.ines, [
        grill('05:30 09:00 09:40 14:30'),
        off,
        grill('06:00 09:00 09:40 14:30'),
        grill('05:00 09:40 10:20 15:00'),
        blank,
        grill('06:00 11:00'),
        blank,
      ]),
    ],
  },
];
