import { useEffect, useRef, useState } from "react";
import { type Box, boundsOf } from "./layout.ts";
import { centerOn, fitView, isOnScreen, type View, zoomAround } from "./viewport.ts";

const middle = (box: Box) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

// Where the diagram sits on the canvas, and the moves that change it. Fits everything once the
// canvas is on the page; Ctrl/⌘ + scroll zooms at the pointer.
export function useDiagramView(boxes: ReadonlyMap<string, Box>) {
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fitted = useRef(false);

  const size = () => {
    const rect = svgRef.current?.getBoundingClientRect();
    return rect && rect.width > 0 ? { width: rect.width, height: rect.height } : null;
  };
  // Calls `move` with the canvas size and the box, when both are known.
  const withBox = (id: string, move: (box: Box, s: { width: number; height: number }) => void) => {
    const s = size();
    const box = boxes.get(id);
    if (s && box) move(box, s);
  };

  const fitAll = () => {
    const s = size();
    const bounds = boundsOf(boxes.values());
    if (s && bounds) setView(fitView(bounds, s));
  };
  const center = (id: string) =>
    withBox(id, (box, s) => setView((v) => centerOn(v, middle(box), s)));
  // Moves only when the object is not already fully on screen.
  const reveal = (id: string) =>
    withBox(id, (box, s) =>
      setView((v) => (isOnScreen(v, box, s) ? v : centerOn(v, middle(box), s))),
    );
  const zoomBy = (factor: number) => {
    const s = size() ?? { width: 0, height: 0 };
    setView((v) => zoomAround(v, factor, { x: s.width / 2, y: s.height / 2 }));
  };

  // Fit the diagram once, as soon as the canvas is on the page and has a size.
  const attach = (svg: SVGSVGElement | null) => {
    svgRef.current = svg;
    if (!svg || fitted.current) return;
    fitted.current = true;
    fitAll();
  };

  // Ctrl/⌘ + scroll (and a trackpad pinch) zooms. React listens to wheel passively, so it can't stop
  // the browser from zooming the page: listen directly.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      setView((v) => zoomAround(v, Math.exp(-e.deltaY * 0.002), at));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  return { view, setView, attach, fitAll, center, reveal, zoomBy };
}
