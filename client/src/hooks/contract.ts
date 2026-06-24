"use client";

import { useState, useEffect, useCallback } from "react";
import { Client } from "contract";
import freighter from "@stellar/freighter-api";
import {
  getNetworkConfig,
  CONTRACT_ADDRESS,
  ACTIVE_NETWORK,
} from "@/lib/utils";

// ─── Config ───────────────────────────────────────────────────────

const { rpcUrl, networkPassphrase } = getNetworkConfig(ACTIVE_NETWORK);

// Create the typed contract client once
function createClient() {
  if (!CONTRACT_ADDRESS) {
    throw new Error(
      "Contract address not set — deploy the contract and set NEXT_PUBLIC_CONTRACT_ADDRESS in .env",
    );
  }
  return new Client({
    contractId: CONTRACT_ADDRESS,
    networkPassphrase,
    rpcUrl,
  });
}

// ─── Wallet ────────────────────────────────────────────────────────

export interface WalletState {
  address: string | null;
  isConnected: boolean;
  isAllowed: boolean;
}

export function useWallet() {
  const [wallet, setWallet] = useState<WalletState>({
    address: null,
    isConnected: false,
    isAllowed: false,
  });
  const [loading, setLoading] = useState(false);

  const checkConnection = useCallback(async () => {
    try {
      const { isConnected } = await freighter.isConnected();
      if (!isConnected) {
        setWallet({ address: null, isConnected: false, isAllowed: false });
        return;
      }
      const { isAllowed } = await freighter.isAllowed();
      if (!isAllowed) {
        setWallet({ address: null, isConnected: true, isAllowed: false });
        return;
      }
      const { address } = await freighter.getAddress();
      setWallet({ address, isConnected: true, isAllowed: true });
    } catch {
      setWallet({ address: null, isConnected: false, isAllowed: false });
    }
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  const connect = useCallback(async () => {
    try {
      setLoading(true);
      const { address } = await freighter.requestAccess();
      setWallet({ address, isConnected: true, isAllowed: true });
    } catch (e) {
      console.error("Failed to connect wallet:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  return { wallet, loading, connect, checkConnection };
}

// ─── Signing Helper ────────────────────────────────────────────────

/** Sign a transaction XDR string using Freighter and return the signed XDR. */
async function signWithFreighter(txXdr: string): Promise<{ signedTxXdr: string }> {
  const { signedTxXdr } = await freighter.signTransaction(txXdr, {
    networkPassphrase,
  });
  return { signedTxXdr };
}

// ─── Contract Types ───────────────────────────────────────────────

export interface GameData {
  player1: string;
  player2: string | null;
  token: string;
  stake: bigint;
  phase: number;
}

// ─── Read (Simulate) Calls ───────────────────────────────────────

export async function getGame(
  gameId: bigint,
  _sourceKey?: string,
): Promise<GameData> {
  const client = createClient();
  const tx = await client.get_game({ game_id: gameId });
  const g = tx.result;
  return {
    player1: g.player1,
    player2: g.player2 ?? null,
    token: g.token,
    stake: BigInt(g.stake),
    phase: g.phase,
  };
}

export async function getChoice(
  gameId: bigint,
  player: string,
  _sourceKey?: string,
): Promise<boolean | null> {
  const client = createClient();
  const tx = await client.get_choice({ game_id: gameId, player });
  return tx.result ?? null;
}

// ─── Write Calls ─────────────────────────────────────────────────

export async function createGame(
  player1: string,
  token: string,
  stake: bigint,
): Promise<string> {
  const client = createClient();
  const tx = await client.create_game({ player1, token, stake });
  // Simulate first, then sign and send the transaction
  const result = await tx.signAndSend({
    signTransaction: signWithFreighter,
  });
  if (result instanceof Error) throw result;
  return (result as any).hash || "";
}

export async function joinGame(
  gameId: bigint,
  player2: string,
): Promise<string> {
  const client = createClient();
  const tx = await client.join_game({ game_id: gameId, player2 });
  const result = await tx.signAndSend({
    signTransaction: signWithFreighter,
  });
  if (result instanceof Error) throw result;
  return (result as any).hash || "";
}

export async function commitAction(
  gameId: bigint,
  player: string,
  commitmentHex: string,
): Promise<string> {
  const client = createClient();
  const commitment = Buffer.from(commitmentHex, "hex");
  const tx = await client.commit({
    game_id: gameId,
    player,
    commitment,
  });
  const result = await tx.signAndSend({
    signTransaction: signWithFreighter,
  });
  if (result instanceof Error) throw result;
  return (result as any).hash || "";
}

export async function revealAction(
  gameId: bigint,
  player: string,
  choice: boolean,
  secretHex: string,
): Promise<string> {
  const client = createClient();
  const secret = Buffer.from(secretHex, "hex");
  const tx = await client.reveal({
    game_id: gameId,
    player,
    choice,
    secret,
  });
  const result = await tx.signAndSend({
    signTransaction: signWithFreighter,
  });
  if (result instanceof Error) throw result;
  return (result as any).hash || "";
}

export async function resolveGame(
  gameId: bigint,
  _caller: string,
): Promise<string> {
  const client = createClient();
  const tx = await client.resolve({ game_id: gameId });
  const result = await tx.signAndSend({
    signTransaction: signWithFreighter,
  });
  if (result instanceof Error) throw result;
  return (result as any).hash || "";
}

// ─── Crypto Helpers (for commit-reveal) ─────────────────────────

export function generateSecret(): Uint8Array {
  const secret = new Uint8Array(32);
  crypto.getRandomValues(secret);
  return secret;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

export async function createCommitment(
  choice: boolean,
  secret: Uint8Array,
): Promise<{ commitmentHex: string; secretHex: string }> {
  const choiceByte = new Uint8Array([choice ? 1 : 0]);
  const combined = new Uint8Array(33);
  combined.set(choiceByte, 0);
  combined.set(secret, 1);

  const hashBytes = await crypto.subtle.digest("SHA-256", combined);
  const commitmentHex = Buffer.from(new Uint8Array(hashBytes)).toString("hex");
  const secretHex = bytesToHex(secret);

  return { commitmentHex, secretHex };
}

// ─── React Hook for Game ─────────────────────────────────────────

export function useGame(gameId: bigint | null) {
  const [game, setGame] = useState<GameData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (gameId === null) return;
    try {
      setLoading(true);
      setError(null);
      const data = await getGame(gameId);
      setGame(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!gameId) return;
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, [gameId, refresh]);

  return { game, loading, error, refresh };
}
