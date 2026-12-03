export function enemyBounds(enemies) {
  const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const enemy of enemies) {
    if (enemy.dead || enemy.charm > 0) continue;
    bounds.left = Math.min(bounds.left, enemy.x - enemy.r);
    bounds.right = Math.max(bounds.right, enemy.x + enemy.r);
    bounds.top = Math.min(bounds.top, enemy.y - enemy.r);
    bounds.bottom = Math.max(bounds.bottom, enemy.y + enemy.r);
  }
  return bounds;
}

// Resolve the first circle entered by the bolt during this simulation step.
export function firstGroundProjectileContact(bolt, x, y, enemies, bounds) {
  const { left, right, top, bottom } = bounds;
  const w = bolt.w;
  if (Math.max(x, bolt.x) + w < left || Math.min(x, bolt.x) - w > right ||
      Math.max(y, bolt.y) + w < top || Math.min(y, bolt.y) - w > bottom) return null;

  const dx = bolt.x - x, dy = bolt.y - y;
  const distance = Math.hypot(dx, dy);
  const vx = dx / (distance || 1), vy = dy / (distance || 1);
  let first = null, nearest = Infinity;
  for (const enemy of enemies) {
    if (enemy.dead || enemy.charm > 0) continue;
    const ex = enemy.x - x, ey = enemy.y - y, radius = enemy.r + w;
    const along = ex * vx + ey * vy;
    if (along + radius < 0 || along - radius > distance) continue;
    const acrossSquared = Math.max(0, ex * ex + ey * ey - along * along);
    if (acrossSquared > radius * radius) continue;
    const offset = Math.sqrt(radius * radius - acrossSquared);
    const entry = Math.max(0, along - offset);
    if (along + offset >= 0 && entry <= distance && entry < nearest) {
      first = enemy;
      nearest = entry;
    }
  }
  return first ? { enemy: first, x: x + vx * nearest, y: y + vy * nearest } : null;
}
