"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  createGame,
  joinGame,
  commitAction,
  revealAction,
  resolveGame,
  useGame,
  generateSecret,
  createCommitment,
  type GameData,
} from "@/hooks/contract";
import { CONTRACT_ADDRESS } from "@/lib/utils";

// ─── Phase Labels ─────────────────────────────────────────────────

const PHASE_LABELS: Record<number, string> = {
  0: "Open — Waiting for opponent",
  1: "Committing — Submit your choice",
  2: "Revealing — Reveal your choice",
  3: "Ready to resolve",
  4: "Completed",
};

const PHASE_COLORS: Record<number, string> = {
  0: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  1: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  2: "bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300",
  3: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  4: "bg-zinc-100 text-zinc-800 dark:bg-zinc-900/30 dark:text-zinc-300",
};

// ─── Create Game Form ─────────────────────────────────────────────

export function CreateGameForm({ walletAddress }: { walletAddress: string }) {
  const [token, setToken] = useState(
    "CCVAKSTBZ4LHRW6OKOC7CNVQV245KPK3BGTS3TIX5GJ6RY4HHVLPNMW5", // TestToken deployed on testnet
  );
  const [stake, setStake] = useState("10");
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [gameId, setGameId] = useState<bigint | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tokenIsContract =
    CONTRACT_ADDRESS && token.toLowerCase() === CONTRACT_ADDRESS.toLowerCase();
  const router = useRouter();

  const handleCreate = useCallback(async () => {
    if (!walletAddress) return;
    try {
      setLoading(true);
      setError(null);
      setTxHash(null);
      const hash = await createGame(
        walletAddress,
        token,
        BigInt(Math.floor(parseFloat(stake) * 1e7)), // Convert to 7-decimal precision
      );
      setTxHash(hash);
      // We need to extract gameId from the response
      // For now, redirect to home to see active games
      setTimeout(() => router.push("/"), 2000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [walletAddress, token, stake, router]);

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-white">
        Create New Game
      </h2>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Token Address
          </label>
          <input
            type="text"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-mono text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            placeholder="Contract address of the token"
          />
          {tokenIsContract && (
            <p className="mt-2 text-xs text-red-500 dark:text-red-400">
              ⚠ The token address matches the game contract address. You must use a
              separate token contract (e.g. a Stellar Asset Contract).
              Using the game contract as the token will cause a &quot;Contract re-entry
              is not allowed&quot; error.
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Stake Amount
          </label>
          <input
            type="number"
            value={stake}
            onChange={(e) => setStake(e.target.value)}
            min="1"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
            {error}
          </div>
        )}

        {txHash && (
          <div className="rounded-lg bg-green-50 p-3 text-sm text-green-600 dark:bg-green-900/20 dark:text-green-400">
            Transaction submitted: {txHash.slice(0, 16)}...
          </div>
        )}

        <button
          onClick={handleCreate}
          disabled={loading || !walletAddress}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Game"}
        </button>
      </div>
    </div>
  );
}

// ─── Join Game Section ────────────────────────────────────────────

export function JoinGameSection({
  gameId,
  game,
  walletAddress,
  onRefresh,
}: {
  gameId: bigint;
  game: GameData;
  walletAddress: string;
  onRefresh: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      await joinGame(gameId, walletAddress);
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [gameId, walletAddress, onRefresh]);

  if (game.phase !== 0) return null;
  if (game.player1 === walletAddress) {
    return (
      <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
        Waiting for an opponent to join...
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}
      <button
        onClick={handleJoin}
        disabled={loading}
        className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading ? "Joining..." : "Join Game"}
      </button>
    </div>
  );
}

// ─── Commit Section ───────────────────────────────────────────────

export function CommitSection({
  gameId,
  game,
  walletAddress,
  onRefresh,
}: {
  gameId: bigint;
  game: GameData;
  walletAddress: string;
  onRefresh: () => void;
}) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [committed, setCommitted] = useState(false);

  const isPlayer =
    walletAddress === game.player1 ||
    walletAddress === game.player2;

  if (game.phase !== 1 || !isPlayer) return null;

  const handleCommit = useCallback(async () => {
    if (choice === null) return;
    try {
      setLoading(true);
      setError(null);

      const secret = generateSecret();
      const { commitmentHex, secretHex } = await createCommitment(choice, secret);

      // Store secret in sessionStorage for reveal phase
      const secretKey = `secret_${gameId}`;
      sessionStorage.setItem(secretKey, JSON.stringify({ secretHex, choice }));

      await commitAction(gameId, walletAddress, commitmentHex);
      setCommitted(true);
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [gameId, walletAddress, choice, onRefresh]);

  if (committed) {
    return (
      <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700 dark:bg-green-900/20 dark:text-green-400">
        ✓ You&apos;ve committed your choice. Waiting for the other player...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
        Choose your strategy:
      </p>

      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => setChoice(true)}
          className={`rounded-xl border-2 p-4 text-center transition-all ${
            choice === true
              ? "border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-900/20"
              : "border-zinc-200 hover:border-emerald-300 dark:border-zinc-700"
          }`}
        >
          <span className="text-2xl">🤝</span>
          <p className="mt-1 font-semibold text-zinc-900 dark:text-white">
            Cooperate
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Trust your opponent
          </p>
        </button>

        <button
          onClick={() => setChoice(false)}
          className={`rounded-xl border-2 p-4 text-center transition-all ${
            choice === false
              ? "border-red-500 bg-red-50 dark:border-red-400 dark:bg-red-900/20"
              : "border-zinc-200 hover:border-red-300 dark:border-zinc-700"
          }`}
        >
          <span className="text-2xl">🗡️</span>
          <p className="mt-1 font-semibold text-zinc-900 dark:text-white">
            Betray
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Look out for yourself
          </p>
        </button>
      </div>

      <button
        onClick={handleCommit}
        disabled={loading || choice === null}
        className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-indigo-700 disabled:opacity-50"
      >
        {loading ? "Encrypting & Committing..." : "Commit Choice"}
      </button>
    </div>
  );
}

// ─── Reveal Section ───────────────────────────────────────────────

export function RevealSection({
  gameId,
  game,
  walletAddress,
  onRefresh,
}: {
  gameId: bigint;
  game: GameData;
  walletAddress: string;
  onRefresh: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const isPlayer =
    walletAddress === game.player1 ||
    walletAddress === game.player2;

  if (game.phase !== 2 || !isPlayer) return null;

  const handleReveal = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const secretKey = `secret_${gameId}`;
      const stored = sessionStorage.getItem(secretKey);
      if (!stored) {
        setError(
          "Secret not found. You may have committed from a different device or cleared your browser storage.",
        );
        return;
      }

      const { secretHex, choice } = JSON.parse(stored);
      await revealAction(gameId, walletAddress, choice, secretHex);
      setRevealed(true);
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [gameId, walletAddress, onRefresh]);

  if (revealed) {
    return (
      <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700 dark:bg-green-900/20 dark:text-green-400">
        ✓ You&apos;ve revealed your choice. Waiting for the other player...
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}
      <button
        onClick={handleReveal}
        disabled={loading}
        className="w-full rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-violet-700 disabled:opacity-50"
      >
        {loading ? "Revealing..." : "Reveal My Choice"}
      </button>
    </div>
  );
}

// ─── Resolve Section ──────────────────────────────────────────────

export function ResolveSection({
  gameId,
  game,
  walletAddress,
  onRefresh,
}: {
  gameId: bigint;
  game: GameData;
  walletAddress: string;
  onRefresh: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (game.phase !== 3) return null;

  const handleResolve = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      await resolveGame(gameId, walletAddress);
      onRefresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [gameId, walletAddress, onRefresh]);

  return (
    <div>
      {error && (
        <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}
      <button
        onClick={handleResolve}
        disabled={loading}
        className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-emerald-700 disabled:opacity-50"
      >
        {loading ? "Resolving..." : "Resolve Game & Distribute Rewards"}
      </button>
    </div>
  );
}

// ─── Result Display ───────────────────────────────────────────────

function ResultDisplay({
  game,
  walletAddress,
}: {
  game: GameData;
  walletAddress: string | null;
}) {
  if (game.phase !== 4) return null;

  const isPlayer1 = walletAddress === game.player1;
  const isPlayer2 = walletAddress === game.player2;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="mb-3 text-lg font-semibold text-zinc-900 dark:text-white">
        Game Result
      </h3>
      <div className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
        <p>Player 1: {game.player1.slice(0, 8)}...</p>
        <p>Player 2: {game.player2?.slice(0, 8)}...</p>
        <p>Stake: {(Number(game.stake) / 1e7).toFixed(2)} tokens</p>
        <p className="font-medium text-zinc-900 dark:text-white">
          {isPlayer1 || isPlayer2
            ? "The game has been resolved. Check your wallet for the payout."
            : "The game has been resolved."}
        </p>
      </div>
    </div>
  );
}

// ─── Full Game Card ───────────────────────────────────────────────

export function GameCard({
  gameId,
  walletAddress,
}: {
  gameId: bigint;
  walletAddress: string | null;
}) {
  const { game, loading, error, refresh } = useGame(gameId);

  if (loading) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="animate-pulse space-y-3">
          <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-zinc-700" />
          <div className="h-4 w-48 rounded bg-zinc-200 dark:bg-zinc-700" />
        </div>
      </div>
    );
  }

  if (error || !game) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900/30 dark:bg-red-900/10">
        <p className="text-sm text-red-600 dark:text-red-400">
          {error || "Game not found"}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">
            Game #{gameId.toString()}
          </h3>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              PHASE_COLORS[game.phase] || ""
            }`}
          >
            {PHASE_LABELS[game.phase] || `Phase ${game.phase}`}
          </span>
        </div>

        {/* Game Info */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-zinc-500 dark:text-zinc-400">Player 1</p>
            <p className="font-mono text-zinc-900 dark:text-white">
              {game.player1.slice(0, 8)}...
            </p>
          </div>
          <div>
            <p className="text-zinc-500 dark:text-zinc-400">Player 2</p>
            <p className="font-mono text-zinc-900 dark:text-white">
              {game.player2 ? `${game.player2.slice(0, 8)}...` : "—"}
            </p>
          </div>
          <div>
            <p className="text-zinc-500 dark:text-zinc-400">Stake</p>
            <p className="font-semibold text-zinc-900 dark:text-white">
              {(Number(game.stake) / 1e7).toFixed(2)} tokens
            </p>
          </div>
          <div>
            <p className="text-zinc-500 dark:text-zinc-400">Token</p>
            <p className="font-mono text-xs text-zinc-900 dark:text-white">
              {game.token.slice(0, 8)}...
            </p>
          </div>
        </div>

        {/* Actions */}
        {walletAddress && (
          <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <JoinGameSection
              gameId={gameId}
              game={game}
              walletAddress={walletAddress}
              onRefresh={refresh}
            />
            <CommitSection
              gameId={gameId}
              game={game}
              walletAddress={walletAddress}
              onRefresh={refresh}
            />
            <RevealSection
              gameId={gameId}
              game={game}
              walletAddress={walletAddress}
              onRefresh={refresh}
            />
            <ResolveSection
              gameId={gameId}
              game={game}
              walletAddress={walletAddress}
              onRefresh={refresh}
            />
          </div>
        )}

        {/* Result */}
        <ResultDisplay game={game} walletAddress={walletAddress} />
      </div>
    </div>
  );
}
