"use client";

import { useState, useEffect, useCallback } from "react";
import {
  rpc,
  Contract,
  TransactionBuilder,
  Account,
  Keypair,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import freighter from "@stellar/freighter-api";
import {
  toScValAddress,
  toScValU64,
  toScValI128,
  toScValBool,
  scvToNative,
  getNetworkConfig,
  type Network,
} from "@/lib/utils";

// ─── Config ───────────────────────────────────────────────────────

export let CONTRACT_ADDRESS = "";
export function setContractAddress(addr: string) {
  CONTRACT_ADDRESS = addr;
}

const NETWORK: Network = "testnet";
const { rpcUrl, networkPassphrase } = getNetworkConfig(NETWORK);

const server = new rpc.Server(rpcUrl);

// ─── Simulation Source (for read-only calls when wallet not connected) ──
let _simSource: Account | null = null;
async function getSimSource(): Promise<Account> {
  if (_simSource) return _simSource;
  // Use a deterministic keypair for simulation
  const kp = Keypair.random();
  _simSource = new Account(kp.publicKey(), "0");
  return _simSource;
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

// ─── Contract Helpers ──────────────────────────────────────────────

export interface GameData {
  player1: string;
  player2: string | null;
  token: string;
  stake: bigint;
  phase: number;
}

function parseGameFromScVal(val: xdr.ScVal): GameData {
  const obj = scValToNative(val) as Record<string, any>;
  return {
    player1: String(obj.player1 ?? ""),
    player2: obj.player2 ? String(obj.player2) : null,
    token: String(obj.token ?? ""),
    stake: BigInt(obj.stake ?? 0),
    phase: Number(obj.phase ?? 0),
  };
}

function getContract(): Contract {
  if (!CONTRACT_ADDRESS) throw new Error("Contract address not set");
  return new Contract(CONTRACT_ADDRESS);
}

async function getAccount(publicKey: string) {
  try {
    return await server.getAccount(publicKey);
  } catch {
    // For simulation, create a local account if the account doesn't exist
    return new Account(publicKey, "0");
  }
}

function extractRetval(
  simResponse: rpc.Api.SimulateTransactionResponse,
): xdr.ScVal | null {
  if (rpc.Api.isSimulationError(simResponse)) {
    throw new Error(simResponse.error);
  }
  // Success or restore response
  const result = simResponse.result;
  return result?.retval ?? null;
}

// ─── Read (Simulate) Calls ───────────────────────────────────────

export async function getGame(
  gameId: bigint,
  sourceKey?: string,
): Promise<GameData> {
  const contract = getContract();
  const pubKey = sourceKey || (await getSimSource()).accountId();
  const source = await getAccount(pubKey);

  const tx = new TransactionBuilder(source, {
    fee: "100",
    networkPassphrase,
  })
    .addOperation(contract.call("get_game", toScValU64(gameId)))
    .setTimeout(300)
    .build();

  const simResponse = await server.simulateTransaction(tx);
  const retval = extractRetval(simResponse);
  if (!retval) throw new Error("Failed to get game: no return value");
  return parseGameFromScVal(retval);
}

export async function getChoice(
  gameId: bigint,
  player: string,
  sourceKey?: string,
): Promise<boolean | null> {
  const contract = getContract();
  const pubKey = sourceKey || (await getSimSource()).accountId();
  const source = await getAccount(pubKey);

  const tx = new TransactionBuilder(source, {
    fee: "100",
    networkPassphrase,
  })
    .addOperation(
      contract.call("get_choice", toScValU64(gameId), toScValAddress(player)),
    )
    .setTimeout(300)
    .build();

  const simResponse = await server.simulateTransaction(tx);
  const retval = extractRetval(simResponse);
  if (!retval) return null;
  try {
    const v = scValToNative(retval);
    return v === true ? true : v === false ? false : null;
  } catch {
    return null;
  }
}

// ─── Write Calls ─────────────────────────────────────────────────

async function signAndSendTx(
  publicKey: string,
  txXdr: string,
): Promise<string> {
  const { signedTxXdr } = await freighter.signTransaction(txXdr, {
    networkPassphrase,
  });

  const tx = TransactionBuilder.fromXDR(signedTxXdr, networkPassphrase);
  const sendResponse = await server.sendTransaction(tx);

  if (
    sendResponse.status === "PENDING" ||
    sendResponse.status === "DUPLICATE"
  ) {
    let status = await server.getTransaction(sendResponse.hash);
    while (status.status === "NOT_FOUND") {
      await new Promise((r) => setTimeout(r, 1000));
      status = await server.getTransaction(sendResponse.hash);
    }
    if (status.status === "SUCCESS") {
      return sendResponse.hash;
    }
    throw new Error(`Transaction failed: ${status.resultXdr}`);
  }
  throw new Error(`Send failed: ${JSON.stringify(sendResponse)}`);
}

export async function createGame(
  player1: string,
  token: string,
  stake: bigint,
): Promise<string> {
  const contract = getContract();
  const source = await getAccount(player1);

  const tx = new TransactionBuilder(source, {
    fee: "10000",
    networkPassphrase,
  })
    .addOperation(
      contract.call(
        "create_game",
        toScValAddress(player1),
        toScValAddress(token),
        toScValI128(stake),
      ),
    )
    .setTimeout(300)
    .build();

  const txXdr = tx.toXDR();
  return signAndSendTx(player1, txXdr);
}

export async function joinGame(
  gameId: bigint,
  player2: string,
): Promise<string> {
  const contract = getContract();
  const source = await getAccount(player2);

  const tx = new TransactionBuilder(source, {
    fee: "10000",
    networkPassphrase,
  })
    .addOperation(
      contract.call("join_game", toScValU64(gameId), toScValAddress(player2)),
    )
    .setTimeout(300)
    .build();

  const txXdr = tx.toXDR();
  return signAndSendTx(player2, txXdr);
}

export async function commitAction(
  gameId: bigint,
  player: string,
  commitmentHex: string,
): Promise<string> {
  const contract = getContract();
  const source = await getAccount(player);

  const tx = new TransactionBuilder(source, {
    fee: "10000",
    networkPassphrase,
  })
    .addOperation(
      contract.call(
        "commit",
        toScValU64(gameId),
        toScValAddress(player),
        xdr.ScVal.scvBytes(Buffer.from(commitmentHex, "hex")),
      ),
    )
    .setTimeout(300)
    .build();

  const txXdr = tx.toXDR();
  return signAndSendTx(player, txXdr);
}

export async function revealAction(
  gameId: bigint,
  player: string,
  choice: boolean,
  secretHex: string,
): Promise<string> {
  const contract = getContract();
  const source = await getAccount(player);

  const tx = new TransactionBuilder(source, {
    fee: "10000",
    networkPassphrase,
  })
    .addOperation(
      contract.call(
        "reveal",
        toScValU64(gameId),
        toScValAddress(player),
        toScValBool(choice),
        xdr.ScVal.scvBytes(Buffer.from(secretHex, "hex")),
      ),
    )
    .setTimeout(300)
    .build();

  const txXdr = tx.toXDR();
  return signAndSendTx(player, txXdr);
}

export async function resolveGame(
  gameId: bigint,
  caller: string,
): Promise<string> {
  const contract = getContract();
  const source = await getAccount(caller);

  const tx = new TransactionBuilder(source, {
    fee: "10000",
    networkPassphrase,
  })
    .addOperation(contract.call("resolve", toScValU64(gameId)))
    .setTimeout(300)
    .build();

  const txXdr = tx.toXDR();
  return signAndSendTx(caller, txXdr);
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
