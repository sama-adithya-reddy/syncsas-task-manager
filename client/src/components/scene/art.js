// Dimensions use the same design coordinates in the canvas illustration and the 3D scene.
const indigo = '#5144eb';
const ink = '#191937';
const porcelain = ['#ffffff', '#f0f1ff'];

// Older canvas implementations can draw the same path with circular corners.
export function roundRect(c, x, y, w, h, radius) {
  if (c.roundRect) return c.roundRect(x, y, w, h, radius);
  const r = Math.min(radius, w / 2, h / 2);
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function rounded(ctx, w, h, r, colors) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  ctx.fillStyle = g;
  ctx.beginPath();
  roundRect(ctx, 0, 0, w, h, r);
  ctx.fill();
}

function label(c, text, x, y, size, color = ink, weight = 600) {
  c.font = weight + ' ' + size + 'px "Segoe UI",system-ui,sans-serif';
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function arc(c, x, y, r, color, width, portion = 1) {
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, Math.PI * (2 * portion - 0.5));
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.stroke();
}

function row(title, tag, color, done) {
  return (c, w, h, r) => {
    rounded(c, w, h, r, ['#ffffff', '#fcfcff']);
    arc(c, 32, 30, 12, done ? '#159f82' : '#afb3ca', 2.5);
    if (done) {
      c.fillStyle = '#159f82';
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(26, 30);
      c.lineTo(31, 35);
      c.lineTo(39, 25);
      c.stroke();
    }
    label(c, title, 56, 36, 18, done ? '#69738d' : ink);
    if (done) c.fillRect(55, 30, c.measureText(title).width + 3, 1.5);
    if (!tag) return;
    c.fillStyle = color + '17';
    c.beginPath();
    roundRect(c, w - 88, 16, 73, 28, 14);
    c.fill();
    c.textAlign = 'center';
    label(c, tag, w - 51, 35, 14, color);
  };
}

export function surfaces(done) {
  return [
    {
      id: 'spine',
      x: 7,
      y: 2,
      z: -34,
      angle: -0.19,
      w: 394,
      h: 348,
      r: 32,
      depth: 14,
      edge: 0x6a59ec,
      paint: (c, w, h, r) => rounded(c, w, h, r, ['#897eff', '#3d29d2']),
    },
    {
      id: 'paper',
      x: 0,
      y: 0,
      z: 0,
      angle: -0.09,
      w: 398,
      h: 336,
      r: 29,
      depth: 12,
      edge: 0xd2d2f8,
      paint(c, w, h, r) {
        rounded(c, w, h, r, porcelain);
        label(c, 'Today', 120, 56, 34, ink, 700);
        label(c, '•••', 327, 50, 22, '#797e9d');
        c.fillStyle = '#dedfff';
        c.beginPath();
        roundRect(c, 28, 80, 342, 7, 4);
        c.fill();
        c.fillStyle = indigo;
        c.beginPath();
        roundRect(c, 28, 80, done ? 228 : 114, 7, 4);
        c.fill();
      },
    },
    {
      id: 'one',
      x: -6,
      y: -32,
      z: 14,
      angle: -0.09,
      w: 356,
      h: 60,
      r: 14,
      depth: 5,
      edge: 0xe3e4ff,
      paint: row('Review wireframes', 'Design', '#6750dc', true),
    },
    {
      id: 'two',
      x: -18,
      y: 42,
      z: 39,
      angle: -0.065,
      w: 368,
      h: 60,
      r: 14,
      depth: 7,
      edge: 0xe3e4ff,
      paint: row('Build prototype', 'Focus', '#2f62d7', done),
    },
    {
      id: 'three',
      x: -1,
      y: 111,
      z: 14,
      angle: -0.09,
      w: 356,
      h: 60,
      r: 14,
      depth: 5,
      edge: 0xe3e4ff,
      paint: row('Team sync', null, null, false),
    },
    {
      id: 'calendar',
      x: -158,
      y: -157,
      z: 60,
      angle: -0.19,
      w: 114,
      h: 121,
      r: 23,
      depth: 10,
      edge: 0xe6e6ff,
      paint(c, w, h, r) {
        rounded(c, w, h, r, porcelain);
        c.clip();
        c.fillStyle = indigo;
        c.fillRect(0, 0, w, 39);
        c.textAlign = 'center';
        label(c, 'MON', 57, 28, 20, 'white', 700);
        label(c, '12', 57, 101, 57, ink, 700);
      },
    },
    {
      id: 'ring',
      x: 184,
      y: 144,
      z: 72,
      angle: 0.13,
      w: 119,
      h: 119,
      r: 59.5,
      depth: 12,
      edge: 0x3728ab,
      paint(c, w, h, r) {
        rounded(c, w, h, r, ['#7763ff', '#3520cf']);
        arc(c, 59.5, 59.5, 45, '#958afc', 8);
        arc(c, 59.5, 59.5, 45, '#a0ffe3', 8, done ? 2 / 3 : 1 / 3);
        c.textAlign = 'center';
        label(c, done ? '67%' : '33%', 59, 68, 26, 'white', 700);
      },
    },
    ...[
      [192, -160, 62],
      [231, -190, 26],
      [228, -131, 19],
    ].map(([x, y, w], i) => ({
      id: 'spark' + i,
      x,
      y,
      z: 53,
      angle: 0.1,
      w,
      h: w,
      r: 0,
      depth: 6,
      edge: 0x5243de,
      paint(c) {
        const m = w / 2;
        c.beginPath();
        c.moveTo(m, 0);
        for (const [u, v] of [
          [w, m],
          [m, w],
          [0, m],
          [m, 0],
        ])
          c.quadraticCurveTo(m, m, u, v);
        const g = c.createLinearGradient(0, 0, 0, w);
        g.addColorStop(0, '#b7aaff');
        g.addColorStop(1, indigo);
        c.fillStyle = g;
        c.fill();
      },
    })),
  ];
}

export function face(item, scale = 3) {
  const canvas = document.createElement('canvas');
  canvas.width = item.w * scale;
  canvas.height = item.h * scale;
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  item.paint(c, item.w, item.h, item.r);
  return canvas;
}

export function still(canvas) {
  if (!window.CanvasRenderingContext2D) return;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.clearRect(0, 0, canvas.width, canvas.height);
  for (const a of surfaces(true)) {
    c.save();
    c.scale(2, 2);
    c.translate(310 + a.x, 270 + a.y);
    c.rotate(a.angle);
    c.shadowColor = 'rgba(54,42,140,.23)';
    c.shadowBlur = a.depth * 3;
    c.shadowOffsetY = a.depth * 2;
    c.drawImage(face(a, 2), -a.w / 2, -a.h / 2, a.w, a.h);
    c.restore();
  }
}
