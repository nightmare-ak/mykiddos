"use client";

import Link from "next/link";
import { useWallet } from "@/hooks/contract";

export default function Navbar() {
  const { wallet, loading, connect } = useWallet();

  const truncateAddress = (addr: string) =>
    `${addr.slice(0, 4)}...${addr.slice(-4)}`;

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-zinc-200 bg-white/80 backdrop-blur-xl dark:border-zinc-800 dark:bg-black/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-zinc-900 dark:text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            PD
          </span>
          <span>Prisoner&apos;s Dilemma</span>
        </Link>

        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            Games
          </Link>

          {wallet.isConnected && wallet.isAllowed && wallet.address ? (
            <div className="flex items-center gap-3">
              <Link
                href="/create"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-indigo-700"
              >
                New Game
              </Link>
              <span className="rounded-lg bg-zinc-100 px-3 py-2 text-sm font-mono text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                {truncateAddress(wallet.address)}
              </span>
            </div>
          ) : (
            <button
              onClick={connect}
              disabled={loading}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? "Connecting..." : "Connect Wallet"}
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
