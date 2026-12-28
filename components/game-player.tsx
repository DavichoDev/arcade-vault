"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatScore } from "@/lib/format";
import { AsteroidsCanvas, type AsteroidsHandle } from "./asteroids-canvas";
import { useUser } from "./user-provider";
const LIVES = 3;
const POINTS_PER_LEVEL = 2500;
// Games with a real engine; every other id keeps the simulated scoring.
const ASTEROIDS_ID = "asteroids";
export function GamePlayer({ id, title }: { id: string; title: string }) {
  const { user } = useUser();
  const isAsteroids = id === ASTEROIDS_ID;
  const asteroidsRef = useRef<AsteroidsHandle>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [engineLevel, setEngineLevel] = useState(1);
  const [runKey, setRunKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  // null = not edited yet, so the name follows the session once it loads.
  const [editedName, setEditedName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const name = editedName ?? user?.name ?? "GUEST";
  const level = isAsteroids
    ? engineLevel
    : 1 + Math.floor(score / POINTS_PER_LEVEL);
  // Simulated scoring (mockup games only); cleanup stops the timer on pause, game over and unmount.
  useEffect(() => {
    if (isAsteroids || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [isAsteroids, over, paused]);
  const endGame = () => {
    // The engine reports the end through onGameOver, which opens the modal.
    if (isAsteroids) asteroidsRef.current?.end();
    else setOver(true);
  };
  const restart = () => {
    setScore(0);
    setLives(LIVES);
    setEngineLevel(1);
    setRunKey((k) => k + 1); // remounts the canvas: a brand-new engine
    setPaused(false);
    setOver(false);
    setSaved(false);
  };
  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Player</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Score</div>
            <div className="v">{formatScore(score)}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Lives</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Level</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? "RESUME" : "PAUSE"}
          </button>
          <button type="button" className="btn magenta" onClick={endGame}>
            END
          </button>
          <Link href={`/games/${id}`} className="btn ghost">
            EXIT
          </Link>
        </div>
      </div>
      <div className="crt">
        <div className="crt-screen">
          {isAsteroids ? (
            <AsteroidsCanvas
              key={runKey}
              ref={asteroidsRef}
              paused={paused}
              onScore={setScore}
              onLives={setLives}
              onLevel={setEngineLevel}
              onGameOver={(finalScore) => {
                setScore(finalScore);
                setOver(true);
              }}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  PAUSED
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PRESS RESUME TO CONTINUE
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SIGNAL OK</span>
          <span>{title} · CRT-83 · 60 HZ</span>
          <span>LOAD · 1MB</span>
        </div>
      </div>
      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>GAME OVER</h2>
            <div className="final-label">FINAL SCORE</div>
            <div className="final">{formatScore(score)}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) =>
                    setEditedName(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="YOUR INITIALS"
                  aria-label="Your name"
                />
                {/* Mockup only: shows the toast, persists nothing. */}
                <button
                  type="button"
                  className="btn yellow"
                  onClick={() => setSaved(true)}
                >
                  SAVE SCORE
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ SCORE SAVED_</div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                PLAY AGAIN
              </button>
              <Link href="/games" className="btn magenta">
                BACK TO THE VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
