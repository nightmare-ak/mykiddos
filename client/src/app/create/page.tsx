"use client";

import { useWallet } from "@/hooks/contract";
import { CreateGameForm } from "@/components/Contract";

export default function CreatePage() {
  const { wallet } = useWallet();

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
        Create a New Game
      </h1>
      <p className="mb-8 text-zinc-600 dark:text-zinc-400">
        Set your token and stake, then challenge someone to a round of
        Prisoner&apos;s Dilemma.
      </p>

      {wallet.isConnected && wallet.isAllowed && wallet.address ? (
        <CreateGameForm walletAddress={wallet.address} />
      ) : (
        <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <p className="text-zinc-500 dark:text-zinc-400">
            Connect your Freighter wallet to create a game.
          </p>
        </div>
      )}
    </div>
  );
}
