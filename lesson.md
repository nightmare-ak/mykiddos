# Lessons Learned

## Contract Re-entry Error

**Symptom**: `HostError: Error(Context, InvalidAction)` with message "Contract re-entry is not allowed"

**Cause**: The contract calls a token `transfer` on itself. In Soroban, a contract cannot call its own functions (re-entry). This happens when the `token` parameter passed to `create_game` (or stored in a `Game` and used in `join_game`) is the contract's own address.

**Fix**:
- Contract-side: Add an explicit `assert!(token != env.current_contract_address(), "token cannot be the contract itself")` guard in both `create_game` and `join_game` to give a clear error message instead of the confusing re-entry error.
- Frontend-side: Validate in the UI that the token address doesn't match the contract address (`CONTRACT_ADDRESS` from env), and show a warning message.

**Note**: `Address::require_auth()` on the player is not enough — the actual `transfer` call goes to the token contract, and if that token contract IS the game contract, it's a self-call.
