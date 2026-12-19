/**
 * Grey stand-in for text on a loading screen. Put it inside the real element, with words about as
 * long as the real ones: they're invisible, but they take the same lines and the same height.
 * With `className` it's a whole grey button or chip of that kind, at its real size.
 */
export default function Sk({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={`skeleton sk${className ? ` ${className}` : ''}`} aria-hidden="true">{children}</span>;
}
