export const BLADE_PATH =
  'M-351.7 -182.0A80.0 80.0 0 0 0 -331.8 -323.4L-713.6 -589.1A80.0 80.0 0 0 0 -835.1 -549.1L-986.1 -101.6A80.0 80.0 0 0 0 -884.5 -0.3Z';

interface Props {
  className?: string;
  color?: string;
}

/** Six-blade aperture mark, drawn inline so it can be animated. */
export function Brandmark({ className, color = 'var(--accent)' }: Props) {
  return (
    <svg className={className} viewBox="-1045 -1045 2090 2090" aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      {[0, 60, 120, 180, 240, 300].map((r) => (
        <path key={r} d={BLADE_PATH} fill={color} transform={`rotate(${r})`} />
      ))}
    </svg>
  );
}
