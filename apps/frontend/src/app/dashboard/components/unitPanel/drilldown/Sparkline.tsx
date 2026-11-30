interface SparklineProps {
  /** Oldest first; gaps (null) are skipped, not drawn as zero. */
  values: (number | null)[];
  className?: string;
}

const WIDTH = 120;
const HEIGHT = 28;

/** A reading's recent shape: one line, no axes, scaled to its own range. */
export function Sparkline({ values, className }: SparklineProps) {
  const points = values
    .map((value, index) => (value === null ? null : { index, value }))
    .filter((point): point is { index: number; value: number } => point !== null);
  if (points.length < 2) return <svg className={className} aria-hidden="true" />;

  const min = Math.min(...points.map((p) => p.value));
  const span = Math.max(...points.map((p) => p.value)) - min || 1;
  const step = WIDTH / Math.max(values.length - 1, 1);
  const path = points
    .map(
      (p) =>
        `${(p.index * step).toFixed(1)},${(HEIGHT - 2 - ((p.value - min) / span) * (HEIGHT - 4)).toFixed(1)}`
    )
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <polyline
        points={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
