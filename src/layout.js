// Where boards go on the canvas. Pure: boxes in, positions out. box = { id, x, y, w, h }
const GAP_X = 30, GAP_Y = 20;

/** Boards grow with their tasks: push away, by the shortest way, the ones that would end up covered. Edits the boxes. */
export function settle(boxes) {
  const order = (a, b, k) => (a[k] <= b[k] ? [a, b] : [b, a]);
  for (let round = 0, moved = true; moved && round < 200; round++) {
    moved = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [left, right] = order(boxes[i], boxes[j], 'x'), [top, bottom] = order(boxes[i], boxes[j], 'y');
        const dx = left.x + left.w + GAP_X - right.x, dy = top.y + top.h + GAP_Y - bottom.y;
        if (dx < 1 || dy < 1) continue;
        moved = true;
        if (dx < dy) right.x += dx; else bottom.y += dy;
      }
    }
  }
  return boxes;
}

/** Left to right following the links between boards ([[fromId, toId], …]). Returns Map id → { x, y }. */
export function arrange(boxes, edges) {
  const byId = new Map(boxes.map((b) => [b.id, b])), before = new Map(boxes.map((b) => [b.id, new Set()]));
  for (const [a, b] of edges) if (a !== b) before.get(b).add(a);
  const level = new Map(), open = new Set();
  const levelOf = (id) => {
    if (level.has(id)) return level.get(id);
    if (open.has(id)) return -1; // two boards can wait for each other through different tasks
    open.add(id);
    const v = Math.max(-1, ...[...before.get(id)].map(levelOf)) + 1;
    open.delete(id);
    level.set(id, v);
    return v;
  };
  const columns = [];
  for (const b of boxes) (columns[levelOf(b.id)] ??= []).push(b);
  const height = (c) => c.reduce((s, b) => s + b.h + 40, -40);
  const tallest = Math.max(0, ...columns.map(height)), at = new Map();
  let x = 0;
  for (const column of columns) {
    const middle = (b) => {
      const from = [...before.get(b.id)].filter((id) => at.has(id));
      return from.length ? from.reduce((s, id) => s + at.get(id).y + byId.get(id).h / 2, 0) / from.length : b.y;
    };
    let y = (tallest - height(column)) / 2;
    for (const [, b] of column.map((b) => [middle(b), b]).sort((p, q) => p[0] - q[0])) {
      at.set(b.id, { x, y });
      y += b.h + 40;
    }
    x += Math.max(...column.map((b) => b.w)) + 90;
  }
  return at;
}

export const MIN_ZOOM = 0.3, MAX_ZOOM = 1.6;

/** View { x, y, z } that shows every box in a canvas of W × H. `foot` = room for the controls at the bottom. */
export function fitView(boxes, W, H, foot = 50) {
  if (!boxes.length) return { x: 40, y: 40, z: 1 };
  const l = Math.min(...boxes.map((b) => b.x)), t = Math.min(...boxes.map((b) => b.y));
  const w = Math.max(...boxes.map((b) => b.x + b.w)) - l, h = Math.max(...boxes.map((b) => b.y + b.h)) - t;
  const z = Math.max(0.45, Math.min(1.1, (W - 60) / w, (H - foot - 60) / h));
  return { z, x: Math.max(24, (W - w * z) / 2) - l * z, y: Math.max(24, (H - foot - h * z) / 2) - t * z };
}

/** Zoom by a factor keeping the point (cx, cy) in place. */
export function zoomView(v, factor, cx, cy) {
  const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.z * factor));
  return { z, x: cx - (cx - v.x) * z / v.z, y: cy - (cy - v.y) * z / v.z };
}
