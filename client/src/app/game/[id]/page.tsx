"use client";

import { use } from "react";
import { useWallet } from "@/hooks/contract";
import { GameCard } from "@/components/Contract";

export default function GamePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const gameId = BigInt(id);
  const { wallet } = useWallet();

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
        Game #{id}
      </h1>
      <GameCard gameId={gameId} walletAddress={wallet.address} />
    </div>
  );
}
