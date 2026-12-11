import grYarisAirflow from '../assets/gr-yaris-airflow.svg';

/** The selected GR Yaris illustration, shared by all pages and both themes. */
export function AeroMark({
  className = '',
  width = 132,
  height = 52,
  decorative = false,
}: {
  className?: string;
  width?: number;
  height?: number;
  decorative?: boolean;
}) {
  return (
    <img
      className={`aero-mark ${className}`}
      src={grYarisAirflow}
      width={width}
      height={height}
      alt={decorative ? '' : 'Toyota GR Yaris'}
      aria-hidden={decorative || undefined}
      draggable={false}
    />
  );
}
