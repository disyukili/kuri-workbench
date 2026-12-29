export function AmbientBackdrop() {
  return (
    <div className="ambient-backdrop" aria-hidden="true">
      {/* Soft mint & lime ambient glows */}
      <div className="ambient-glow ambient-glow-top" />
      <div className="ambient-glow ambient-glow-bottom" />

      {/* Translucent glass bubbles inspired by sparkling mint soda */}
      <div className="glass-bubble bubble-lg" />
      <div className="glass-bubble bubble-md" />
      <div className="glass-bubble bubble-sm" />

      {/* Delicate four-point glints */}
      <span className="glint glint-1">+</span>
      <span className="glint glint-2">+</span>
      <span className="glint glint-3">+</span>
      <span className="glint glint-4">+</span>
    </div>
  );
}
