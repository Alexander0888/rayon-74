// Fictional public roster for the two paper props. Times are local,
// ordered work intervals. Blank cells, pauses and totals share one source.
export const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const dates = ['28.12.2026', '29.12.2026', '30.12.2026', '31.12.2026', '01.01.2027', '02.01.2027', '03.01.2027'];

const morning = '06:00-11:00';
const fruit = '06:00-09:00 09:30-11:00 13:00-15:00';
const early = '05:00-08:30 09:00-11:00 13:00-17:30';
const longDay = '06:00-09:30 10:00-13:00 15:00-17:00 17:30-18:45';
const counter = '06:00-10:00 10:40-15:30';
const short = '06:00-08:30';

function minutes(clock) {
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
}
function clock(total) {
  return [Math.floor(total / 60), total % 60].map((v) => String(v).padStart(2, '0')).join(':');
}
function member(name, week) {
  const work = week.map((day) => (day ? day.split(' ').map((shift) => shift.split('-')) : []));
  const daily = work.map((periods) => periods.reduce((sum, [a, b]) => sum + minutes(b) - minutes(a), 0));
  return { name, work, total: clock(daily.reduce((a, b) => a + b, 0)) };
}

export const rosters = [
  {
    id: 'fruits',
    title: 'Vente Fruits / Légumes',
    d: 1.947,
    y: 1.351,
    angle: -0.017,
    z: 0.0066,
    magnet: [-0.011, 0.119],
    rows: [
      member('Artiom Volkov', [morning, fruit, fruit, '05:00-09:00 09:30-13:00', '', '', '']),
      member('Beatriz Moreira', [
        longDay,
        '',
        '06:00-08:30 09:00-11:00 13:00-15:00',
        early,
        '',
        '06:00-09:30 10:00-13:00',
        '',
      ]),
      member('Leonor Teixeira', [
        '',
        '',
        morning,
        '05:00-09:00 09:30-13:00 15:00-17:30',
        '',
        '06:00-09:00 09:30-13:00 15:00-17:15',
        '',
      ]),
      member('Tiago Ferreira', ['05:00-09:00 09:30-11:00 13:00-15:00', longDay, longDay, early, '', '', '']),
      member('Miguel Almeida', [short, morning, short, '05:00-09:30 10:00-13:00', '', '06:00-09:00', '']),
    ],
  },
  {
    id: 'takeout',
    title: 'Vente Takeout',
    d: 2.297,
    y: 1.347,
    angle: 0.013,
    z: 0.002,
    magnet: [-0.029, 0.013],
    rows: [
      member('Arben Krasniqi', ['05:30-10:00 10:40-15:30', counter, counter, '05:00-09:00 09:40-15:30', '', '', '']),
      member('Inês Carvalho', [
        '05:30-09:00 09:40-14:30',
        '',
        '06:00-09:00 09:40-14:30',
        '05:00-09:40 10:20-15:00',
        '',
        morning,
        '',
      ]),
    ],
  },
];

export const page = { w: 0.354, h: 0.25, pixels: 2048, lines: 1448 };
const grid = { left: 58, first: 383, column: 211, head: 138, body: 221, end: 1978 };
export function tableRows(roster) {
  let y = grid.body;
  return roster.rows.map((member) => {
    const top = y,
      lines = Math.max(...member.work.map((d) => d.length * 2 - 1));
    const font = lines > 5 ? 25 : 29;
    const leading = font + 3;
    const height = Math.max(119, leading * lines + 18);
    y += height;
    return { member, top, height, leading, font };
  });
}

export function drawRoster(c, s) {
  const { left, first, column, head, body, end } = grid;
  const totalX = first + column * 7;
  const rows = tableRows(s);
  const bottom = rows.at(-1).top + rows.at(-1).height;
  const text = (str, x, y, size, style = '', align = 'left', limit = 2000, color = '#162026') => {
    c.fillStyle = color;
    c.font = style + ' ' + size + 'px Arial, Helvetica, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(str, x, y, limit);
  };
  const rule = (x, y, X, Y, width = 2) => {
    c.strokeStyle = '#4e5558';
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  };
  text('Planning hebdomadaire', left, 54, 42, 'bold');
  text(s.title, left, 105, 31, 'bold');
  text('Semaine 53', end, 55, 34, 'bold', 'right');
  text('Du 28.12.2026 au 03.01.2027', end, 102, 28, '', 'right');
  c.fillStyle = '#e1e5e7';
  c.fillRect(left, head, end - left, body - head);
  for (const i of [4, 6]) {
    c.fillStyle = '#eff1f2';
    c.fillRect(first + i * column, body, column, bottom - body);
  }
  text('Collaborateur', left + 16, (head + body) / 2, 30, 'bold');
  text('Total', (totalX + end) / 2, (head + body) / 2, 29, 'bold', 'center');
  rule(left, head, end, head, 3);
  for (const x of [left, first, ...days.map((_, i) => first + (i + 1) * column), end]) rule(x, head, x, bottom);
  days.forEach((day, i) => {
    const cx = first + column * (i + 0.5);
    text(day, cx, head + 24, 29, 'bold', 'center');
    text(dates[i], cx, head + 59, 25, '', 'center');
  });
  for (const { member, top, height, font, leading } of rows) {
    rule(left, top, end, top, top === body ? 3 : 2);
    text(member.name, left + 13, top + 31, 35, 'bold', 'left', first - left - 27);
    text(member.total, (totalX + end) / 2, top + 31, 29, 'bold', 'center');
    member.work.forEach((periods, i) => {
      const cx = first + (i + 0.5) * column;
      periods.forEach(([a, b], j) => {
        const y = top + 11 + leading * (j * 2 + 0.5);
        text(a + '–' + b, cx, y, font, 'bold', 'center', column - 14);
        if (periods[j + 1]) {
          text(
            'P ' + b + '–' + periods[j + 1][0],
            cx,
            y + leading,
            font - 3,
            'italic',
            'center',
            column - 15,
            '#3b4b52',
          );
        }
      });
    });
  }
  rule(left, bottom, end, bottom, 3);
  text('P = pause', left, bottom + 38, 24, 'italic');
  rule(left, 1372, end, 1372, 1.5);
  text('Rayon 74   /   Organisation de la semaine', left, 1394, 22);
  text('1 / 1', end, 1394, 22, '', 'right');
}
