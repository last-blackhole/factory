// The crescent mark of Last Blackhole, as on the LP.
export function BlackholeMark({ label }: { label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <path fill="currentColor" d="M17.72 1.45A12 12 0 1 0 23.62 9A7 7 0 1 1 17.72 1.45Z" />
    </svg>
  );
}
