export type Point = { x: number; y: number };
export type NodeBox = Point & { id: string; width: number; height: number };

export function facingHandles(source: Point, target: Point) {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  return Math.abs(dx) > Math.abs(dy)
    ? { sourceHandle: dx >= 0 ? "right-source" : "left-source", targetHandle: dx >= 0 ? "left-target" : "right-target" }
    : { sourceHandle: dy >= 0 ? "bottom-source" : "top-source", targetHandle: dy >= 0 ? "top-target" : "bottom-target" };
}

const inside = (p: Point, box: NodeBox) =>
  p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height;

function clearSegment(a: Point, b: Point, boxes: NodeBox[]) {
  return !boxes.some((box) => a.x === b.x
    ? a.x > box.x && a.x < box.x + box.width && Math.max(a.y, b.y) > box.y && Math.min(a.y, b.y) < box.y + box.height
    : a.y > box.y && a.y < box.y + box.height && Math.max(a.x, b.x) > box.x && Math.min(a.x, b.x) < box.x + box.width);
}

export function portExit(point: Point, side: string, distance: number): Point {
  return { x: point.x + (side === "right" ? distance : side === "left" ? -distance : 0),
    y: point.y + (side === "bottom" ? distance : side === "top" ? -distance : 0) };
}

// Shortest orthogonal route through the gaps between expanded node rectangles.
// Endpoints are already outside their own node; paths never pass through a box.
export function routeBetween(start: Point, end: Point, boxes: NodeBox[]): Point[] {
  if (boxes.some((box) => inside(start, box) || inside(end, box))) return [];
  const xs = [...new Set([start.x, end.x, ...boxes.flatMap((b) => [b.x, b.x + b.width])])].sort((a, b) => a - b);
  const ys = [...new Set([start.y, end.y, ...boxes.flatMap((b) => [b.y, b.y + b.height])])].sort((a, b) => a - b);
  const points = ys.flatMap((y) => xs.map((x) => ({ x, y })));
  const first = points.findIndex((p) => p.x === start.x && p.y === start.y);
  const last = points.findIndex((p) => p.x === end.x && p.y === end.y);
  const cost = new Map<number, number>([[first, 0]]);
  const previous = new Map<number, number>();
  const queue = [{ index: first, score: 0 }];
  const visited = new Set<number>();
  while (queue.length) {
    queue.sort((a, b) => a.score - b.score);
    const current = queue.shift()!.index;
    if (visited.has(current)) continue;
    if (current === last) {
      const route = [points[last]];
      let index = last;
      while (index !== first) {
        index = previous.get(index)!;
        route.unshift(points[index]);
      }
      return route.filter((p, i) => i === 0 || i === route.length - 1 ||
        !((route[i - 1].x === p.x && route[i + 1].x === p.x) || (route[i - 1].y === p.y && route[i + 1].y === p.y)));
    }
    visited.add(current);
    const col = current % xs.length;
    const neighbors = [col > 0 ? current - 1 : -1, col < xs.length - 1 ? current + 1 : -1, current - xs.length, current + xs.length];
    for (const next of neighbors) {
      if (next < 0 || next >= points.length || visited.has(next)) continue;
      const a = points[current], b = points[next];
      if (!clearSegment(a, b, boxes)) continue;
      const distance = cost.get(current)! + Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      if (distance >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, distance);
      previous.set(next, current);
      queue.push({ index: next, score: distance + Math.abs(b.x - end.x) + Math.abs(b.y - end.y) });
    }
  }
  return [];
}

export function routeLabelPoint(points: Point[]): Point {
  // Use the longest straight section rather than a crowded cluster of turns.
  let best = points[0], length = -1;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const distance = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (distance > length) {
      best = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      length = distance;
    }
  }
  return best;
}
