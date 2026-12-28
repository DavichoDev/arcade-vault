import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GamePlayer } from "@/components/game-player";
import { PlayerFallback } from "@/components/route-fallbacks";
import { GAMES, getGame } from "@/lib/games";

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/games/[id]/play">): Promise<Metadata> {
  const { id } = await params;
  const game = getGame(id);
  if (!game) return { title: "Game not found" };
  return { title: `Playing ${game.title}`, description: game.short };
}

export default function PlayPage({ params }: PageProps<"/games/[id]/play">) {
  return (
    <main className="av-main">
      <Suspense fallback={<PlayerFallback />}>
        <Player params={params} />
      </Suspense>
    </main>
  );
}

async function Player({ params }: Pick<PageProps<"/games/[id]/play">, "params">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();

  return <GamePlayer id={game.id} title={game.title} />;
}
