import {
  nativeToScVal,
  scValToNative,
  xdr,
  Address,
  Contract,
  rpc,
} from "@stellar/stellar-sdk";

// ─── ScVal Converters ──────────────────────────────────────────────

export function toScValString(v: string): xdr.ScVal {
  return nativeToScVal(v, { type: "string" });
}

export function toScValSymbol(v: string): xdr.ScVal {
  return nativeToScVal(v, { type: "symbol" });
}

export function toScValU32(v: number): xdr.ScVal {
  return nativeToScVal(v, { type: "u32" });
}

export function toScValU64(v: bigint | number): xdr.ScVal {
  return nativeToScVal(v, { type: "u64" });
}

export function toScValI64(v: bigint | number): xdr.ScVal {
  return nativeToScVal(v, { type: "i64" });
}

export function toScValI128(v: bigint | number | string): xdr.ScVal {
  return nativeToScVal(v, { type: "i128" });
}

export function toScValAddress(v: string): xdr.ScVal {
  return new Address(v).toScVal();
}

export function toScValBool(v: boolean): xdr.ScVal {
  return xdr.ScVal.scvBool(v);
}

export function toScValBytes(v: string): xdr.ScVal {
  // v is hex string, convert to bytes
  const buf = Buffer.from(v.replace("0x", ""), "hex");
  return xdr.ScVal.scvBytes(buf);
}

export function scvToNative(sv: xdr.ScVal): any {
  return scValToNative(sv);
}

// ─── Network Config ────────────────────────────────────────────────

export const NETWORK_CONFIG = {
  testnet: {
    rpcUrl: "https://soroban-testnet.stellar.org",
    networkPassphrase: "Test SDF Network ; September 2015",
  },
  mainnet: {
    rpcUrl: "https://soroban.stellar.org",
    networkPassphrase: "Public Global Stellar Network ; September 2015",
  },
};

export type Network = "testnet" | "mainnet";

export function getNetworkConfig(network: Network = "testnet") {
  return NETWORK_CONFIG[network];
}
