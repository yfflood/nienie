(() => {
  'use strict';

  const SIZE = 768, SCALE = SIZE / 2.5;
  const point = (x, y) => ({ x, y });
  const pixel = (x, y) => point((x + 1.25) * SCALE, (1.6 - y) * SCALE);
  const distance2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const mix = (a, b, t, offset = 0) => point(
    a.x + (b.x - a.x) * t - (b.y - a.y) * offset,
    a.y + (b.y - a.y) * t + (b.x - a.x) * offset
  );

  // Best-candidate sampling keeps the chips irregular without a lot of slivers.
  function seeds(inside) {
    const cells = [];
    for (let i = 0; i < 82; i++) {
      let best, score = -1, valid = 0;
      for (let j = 0; j < 300 && valid < 12; j++) {
        const p = point(Math.random() * SIZE, Math.random() * SIZE);
        if (!inside(p.x / SCALE - 1.25, 1.6 - p.y / SCALE)) continue;
        valid++;
        let d = Infinity;
        for (const cell of cells) d = Math.min(d, distance2(p, cell));
        if (d > score) { best = p; score = d; }
      }
      if (best) cells.push(best);
    }
    return cells;
  }

  // Clip a clockwise rectangle against the perpendicular bisector of each pair.
  function region(cell, cells) {
    let polygon = [point(0, 0), point(SIZE, 0), point(SIZE, SIZE), point(0, SIZE)];
    for (const other of cells) {
      if (cell === other) continue;
      const mid = mix(cell, other, .5);
      const side = p => (p.x - mid.x) * (other.x - cell.x) + (p.y - mid.y) * (other.y - cell.y);
      const clipped = [];
      let a = polygon[polygon.length - 1], da = side(a);
      for (const b of polygon) {
        const db = side(b);
        if ((da < 0) !== (db < 0)) clipped.push(mix(a, b, da / (da - db)));
        if (db < 0) clipped.push(b);
        a = b;
        da = db;
      }
      polygon = clipped;
    }
    return polygon;
  }

  function line(path, points) {
    path.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) path.lineTo(points[i].x, points[i].y);
  }

  function tessellate(cells) {
    const vertices = new Map(), edges = new Map();
    function vertex(p, cell) {
      const key = Math.round(p.x * 1e5) + ',' + Math.round(p.y * 1e5);
      if (!vertices.has(key)) vertices.set(key, { ...p, id: vertices.size, cells: [] });
      const v = vertices.get(key);
      v.cells.push(cell);
      return v;
    }
    for (const cell of cells) {
      const poly = region(cell, cells).map(p => vertex(p, cell));
      const path = cell.path = new Path2D();
      cell.border = [poly[0]];
      path.moveTo(poly[0].x, poly[0].y);
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id);
        // Reuse identical kinks on both sides so exposed filling has no seams.
        let edge = edges.get(key);
        if (!edge) {
          const length = Math.sqrt(distance2(a, b));
          const kink = Math.min(.075, 4 / Math.max(1, length)) * (Math.random() < .5 ? -1 : 1);
          const points = [a, mix(a, b, .28, kink), mix(a, b, .45, -kink / 2),
            mix(a, b, .74, kink * .7), b];
          edge = { left: cell, points, length, kink };
          edges.set(key, edge);
        } else edge.right = cell;
        const pts = edge.left === cell ? edge.points : edge.points.slice().reverse();
        for (let j = 1; j < pts.length; j++) {
          cell.border.push(pts[j]);
          path.lineTo(pts[j].x, pts[j].y);
        }
      }
      path.closePath();
      const xs = cell.border.map(p => p.x), ys = cell.border.map(p => p.y);
      cell.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    }
    return [...edges.values()].filter(e => e.right);
  }

  // Keep the cracks on individual chips so they go away with the sugar.
  // Split a stroke at the jagged border, including concave corners.
  function etch(ctx, cells, a, b, key) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
    const y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    for (const cell of cells) {
      const [l, t, r, d] = cell.box;
      if (r < x0 || l > x1 || d < y0 || t > y1) continue;
      const cuts = [0, 1];
      for (let j = 1; j < cell.border.length; j++) {
        const p = cell.border[j - 1], q = cell.border[j];
        const vx = q.x - p.x, vy = q.y - p.y;
        const det = dx * vy - dy * vx;
        if (!det) continue;
        const u = ((p.x - a.x) * dy - (p.y - a.y) * dx) / det;
        if (u < 0 || u > 1) continue;
        const k = ((p.x - a.x) * vy - (p.y - a.y) * vx) / det;
        if (k > 0 && k < 1) cuts.push(k);
      }
      cuts.sort((m, n) => m - n);
      for (let i = 1; i < cuts.length; i++) {
        const mid = mix(a, b, (cuts[i - 1] + cuts[i]) / 2);
        if (!ctx.isPointInPath(cell.path, mid.x, mid.y)) continue;
        if (!cell[key]) cell[key] = [];
        cell[key].push([mix(a, b, cuts[i - 1]), mix(a, b, cuts[i])]);
      }
    }
  }

  // A light touch seeds the rays. Further pressure extends those same tips.
  function grow(ctx, cells, mark) {
    const step = (p, angle, length, key) => {
      const q = point(p.x + Math.cos(angle) * length, p.y + Math.sin(angle) * length);
      etch(ctx, cells, p, q, key);
      return q;
    };
    for (const ray of mark.rays) {
      if (mark.level > 1) {
        const angle = ray.angle + (Math.random() < .5 ? -.79 : .79);
        const joint = step(ray.tip, angle, 10 + 9 * Math.random(), 'branches');
        step(joint, angle + Math.random() - .5, 9 + 15 * Math.random(), 'branches');
      }
      if (mark.level > 1) ray.angle += (Math.random() - .5) * .65;
      const bend = Math.random() < .5 ? -.42 : .42;
      for (const angle of [ray.angle + bend * .4, ray.angle - bend, ray.angle + bend * .6]) {
        const length = mark.level === 1 ? 11 + 22 * Math.random() : 9 + 13 * Math.random();
        ray.tip = step(ray.tip, angle, length, mark.level < 3 ? 'rays' : 'branches');
      }
    }
  }

  window.CandyShell = class CandyShell {
    constructor(inside) {
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.canvas.height = SIZE;
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.live = seeds(inside);
      this.total = this.live.length;
      this.edges = tessellate(this.live);
      this.holes = new Path2D();
      this.fissures = new Path2D();
      this.marks = [];
      this.remaining = 100;
    }

    exposed(x, y) {
      if (!this.remaining) return true;
      const p = pixel(x, y);
      return this.remaining < 100 && this.ctx.isPointInPath(this.holes, p.x, p.y);
    }

    crackAt(x, y, level = 1) {
      if (this.exposed(x, y)) return false;
      const tap = pixel(x, y);
      let mark, best = 49 ** 2;
      for (const candidate of this.marks) {
        const d = distance2(candidate, tap);
        if (d < best) { best = d; mark = candidate; }
      }
      if (!mark) {
        const start = Math.random() * Math.PI * 2;
        const rays = Array.from({ length: 6 }, (_, i) => ({
          angle: start + (i + Math.random() * .45) * Math.PI / 3, tip: tap
        }));
        mark = { ...tap, level: 0, rays };
        this.marks.push(mark);
      }
      level = Math.min(3, level);
      if (level <= mark.level) return false;
      while (mark.level < level) {
        mark.level++;
        grow(this.ctx, this.live, mark);
      }
      this.paint();
      return true;
    }

    breakAt(x, y, count = 1) {
      if (!this.live.length || !(count > 0)) return [];
      const tap = pixel(x, y);
      this.live.sort((a, b) => distance2(a, tap) - distance2(b, tap));
      if (!this.exposed(x, y) && !this.ctx.isPointInPath(this.live[0].path, tap.x, tap.y)) {
        const index = this.live.findIndex(cell => this.ctx.isPointInPath(cell.path, tap.x, tap.y));
        if (index > 0) this.live.unshift(...this.live.splice(index, 1));
      }
      const chips = this.live.splice(0, this.live.length - count <= 2 ? this.live.length : count);
      for (const cell of chips) {
        cell.gone = true;
        line(this.holes, cell.border);
        this.holes.closePath();
      }
      this.remaining = Math.round(100 * this.live.length / this.total);
      this.marks = this.marks.filter(p => !this.ctx.isPointInPath(this.holes, p.x, p.y));
      this.paint();
      return chips.map(p => point(p.x / SCALE - 1.25, 1.6 - p.y / SCALE));
    }

    paint() {
      const ctx = this.ctx;
      ctx.fillStyle = this.remaining ? '#000' : '#f00';
      ctx.fillRect(0, 0, SIZE, SIZE);
      this.fissures = new Path2D();
      if (!this.remaining) return;
      const rim = new Path2D(), cracks = new Path2D(), hairlines = new Path2D();
      const rays = new Path2D();
      const trace = (layer, points) => {
        line(layer, points);
        line(this.fissures, points);
      };
      for (const cell of this.live) {
        if (cell.rays) for (const points of cell.rays) trace(rays, points);
        if (cell.branches) for (const points of cell.branches) trace(cracks, points);
      }
      for (const { left, right, points, length, kink } of this.edges) {
        if (left.gone !== right.gone) {
          line(rim, points);
        } else if (!left.gone) {
          const from = points[0].cells.some(c => c.gone);
          const to = points[4].cells.some(c => c.gone);
          if (!from && !to) continue;
          const p = from ? points : points.slice().reverse();
          trace(cracks, from && to ? p : p.slice(0, 3));
          if (!(from && to)) trace(hairlines, [p[2], p[3]]);
          if (length > 34) {
            trace(hairlines, [p[1], mix(p[1], p[4], .10, -kink * 2.7),
              mix(p[1], p[4], .32, -kink * 3.5)]);
          }
        }
      }

      // Add G shadows and B glints once per layer, even on repeated presses.
      ctx.save();
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';
      const stroke = (path, width, color, dx = 0, dy = 0) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setTransform(1, 0, 0, 1, dx, dy);
        ctx.stroke(path);
      };
      stroke(hairlines, 1.2, '#008200');
      stroke(cracks, 2.3, '#00c500');
      stroke(cracks, 1.5, '#0000df', -1.1, -1.6);
      stroke(rays, 3.9, '#00f200');
      stroke(rays, 2.4, '#0000df', -1.8, -2.1);
      // R = exposed filling. Paint over all traces inside the broken area.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#f00';
      ctx.fill(this.holes);
      ctx.globalCompositeOperation = 'lighter';
      stroke(rim, 3.5, '#00ac00');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.save();
      ctx.clip(this.holes);
      stroke(rim, 15, '#003300', 1.5, 2.7);
      stroke(rim, 8, '#005200', 1, 1.5);
      ctx.restore();
      stroke(rim, 2.6, '#0000f0', -1.6, -2.2);
      stroke(rim, 1.4, '#000066', 1.3, 1.5);
      ctx.restore();
    }
  };
})();
