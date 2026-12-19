/** The sign-in door. Light behind it, a key in it once you try; the right password opens it. */
export default function LockedDoor({ state }: { state: 'shut' | 'trying' | 'wrong' | 'open' }) {
  return (
    <div className={`ldoor is-${state}`} aria-hidden="true">
      <span className="ldoor-floor" />
      <span className="ldoor-frame">
        <span className="ldoor-leaf">
          <span className="ldoor-panel" />
          <span className="ldoor-panel is-low" />
          <span className="ldoor-hole" />
          <svg className="ldoor-key" viewBox="0 0 44 20" width="44" height="20">
            <path d="M2 10 H28 M6 10 V16 M11 10 V14.5" fill="none" stroke="#d9d0c1" strokeWidth="3" strokeLinecap="round" />
            <circle cx="35" cy="10" r="6.5" fill="none" stroke="#d9d0c1" strokeWidth="3" />
          </svg>
        </span>
      </span>
    </div>
  );
}
