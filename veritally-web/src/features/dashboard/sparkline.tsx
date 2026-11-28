type SparklineProps = {
  values: number[];
  tone?: "blue" | "yellow" | "green";
};

/** Trazado SVG liviano: sin dependencias ni animación continua. */
export function Sparkline({ values, tone }: SparklineProps) {
  const width = 76;
  const height = 26;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1 || 1);

  const points = values.map((value, index) => {
    const x = index * step;
    const y = height - 3 - ((value - min) / span) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const line = `M${points.join(" L")}`;
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <svg
      className={tone ? `sparkline ${tone}` : "sparkline"}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
      focusable="false"
    >
      <path className="sparkline-area" d={area} />
      <path className="sparkline-line" d={line} />
      <circle className="sparkline-end" cx={width} cy={points.at(-1)?.split(",")[1]} r="2.4" />
    </svg>
  );
}
