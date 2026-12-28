"use client";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import {
  AsteroidsEngine,
  type AsteroidsCallbacks,
} from "@/lib/games/asteroids/engine";
import { H, W } from "@/lib/games/asteroids/entities";
export type AsteroidsHandle = {
  /** Ends the match now; the engine then reports it through onGameOver. */
  end: () => void;
};
type Props = AsteroidsCallbacks & {
  paused: boolean;
  ref?: Ref<AsteroidsHandle>;
};
export function AsteroidsCanvas({ paused, ref, ...callbacks }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine | null>(null);
  // The engine is created once; it always calls the latest callbacks.
  const callbacksRef = useRef<AsteroidsCallbacks>(callbacks);
  useEffect(() => {
    callbacksRef.current = callbacks;
  });
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new AsteroidsEngine(canvas, {
      onScore: (v) => callbacksRef.current.onScore(v),
      onLives: (v) => callbacksRef.current.onLives(v),
      onLevel: (v) => callbacksRef.current.onLevel(v),
      onGameOver: (v) => callbacksRef.current.onGameOver(v),
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (paused) engine.pause();
    else engine.resume();
  }, [paused]);
  useImperativeHandle(ref, () => ({ end: () => engineRef.current?.end() }), []);
  return (
    <canvas ref={canvasRef} className="asteroids-canvas" width={W} height={H} />
  );
}
