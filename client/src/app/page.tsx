"use client";

import { useState } from "react";
import { useWallet } from "@/hooks/contract";
import { CreateGameForm } from "@/components/Contract";
import { GameCard } from "@/components/Contract";

export default function Home() {
  const { wallet } = useWallet();
  const [gameIdInput, setGameIdInput] = useState("");
  const [trackedGameId, setTrackedGameId] = useState<bigint | null>(null);

  const handleTrackGame = () => {
    const id = parseInt(gameIdInput);
    if (isNaN(id) || id <= 0) return;
    setTrackedGameId(BigInt(id));
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      {/* Hero Section */}
      <div className="mb-10 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
          Prisoner&apos;s Dilemma
        </h1>
        <p className="mt-3 text-lg text-zinc-600 dark:text-zinc-400">
          A trustless game-theory experiment on Stellar Soroban.
          <br />
          Lock tokens, choose cooperate or betray, and let the smart contract
          decide the outcome.
        </p>
      </div>

      {/* How It Works */}
      <div className="mb-10 grid gap-4 sm:grid-cols-3">
        {[
          {
            step: "1",
            title: "Create or Join",
            desc: "Create a game with your stake or join an existing game as Player 2.",
          },
          {
            step: "2",
            title: "Commit in Secret",
            desc: "Choose Cooperate or Betray. Your choice is encrypted and stored on-chain.",
          },
          {
            step: "3",
            title: "Reveal & Resolve",
            desc: "Both players reveal. The contract distributes rewards based on the classic matrix.",
          },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-sm font-bold text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
              {item.step}
            </span>
            <h3 className="mt-3 font-semibold text-zinc-900 dark:text-white">
              {item.title}
            </h3>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {item.desc}
            </p>
          </div>
        ))}
      </div>

      {/* Reward Matrix */}
      <div className="mb-10 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-white">
          Payoff Matrix
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-2 pr-4 text-left font-medium text-zinc-500">
                  You &darr; Opponent &rarr;
                </th>
                <th className="py-2 px-4 text-center font-medium text-emerald-600 dark:text-emerald-400">
                  Cooperate
                </th>
                <th className="py-2 px-4 text-center font-medium text-red-600 dark:text-red-400">
                  Betray
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-zinc-100 dark:border-zinc-800">
                <td className="py-3 pr-4 font-medium text-emerald-600 dark:text-emerald-400">
                  Cooperate
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="font-semibold text-zinc-900 dark:text-white">
                    +0
                  </span>
                  <span className="text-zinc-500"> / +0</span>
                  <p className="text-xs text-zinc-400">Both get stake back</p>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    -1
                  </span>
                  <span className="text-zinc-500"> / +1</span>
                  <p className="text-xs text-zinc-400">
                    You lose all, betrayer wins 2x
                  </p>
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-red-600 dark:text-red-400">
                  Betray
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    +1
                  </span>
                  <span className="text-zinc-500"> / -1</span>
                  <p className="text-xs text-zinc-400">
                    You win 2x, cooperator loses all
                  </p>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    -0.5
                  </span>
                  <span className="text-zinc-500"> / -0.5</span>
                  <p className="text-xs text-zinc-400">Both get half back</p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          Numbers represent net gain/loss relative to stake. Classic Prisoner&apos;s
          Dilemma — betrayal is the dominant individual strategy, but cooperation
          yields the best collective outcome.
        </p>
      </div>

      {/* Track Game */}
      <div className="mb-10 rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-white">
          Track a Game
        </h2>
        <div className="flex gap-3">
          <input
            type="number"
            value={gameIdInput}
            onChange={(e) => setGameIdInput(e.target.value)}
            placeholder="Enter Game ID"
            min="1"
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
          <button
            onClick={handleTrackGame}
            disabled={!gameIdInput || isNaN(parseInt(gameIdInput))}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-indigo-700 disabled:opacity-50"
          >
            Track
          </button>
        </div>
      </div>

      {/* Tracked Game */}
      {trackedGameId !== null && (
        <div className="mb-10">
          <GameCard
            gameId={trackedGameId}
            walletAddress={wallet.address}
          />
        </div>
      )}

      {/* Create Game (wallet connected) */}
      {wallet.isConnected && wallet.isAllowed && wallet.address && (
        <div className="mb-10">
          <CreateGameForm walletAddress={wallet.address} />
        </div>
      )}

      {!wallet.isConnected && (
        <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <p className="text-zinc-500 dark:text-zinc-400">
            Connect your Freighter wallet to create or join games.
          </p>
        </div>
      )}
    </div>
  );
}
