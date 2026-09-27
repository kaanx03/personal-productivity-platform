type IconProps = {
  /** Material Symbols Outlined glyph name, e.g. `wb_sunny`. */
  name: string;
  /** Extra classes — size (`text-[18px]`), color, and `fill-icon` for the filled variant. */
  className?: string;
};

export function Icon({ name, className = '' }: IconProps) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}
