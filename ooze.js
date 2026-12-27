'use strict';
// The syrup starts on the compressed surface. Once the neck breaks,
// the falling bead keeps its world position even if the toy springs up.
window.Syrup = (() => {
  const sat = x => Math.max(0, Math.min(1, x));
  const ease = x => { const t = sat(x); return t*t*(3-2*t); };
  const floor = -1.04;

  function glint(ctx, x, y, w, h, angle, tint, alpha) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, angle, 0, Math.PI*2);
    ctx.fill();
    ctx.restore();
  }

  // Coordinates here are in drop radii, positive down. Both halves taper
  // to the same tangent, so the stretched neck stays smooth as it pinches.
  function pour(ctx, palette, top, neck, bulb, split, end) {
    const [color, dark, light] = palette;
    const shape = new Path2D();
    shape.moveTo(-top, 0);
    shape.bezierCurveTo(-top, -top*.98, top, -top*.98, top, 0);
    shape.bezierCurveTo(top, split*.45, neck, split*.28, neck, split);
    const waist = split + (end-split)*.61;
    shape.bezierCurveTo(neck, waist, bulb, waist, bulb, end);
    shape.bezierCurveTo(bulb, end+bulb*1.33, -bulb, end+bulb*1.33, -bulb, end);
    shape.bezierCurveTo(-bulb, waist, -neck, waist, -neck, split);
    shape.bezierCurveTo(-neck, split*.28, -top, split*.45, -top, 0);
    shape.closePath();
    const width = Math.max(top, bulb);
    const sheen = ctx.createLinearGradient(-width, 0, width, 0);
    sheen.addColorStop(0, dark);
    sheen.addColorStop(.16, color);
    sheen.addColorStop(.32, light);
    sheen.addColorStop(.53, color);
    sheen.addColorStop(.91, dark);
    sheen.addColorStop(1, color);

    ctx.save();
    ctx.translate(.075, .12);
    ctx.globalAlpha *= .22;
    ctx.fillStyle = dark;
    ctx.fill(shape);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= .93;
    ctx.fillStyle = sheen;
    ctx.fill(shape);
    ctx.clip(shape);
    ctx.lineWidth = .095;
    ctx.strokeStyle = dark;
    ctx.stroke(shape);
    if (top > .3) {
      glint(ctx, -top*.37, -.38*top, .32*top, .104*top, -.43, 'white', .89);
      glint(ctx, .13*top, -.53*top, .08*top, .07*top, 0, 'white', .7);
    }
    if (bulb > .3) {
      glint(ctx, -.48*bulb, end-.12*bulb, .126*bulb, .33*bulb, .23, 'white', .9);
      glint(ctx, -.52*bulb, end+.36*bulb, .085*bulb, .085*bulb, 0, 'white', .94);
      glint(ctx, .23*bulb, end+.66*bulb, .38*bulb, .116*bulb, -.31, light, .78);
    }
    ctx.restore();
  }

  return class Syrup {
    constructor(palette) {
      this.palette = palette;
      this.streams = [];
    }
    get active() { return this.streams.length > 0; }

    spill(x, y, amount = 1) {
      if (y <= floor) return;
      const dose = Math.max(.6, Math.min(1.3, amount));
      const near = this.streams.find(s => !s.drop && Math.hypot(x-s.x, y-s.y) < .205);
      if (near) {
        near.target = Math.min(1.5, near.target + .15*dose);
        near.pulse = 1;
      } else if (this.streams.length < 5) {
        this.streams.push({
          x, y, amount:dose, target:dose, pulse:0, age:0,
          tilt:(Math.random()-.5)*.22, duration:1.06+Math.random()*.35
        });
      }
    }

    draw(ctx, dt, pose = 0) {
      if (!this.active) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-3, floor, 6, 4);
      ctx.clip();
      for (let i = this.streams.length - 1; i >= 0; i--) {
        const s = this.streams[i];
        s.age += dt;
        s.amount += (s.target-s.amount)*(1-Math.exp(-dt*11));
        s.pulse *= Math.exp(-dt*7);
        const t = Math.min(1, s.age/s.duration);
        const fall = Math.max(0, s.age-s.duration);
        const x = s.x*(1+.22*pose), y = s.y-.24*(s.y+.74)*pose;
        const room = Math.max(0, y-floor);
        const r = Math.min(.48*room, (.057+.034*s.amount)*(1+.12*s.pulse));
        const run = Math.min(.52*room, .238+.233*s.amount);
        const length = run*(.035+.51*t+.455*t*t*t);
        const slope = s.tilt + .032*Math.sin(4.8*t);
        const pinch = ease((t-.66)/.34);
        const bulb = .52+.33*ease(t*1.9);
        if (r > .001 && fall < .54) {
          const scale = r * ease(s.age/.115) * (1-ease(fall/.54));
          if (scale > .0001) {
            ctx.save();
            ctx.transform(scale, 0, slope*scale, -scale, x, y);
            const h = length/r;
            const split = .57*h;
            if (!fall) {
              const neck = (.61-.25*t)*(1-pinch)+.036;
              pour(ctx, this.palette, 1.12, neck, bulb, split, h);
            } else {
              // A small tongue of syrup retracts towards the hole.
              const tail = split*(1-.8*ease(fall/.25));
              pour(ctx, this.palette, 1.12, .06, .036, .86*tail, tail);
            }
            ctx.restore();
          }
        }
        if (!fall) continue;
        if (!s.drop) {
          s.drop = {x:x+slope*length, y:y-length, r, slope, tail:.43*length};
        }
        const d = s.drop;
        const dy = .69*fall+3.66*fall*fall;
        const height = d.y-dy-floor;
        if (height > 0 && d.r > .001) {
          const a = d.r*ease(height/.145);
          const tail = .6 + d.tail/d.r*(1-ease(fall/.19));
          ctx.save();
          ctx.transform(a, 0, d.slope*a, -a, d.x+d.slope*dy*.25, d.y-dy);
          ctx.translate(0, -tail);
          const round = ease(fall/.17);
          pour(ctx, this.palette, .036+.52*round, .036+.714*round, bulb, tail*.47*round, tail);
          ctx.restore();
        } else if (fall >= .54) this.streams.splice(i, 1);
      }
      ctx.restore();
    }
  };
})();
