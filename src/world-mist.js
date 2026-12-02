const WISPS = [
  [-.44, .12, .62, .16],
  [.18, -.06, .81, .21],
  [.56, .09, .49, .13],
  [-.09, .18, .94, .18],
];

export function drawGroundMist(ctx, { x, y, r = 42, life, max, col = '#dfd2bb' }) {
  const progress = Math.max(0, Math.min(1, 1 - life / max));
  const strength = Math.min(1, progress * 9) * (1 - progress) ** 1.4;
  const drift = progress * r * .34;
  ctx.save();
  ctx.translate(x + drift, y);
  ctx.globalCompositeOperation = 'source-over';
  for (const [dx, dy, w, h] of WISPS) {
    ctx.save();
    ctx.translate(dx * r, dy * r);
    ctx.scale(r * w * (.8 + progress * .4), r * h);
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fill.addColorStop(0, col);
    fill.addColorStop(1, '#0000');
    ctx.globalAlpha = strength * .38;
    ctx.fillStyle = fill;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.restore();
}
