type StatusDotProps = {
  tone?: "blue" | "green" | "yellow" | "warning" | "muted";
};

export function StatusDot({ tone = "blue" }: StatusDotProps) {
  return <span aria-hidden="true" className={`status-dot ${tone}`} />;
}
