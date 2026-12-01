// 0 向下，順時針每格 45°，同本機素材方向一致。
export function dirIndex(vx, vy) {
  const steps = Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) - 2;
  return (steps + 8) % 8;
}

// 左右共用相反方向畫格，正面、背面及斜角各有獨立動作。
export function spriteView(dir, face) {
  const d = dir ?? (face < 0 ? 2 : 6);
  return { view: d > 4 ? 8 - d : d, flip: d > 0 && d < 4 };
}
