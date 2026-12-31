// Names, health and floating numbers drawn over the 3D view so the text stays crisp at any zoom.
const FONT = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function drawLabels(g, labels, project, size, ui = {}) {
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = FONT;
  for (const label of labels) {
    const p = project(label.x, label.y, 12);
    if (p.depth > 1 || p.x < -80 || p.x > size.width + 80 || p.y < -60 || p.y > size.height + 60) continue;
    const text = `${ui.markers === false ? '' : label.shape + ' '}${label.name}`;
    const scale = label.active ? 1.12 : 1;
    g.save();
    g.translate(p.x, p.y);
    g.scale(scale, scale);
    const width = Math.max(46, g.measureText(text).width + 14);
    g.globalAlpha = label.active ? 1 : 0.92;
    g.fillStyle = '#111626e8';
    roundRect(g, -width / 2, -34, width, 18, 6);
    g.fill();
    g.lineWidth = label.active ? 2.4 : 1.4;
    g.strokeStyle = label.color;
    g.stroke();
    g.fillStyle = label.color;
    g.fillText(text, 0, -25);
    g.fillStyle = '#111626e8';
    roundRect(g, -20, -14, 40, 15, 6);
    g.fill();
    g.stroke();
    g.fillStyle = label.hp <= 25 ? '#ff9a8a' : '#fff6e0';
    g.fillText(String(Math.max(0, label.hp)), 0, -6);
    if (label.boss) {
      g.fillStyle = '#ffd36a';
      g.fillText('BOSS', 0, -45);
    }
    g.restore();
  }
  for (const f of ui.floaters ?? []) {
    const p = project(f.x, f.y + 34 + f.age * 36, 14);
    const alpha = Math.max(0, 1 - Math.pow(f.age / f.life, 2));
    g.globalAlpha = alpha;
    g.font = '800 17px system-ui, sans-serif';
    g.lineWidth = 4;
    g.strokeStyle = '#151725';
    g.fillStyle = f.color;
    g.strokeText(f.text, p.x, p.y);
    g.fillText(f.text, p.x, p.y);
  }
  g.restore();
}
