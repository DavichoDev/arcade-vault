// Asteroids engine, ported from references/started-games/02-asteroids/game.js.
// Plain TypeScript, no React: it receives the canvas, draws its own HUD and
// reports score / lives / level / game over to its owner through callbacks.
import {
  Asteroid,
  Bullet,
  H,
  Keys,
  Particle,
  POINTS,
  POWERUP_DROP_CHANCE,
  POWERUP_DURATION,
  PowerUp,
  Ship,
  W,
  dist,
  rand,
} from "./entities";
export type AsteroidsCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};
type State = "playing" | "dead" | "gameover";
const START_LIVES = 3;
const MAX_DT = 0.05; // seconds; avoids a huge step after a tab blur
const RESPAWN_DELAY = 2; // seconds
// Keys the game owns: they must not scroll the page while it is running.
const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "Space"]);
export class AsteroidsEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly callbacks: AsteroidsCallbacks;
  private keys: Keys = {};
  private justPressed: Keys = {};
  private ship = new Ship();
  private bullets: Bullet[] = [];
  private asteroids: Asteroid[] = [];
  private particles: Particle[] = [];
  private powerUps: PowerUp[] = [];
  private score = 0;
  private lives = START_LIVES;
  private level = 1;
  private state: State = "playing";
  private deadTimer = 0;
  private powerUpSpawned = false;
  private killsSinceSpawn = 0;
  // Last values sent to the callbacks, so they only fire on change.
  private sentScore = -1;
  private sentLives = -1;
  private sentLevel = -1;
  private gameOverSent = false;
  private started = false;
  private paused = false;
  private destroyed = false;
  private rafId: number | null = null;
  private lastTime: number | null = null;
  constructor(
    private readonly canvas: HTMLCanvasElement,
    callbacks: AsteroidsCallbacks,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("AsteroidsEngine: 2D canvas context unavailable");
    this.ctx = ctx;
    this.callbacks = callbacks;
    canvas.width = W;
    canvas.height = H;
  }
  // ── Public API ─────────────────────────────────────────────────────────────
  start() {
    if (this.started || this.destroyed) return;
    this.started = true;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.initGame();
    this.emit();
    this.draw();
    this.scheduleLoop();
  }
  pause() {
    if (!this.started || this.destroyed || this.paused) return;
    this.paused = true;
    this.cancelLoop();
    // Held keys would stay "down" if released while paused.
    this.keys = {};
    this.justPressed = {};
  }
  resume() {
    if (!this.started || this.destroyed || !this.paused) return;
    this.paused = false;
    this.scheduleLoop();
  }
  /** Ends the match now (END button): same outcome as losing the last life. */
  end() {
    if (!this.started || this.destroyed || this.state === "gameover") return;
    this.state = "gameover";
    this.notifyGameOver();
    // The loop may be stopped (paused): paint the overlay once.
    this.draw();
  }
  destroy() {
    this.destroyed = true;
    this.cancelLoop();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
  }
  // ── Input ──────────────────────────────────────────────────────────────────
  private blocksKeys() {
    return !this.paused && !this.destroyed && this.state !== "gameover";
  }
  private onKeyDown = (e: KeyboardEvent) => {
    if (isEditable(e.target)) return;
    if (GAME_KEYS.has(e.code) && this.blocksKeys()) e.preventDefault();
    if (!this.keys[e.code]) this.justPressed[e.code] = true;
    this.keys[e.code] = true;
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };
  /** True once per key press (consumed on read). */
  private pressed(code: string) {
    const val = this.justPressed[code];
    this.justPressed[code] = false;
    return !!val;
  }
  // ── Game state ─────────────────────────────────────────────────────────────
  private initGame() {
    this.ship = new Ship();
    this.bullets = [];
    this.asteroids = [];
    this.particles = [];
    this.powerUps = [];
    this.powerUpSpawned = false;
    this.killsSinceSpawn = 0;
    this.score = 0;
    this.lives = START_LIVES;
    this.level = 1;
    this.state = "playing";
    this.spawnAsteroids(4);
  }
  private spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      this.asteroids.push(new Asteroid(x, y, 3));
    }
  }
  private nextLevel() {
    this.level++;
    this.bullets = [];
    this.particles = [];
    this.powerUps = [];
    this.powerUpSpawned = false;
    this.killsSinceSpawn = 0;
    this.ship.reset();
    this.spawnAsteroids(3 + this.level);
  }
  private explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) this.particles.push(new Particle(x, y));
  }
  private killShip() {
    this.explode(this.ship.x, this.ship.y, 14);
    this.ship.dead = true;
    this.lives--;
    if (this.lives <= 0) {
      this.state = "gameover";
    } else {
      this.state = "dead";
      this.deadTimer = RESPAWN_DELAY;
    }
  }
  // ── Callbacks ──────────────────────────────────────────────────────────────
  private emit() {
    this.emitValues();
    if (this.state === "gameover") this.notifyGameOver();
  }
  private notifyGameOver() {
    // Make sure React has the final numbers before it opens the modal.
    this.emitValues();
    if (this.gameOverSent) return;
    this.gameOverSent = true;
    this.callbacks.onGameOver(this.score);
  }
  private emitValues() {
    if (this.score !== this.sentScore) {
      this.sentScore = this.score;
      this.callbacks.onScore(this.score);
    }
    if (this.lives !== this.sentLives) {
      this.sentLives = this.lives;
      this.callbacks.onLives(this.lives);
    }
    if (this.level !== this.sentLevel) {
      this.sentLevel = this.level;
      this.callbacks.onLevel(this.level);
    }
  }
  // ── Update ─────────────────────────────────────────────────────────────────
  private update(dt: number) {
    if (this.state === "gameover") {
      this.updateParticles(dt);
      return;
    }
    if (this.state === "dead") {
      this.deadTimer -= dt;
      this.updateParticles(dt);
      this.asteroids.forEach((a) => a.update(dt));
      if (this.deadTimer <= 0) {
        this.state = "playing";
        this.ship.reset();
      }
      return;
    }
    if (this.pressed("Space")) this.bullets.push(...this.ship.tryShoot());
    this.ship.update(dt, this.keys);
    this.bullets.forEach((b) => b.update(dt));
    this.asteroids.forEach((a) => a.update(dt));
    this.particles.forEach((p) => p.update(dt));
    this.powerUps.forEach((p) => p.update(dt));
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.particles = this.particles.filter((p) => !p.dead);
    this.powerUps = this.powerUps.filter((p) => !p.dead);
    for (const p of this.powerUps) {
      if (!p.dead && dist(this.ship, p) < this.ship.radius + p.radius) {
        p.dead = true;
        this.ship.tripleShot = POWERUP_DURATION;
      }
    }
    // Bullet vs asteroid
    const newAsteroids: Asteroid[] = [];
    for (const b of this.bullets) {
      for (const a of this.asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          this.score += POINTS[a.size];
          this.explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!this.powerUpSpawned) {
            this.killsSinceSpawn++;
            const guaranteed = this.killsSinceSpawn >= 5;
            if (guaranteed || Math.random() < POWERUP_DROP_CHANCE) {
              this.powerUps.push(new PowerUp(a.x, a.y));
              this.powerUpSpawned = true;
            }
          }
        }
      }
    }
    this.asteroids = this.asteroids.filter((a) => !a.dead).concat(newAsteroids);
    this.bullets = this.bullets.filter((b) => !b.dead);
    // Ship vs asteroid
    if (this.ship.invincible <= 0) {
      for (const a of this.asteroids) {
        if (dist(this.ship, a) < this.ship.radius + a.radius * 0.82) {
          this.killShip();
          break;
        }
      }
    }
    // Level cleared
    if (this.asteroids.length === 0) this.nextLevel();
  }
  private updateParticles(dt: number) {
    this.particles.forEach((p) => p.update(dt));
    this.particles = this.particles.filter((p) => !p.dead);
  }
  // ── Draw ───────────────────────────────────────────────────────────────────
  private drawLifeIcon(x: number, y: number) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
  private drawHUD() {
    const { ctx } = this;
    ctx.fillStyle = "#fff";
    ctx.font = "15px monospace";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillText(`SCORE  ${this.score}`, 14, 26);
    ctx.textAlign = "center";
    ctx.fillText(`LEVEL ${this.level}`, W / 2, 26);
    for (let i = 0; i < this.lives; i++) this.drawLifeIcon(W - 16 - i * 22, 18);
    if (this.ship.tripleShot > 0) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#0ff";
      ctx.fillText(`3x  ${this.ship.tripleShot.toFixed(1)}s`, 14, 46);
    }
  }
  private drawOverlay(title: string, sub: string) {
    const { ctx } = this;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 46px monospace";
    ctx.fillText(title, W / 2, H / 2 - 18);
    ctx.font = "18px monospace";
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillText(sub, W / 2, H / 2 + 22);
  }
  private draw() {
    const { ctx } = this;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    this.particles.forEach((p) => p.draw(ctx));
    this.asteroids.forEach((a) => a.draw(ctx));
    this.powerUps.forEach((p) => p.draw(ctx));
    this.bullets.forEach((b) => b.draw(ctx));
    this.ship.draw(ctx);
    this.drawHUD();
    if (this.state === "gameover") {
      this.drawOverlay("GAME OVER", `SCORE: ${this.score}`);
    }
  }
  // ── Loop ───────────────────────────────────────────────────────────────────
  private scheduleLoop() {
    this.lastTime = null; // first frame after (re)start has dt = 0
    this.rafId = requestAnimationFrame(this.loop);
  }
  private cancelLoop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }
  private loop = (ts: number) => {
    const dt =
      this.lastTime === null
        ? 0
        : Math.min((ts - this.lastTime) / 1000, MAX_DT);
    this.lastTime = ts;
    this.update(dt);
    this.emit();
    this.draw();
    this.rafId = requestAnimationFrame(this.loop);
  };
}
function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}
