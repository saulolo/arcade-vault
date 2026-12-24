import type { Viewport } from "next";
import { notFound } from "next/navigation";
import GamePlayer from "@/components/GamePlayer";
import { GAMES, getGame } from "@/lib/games";

// cover habilita env(safe-area-inset-*) en el reproductor inmersivo.
export const viewport: Viewport = { viewportFit: "cover" };

export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}

export default async function PlayPage({
  params,
}: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
