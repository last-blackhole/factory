import { useEffect, useState } from "react";

// The cells of the 3 × 3 grid in the order they light up: around the edge, like a snake.
const order = [0, 1, 2, 5, 8, 7, 6, 3, 4];
const step = 0.11;

// A wait, drawn as Beautiful UI's loading state: a pixel grid, the words shimmering, and the
// seconds it has taken so far.
export function Loader({ label }: { label: string }) {
  const [startedAt] = useState(() => Date.now());
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setElapsed((Date.now() - startedAt) / 1000), 100);
    return () => clearInterval(timer);
  }, [startedAt]);

  return (
    <p role="status" className="flex items-center gap-2.5 py-2 text-sm">
      <span aria-hidden className="grid grid-cols-3 gap-px">
        {Array.from({ length: 9 }, (_, cell) => (
          <span
            key={cell}
            className="size-1 rounded-[1px] bg-foreground opacity-15 animate-pixel motion-reduce:animate-none"
            style={{ animationDelay: `${order.indexOf(cell) * step}s` }}
          />
        ))}
      </span>
      <span className="animate-shimmer bg-linear-to-r from-muted-foreground via-foreground to-muted-foreground bg-size-[200%_100%] bg-clip-text text-transparent motion-reduce:animate-none">
        {label}
      </span>
      <span aria-hidden className="font-mono text-xs text-muted-foreground tabular-nums">
        {elapsed.toFixed(1)}s
      </span>
    </p>
  );
}
