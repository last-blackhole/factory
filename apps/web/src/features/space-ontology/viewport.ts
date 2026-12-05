import type { Box, Point } from "./layout.ts";

// The diagram is drawn at (x, y) on screen and scaled by k.
export type View = { x: number; y: number; k: number };
export type Size = { width: number; height: number };

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 3;
const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

// The whole diagram in the middle of the screen, as large as fits (never past 100 %).
export function fitView(bounds: Box, size: Size, margin = 32): View {
  const k = clampZoom(
    Math.min(
      (size.width - margin * 2) / Math.max(bounds.w, 1),
      (size.height - margin * 2) / Math.max(bounds.h, 1),
      1,
    ),
  );
  return {
    k,
    x: size.width / 2 - (bounds.x + bounds.w / 2) * k,
    y: size.height / 2 - (bounds.y + bounds.h / 2) * k,
  };
}

// Zooms keeping the point on screen under the same spot of the diagram.
export function zoomAround(view: View, factor: number, at: Point): View {
  const k = clampZoom(view.k * factor);
  const ratio = k / view.k;
  return { k, x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio };
}

// Moves the view so a point of the diagram is in the middle of the screen.
export function centerOn(view: View, point: Point, size: Size): View {
  return { k: view.k, x: size.width / 2 - point.x * view.k, y: size.height / 2 - point.y * view.k };
}
