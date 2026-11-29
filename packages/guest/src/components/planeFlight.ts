type TurnPoint = { x: number; y: number; heading: number; distance: number };

function makeTurn(x: number, y: number, exitX: number, exitY: number, radius: number, rightSpace: number) {
  const start = -28.78 * Math.PI / 180; // resting angle of the send icon
  const end = -2 * Math.PI; // pointing right again
  const points: TurnPoint[] = [{ x, y, heading: start, distance: 0 }];
  const path = [`M ${x} ${y}`];

  // A circle supplies the turn from the first pixel. Open its radius gradually
  // in the direction of the caption to cover the distance between the layouts.
  const dx = exitX - x - radius * (Math.sin(start) - Math.sin(end));
  const dy = exitY - y - radius * (Math.cos(end) - Math.cos(start));
  const angle = Math.atan2(dy, dx);
  const bearing = angle > start ? angle - 2 * Math.PI : angle;
  // Near the right edge, keep the first part compact until the nose points
  // mostly upwards. On a wide screen the arc can open from the outset.
  const openFrom = rightSpace < 2 * radius ? -Math.PI / 2 + Math.PI / 8 : start;
  const spread = Math.min(Math.PI / 2, openFrom - bearing, bearing - end);

  function arc(to: number, r: number) {
    const from = points[points.length - 1]!;
    if (from.heading - to < 1e-8) return;
    const next = {
      x: from.x + r * (Math.sin(from.heading) - Math.sin(to)),
      y: from.y + r * (Math.cos(to) - Math.cos(from.heading)),
      heading: to,
      distance: from.distance + r * (from.heading - to),
    };
    path.push(`A ${r} ${r} 0 ${from.heading - to > Math.PI ? 1 : 0} 0 ${next.x} ${next.y}`);
    points.push(next);
  }

  // Symmetric weights make the sideways components cancel. Scaling their
  // forward projection lands the last arc exactly on the underline.
  const count = 32;
  const step = 2 * spread / count;
  const weights = Array.from({ length: count }, (_, i) => Math.sin(Math.PI * (i + .5) / count) ** 2);
  const projection = weights.reduce((sum, w, i) =>
    sum + w * 2 * Math.sin(step / 2) * Math.cos(spread - (i + .5) * step), 0);
  const expansion = Math.hypot(dx, dy) / projection;
  arc(bearing + spread, radius);
  for (const [i, weight] of weights.entries()) {
    arc(bearing + spread - (i + 1) * step, radius + expansion * weight);
  }
  arc(end, radius);
  return { path: path.join(' '), points, length: points[points.length - 1]!.distance };
}

export function flyPlane(plane: HTMLImageElement, origin: DOMRect, lastLine: DOMRect) {
  const x = origin.left + origin.width / 2;
  const y = origin.top + origin.height / 2;
  const halfPlane = plane.offsetWidth / 2;
  const underlineX = lastLine.left + lastLine.width * .22;
  const underlineY = lastLine.bottom + halfPlane + 6;
  const rightSpace = Math.max(0, innerWidth - halfPlane - x);
  const radius = Math.max(1, Math.min(28, rightSpace, underlineX - halfPlane, (underlineY - halfPlane) / 2));
  const turn = makeTurn(x, y, underlineX, underlineY, radius, rightSpace);

  const exitX = innerWidth + plane.offsetWidth;
  const dipX = lastLine.right + 12;
  const dipY = underlineY + Math.min(10, lastLine.width * .04);
  const lift = Math.min(48, (exitX - dipX) * .35);
  const path = [
    turn.path,
    `C ${underlineX + (dipX - underlineX) / 3} ${underlineY} ${dipX - (dipX - underlineX) / 3} ${dipY} ${dipX} ${dipY}`,
    `C ${dipX + (exitX - dipX) / 3} ${dipY} ${exitX - (exitX - dipX) / 3} ${dipY - lift} ${exitX} ${dipY - lift}`,
  ].join(' ');

  const measure = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  measure.setAttribute('d', path);
  const length = measure.getTotalLength();
  const revealDistance = `${100 * turn.length / length}%`;
  plane.style.left = '0';
  plane.style.top = '0';
  plane.style.opacity = '1';
  plane.style.offsetPath = `path("${path}")`;

  // Allocate time to both turning and travelling. This keeps the nose turning
  // on the wide part and avoids whipping around the compact part.
  const first = turn.points[0]!;
  const turnAngle = first.heading + 2 * Math.PI;
  const angularMs = 620;
  const msPerPixel = 1.15;
  const turnMs = angularMs + msPerPixel * turn.length;
  const frames = turn.points.map(point => ({
    offset: (angularMs * (first.heading - point.heading) / turnAngle + msPerPixel * point.distance) / turnMs,
    offsetDistance: `${100 * point.distance / length}%`,
  }));
  let animation = plane.animate(frames, { duration: turnMs, fill: 'forwards' });
  const revealAt = animation.finished.then(() => {}, () => {});

  function leave() {
    const exitMs = Math.min(1100, Math.max(520, (length - turn.length) * 1.6));
    const releaseSpeed = 1 / (msPerPixel + angularMs / (turnAngle * radius));
    const initialSlope = releaseSpeed * exitMs / (length - turn.length);
    animation = plane.animate(
      [{ offsetDistance: revealDistance }, { offsetDistance: '100%' }],
      { duration: exitMs, easing: `cubic-bezier(.25,${.25 * initialSlope},.7,.7)`, fill: 'forwards' },
    );
    animation.finished.then(() => plane.remove(), () => plane.remove());
  }

  return { revealAt, leave, cancel: () => animation.cancel() };
}
