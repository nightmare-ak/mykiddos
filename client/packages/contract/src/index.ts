import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}


export const networks = {
  testnet: {
    networkPassphrase: "Test SDF Network ; September 2015",
    contractId: "CD765DKYZP4GOCGSE3NQMDGBZYLABCA6RWSJL3CJ4UXK4WTV72CJQUJ5",
  }
} as const


export interface Game {
  phase: u32;
  player1: string;
  player2: Option<string>;
  stake: i128;
  token: string;
}

export type DataKey = {tag: "Game", values: readonly [u64]} | {tag: "Commit", values: readonly [u64, string]} | {tag: "Choice", values: readonly [u64, string]} | {tag: "NextId", values: void};

export interface Client {
  /**
   * Construct and simulate a commit transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  commit: ({game_id, player, commitment}: {game_id: u64, player: string, commitment: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a reveal transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  reveal: ({game_id, player, choice, secret}: {game_id: u64, player: string, choice: boolean, secret: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a resolve transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  resolve: ({game_id}: {game_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_game transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_game: ({game_id}: {game_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Game>>

  /**
   * Construct and simulate a join_game transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  join_game: ({game_id, player2}: {game_id: u64, player2: string}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a get_choice transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_choice: ({game_id, player}: {game_id: u64, player: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<boolean>>>

  /**
   * Construct and simulate a create_game transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  create_game: ({player1, token, stake}: {player1: string, token: string, stake: i128}, options?: MethodOptions) => Promise<AssembledTransaction<u64>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAAAAAAAAAAAAABEdhbWUAAAAFAAAAAAAAAAVwaGFzZQAAAAAAAAQAAAAAAAAAB3BsYXllcjEAAAAAEwAAAAAAAAAHcGxheWVyMgAAAAPoAAAAEwAAAAAAAAAFc3Rha2UAAAAAAAALAAAAAAAAAAV0b2tlbgAAAAAAABM=",
        "AAAAAgAAAAAAAAAAAAAAB0RhdGFLZXkAAAAABAAAAAEAAAAAAAAABEdhbWUAAAABAAAABgAAAAEAAAAAAAAABkNvbW1pdAAAAAAAAgAAAAYAAAATAAAAAQAAAAAAAAAGQ2hvaWNlAAAAAAACAAAABgAAABMAAAAAAAAAAAAAAAZOZXh0SWQAAA==",
        "AAAAAAAAAAAAAAAGY29tbWl0AAAAAAADAAAAAAAAAAdnYW1lX2lkAAAAAAYAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAKY29tbWl0bWVudAAAAAAD7gAAACAAAAAA",
        "AAAAAAAAAAAAAAAGcmV2ZWFsAAAAAAAEAAAAAAAAAAdnYW1lX2lkAAAAAAYAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAGY2hvaWNlAAAAAAABAAAAAAAAAAZzZWNyZXQAAAAAA+4AAAAgAAAAAA==",
        "AAAAAAAAAAAAAAAHcmVzb2x2ZQAAAAABAAAAAAAAAAdnYW1lX2lkAAAAAAYAAAAA",
        "AAAAAAAAAAAAAAAIZ2V0X2dhbWUAAAABAAAAAAAAAAdnYW1lX2lkAAAAAAYAAAABAAAH0AAAAARHYW1l",
        "AAAAAAAAAAAAAAAJam9pbl9nYW1lAAAAAAAAAgAAAAAAAAAHZ2FtZV9pZAAAAAAGAAAAAAAAAAdwbGF5ZXIyAAAAABMAAAAA",
        "AAAAAAAAAAAAAAAKZ2V0X2Nob2ljZQAAAAAAAgAAAAAAAAAHZ2FtZV9pZAAAAAAGAAAAAAAAAAZwbGF5ZXIAAAAAABMAAAABAAAD6AAAAAE=",
        "AAAAAAAAAAAAAAALY3JlYXRlX2dhbWUAAAAAAwAAAAAAAAAHcGxheWVyMQAAAAATAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAABXN0YWtlAAAAAAAACwAAAAEAAAAG" ]),
      options
    )
  }
  public readonly fromJSON = {
    commit: this.txFromJSON<null>,
        reveal: this.txFromJSON<null>,
        resolve: this.txFromJSON<null>,
        get_game: this.txFromJSON<Game>,
        join_game: this.txFromJSON<null>,
        get_choice: this.txFromJSON<Option<boolean>>,
        create_game: this.txFromJSON<u64>
  }
}