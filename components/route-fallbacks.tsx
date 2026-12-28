// Placeholders shown while `params` resolves. They reuse the real layout
// classes so the page does not jump when the content streams in.

export function GameDetailFallback() {
  return (
    <div className="av-detail" aria-busy="true">
      <div>
        <div className="detail-cover"></div>
        <p className="mono" style={{ marginTop: 20 }}>
          Loading game…
        </p>
      </div>
    </div>
  );
}

export function PlayerFallback() {
  return (
    <div className="av-player" aria-busy="true">
      <div className="crt">
        <div className="crt-screen">
          <div className="crt-content">
            <p className="mono">Loading game…</p>
          </div>
        </div>
      </div>
    </div>
  );
}
