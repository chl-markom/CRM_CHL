import type { CSSProperties } from 'react';

/** Phosphor duotone — the system's icon weight throughout. */
export default function Icon({
  name,
  style,
  title,
}: {
  name: string;
  style?: CSSProperties;
  title?: string;
}) {
  return <i className={`ph-duotone ${name}`} style={style} title={title} aria-hidden="true" />;
}
