import { days } from './shifts.js';

export const page = { w: 0.354, h: 0.25, pixels: 2048, lines: 1448 };
const left = 64, name = 206, first = 449, column = 204, end = 1984;
const total = first + column * days.length;
const centre = (day) => first + column * (day + 0.5);

export function tableRows(roster) {
  const compact = roster.id === 'fruits';
  const leading = compact ? 22 : 24;
  let top = 282, position = 0;
  return roster.rows.map((member) => {
    const lines = Math.max(1, ...member.days.map((d) => d.entries.length));
    const subtotal = top + lines * leading + (compact ? 12 : 9);
    const bottom = subtotal + 28;
    const number = member.employee.name ? String(++position) : '–';
    const row = { member, number, top, leading, subtotal, bottom };
    top = bottom;
    return row;
  });
}

const time = (clock) => clock.replace(/^0/, '');

export function drawRoster(c, roster) {
  const rows = tableRows(roster);
  const bottom = rows.at(-1).bottom;
  c.fillStyle = '#141617';
  c.strokeStyle = '#1b1d20';
  c.textBaseline = 'alphabetic';
  function text(str, x, y, size, weight = 400, align = 'left', limit = end - left - 18) {
    c.font = weight + ' ' + size + 'px Arial, Helvetica, sans-serif';
    c.textAlign = align;
    c.fillText(str, x, y, limit);
  }
  function rule(x, y, X, Y, width) {
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function heading(x, a, b, size) {
    text(a, x, 250, size, 700, 'center');
    text(b, x, 273, size, 700, 'center');
  }

  // Leave the top of the real paper free for the magnet. The print range
  // covers multiple pages. Only the column dates describe the week here.
  c.lineWidth = 2;
  c.strokeRect(left, 128, end - left, 48);
  text('Planning de travail hebdomadaire III (Planning) : ' + roster.printRange.join(' - '), 73, 162, 32, 700);
  text('Groupe : ' + roster.caption, 72, 218, 27, 700);
  rule(left, 228, end, 228, 2);
  heading((left + name) / 2, 'Position dans', 'le planning', 18);
  text('Employé', (name + first) / 2, 262, 20, 700, 'center');
  days.forEach((day, i) => heading(centre(i), day + ',', roster.dates[i], 20));
  heading((total + end) / 2, 'Heures', 'par sem.', 18);
  rule(left, 282, end, 282, 2);

  for (const { member, number, top, leading, subtotal, bottom } of rows) {
    text(number, 74, top + 22, 19);
    text(member.employee.label, name + 9, top + 22, 20, 500, 'left', first - name - 18);
    member.days.forEach(({ entries, status, printed }, day) => {
      const x = centre(day);
      if (status && status !== 'work') text(status, x, top + 22, 19, 400, 'center');
      entries.forEach(([from, to, job], i) => {
        const line = time(from) + ' - ' + time(to) + ' ' + job;
        text(line, x, top + 22 + i * leading, roster.id === 'fruits' ? 18 : 19, 400, 'center', column - 8);
      });
      text(printed, x, subtotal + 21, 19, 500, 'center');
    });
    rule(left, subtotal, end, subtotal, 1.3);
    text('Total', name + 9, subtotal + 21, 19, 600);
    text(member.printedWeek, (total + end) / 2, subtotal + 21, 20, 600, 'center');
    rule(left, bottom, end, bottom, 1.95);
  }
  for (const x of [name, ...days.map((_, i) => first + i * column), total]) rule(x, 228, x, bottom, 1.45);
  c.lineWidth = 2.4;
  c.strokeRect(left, 188, end - left, bottom - 188);
  rule(left, 1352, end, 1352, 1.8);
  text('Rayon 74  ·  Planning hebdomadaire', 66, 1382, 19, 600);
  text('Page ' + roster.page, 1982, 1382, 20, 600, 'right');
}
