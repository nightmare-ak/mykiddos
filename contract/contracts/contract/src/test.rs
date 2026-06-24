#![cfg(test)]

use super::*;
use soroban_sdk::testutils::Address as _;
use soroban_sdk::{token, Bytes, BytesN, Env};

fn make_commitment(env: &Env, choice: bool, secret: &BytesN<32>) -> BytesN<32> {
    let mut data = Bytes::new(env);
    data.push_back(if choice { 1u8 } else { 0u8 });
    for b in secret.to_array().iter() {
        data.push_back(*b);
    }
    env.crypto().keccak256(&data).into()
}

fn mint_tokens(env: &Env, token_id: &Address, to: &Address, amount: i128) {
    let sac = token::StellarAssetClient::new(env, token_id);
    sac.mint(to, &amount);
}

fn setup_game(
    env: &Env,
    client: &ContractClient,
    token_id: &Address,
    p1: &Address,
    p2: &Address,
    stake: i128,
) -> u64 {
    mint_tokens(env, token_id, p1, stake * 10);
    mint_tokens(env, token_id, p2, stake * 10);

    let game_id = client.create_game(p1, token_id, &stake);
    assert_eq!(client.get_game(&game_id).phase, 0);

    client.join_game(&game_id, p2);
    assert_eq!(client.get_game(&game_id).phase, 1);
    assert_eq!(client.get_game(&game_id).player2, Some(p2.clone()));

    game_id
}

fn do_commit(
    env: &Env,
    client: &ContractClient,
    game_id: u64,
    player: &Address,
    choice: bool,
    secret: &BytesN<32>,
) {
    let commitment = make_commitment(env, choice, secret);
    client.commit(&game_id, player, &commitment);
}

fn do_reveal(
    _env: &Env,
    client: &ContractClient,
    game_id: u64,
    player: &Address,
    choice: bool,
    secret: &BytesN<32>,
) {
    client.reveal(&game_id, player, &choice, secret);
}

struct TestEnv {
    _env: Env,
    token_id: Address,
    contract_id: Address,
    p1: Address,
    p2: Address,
}

fn setup() -> TestEnv {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let p1 = Address::generate(&env);
    let p2 = Address::generate(&env);

    let token = env.register_stellar_asset_contract_v2(admin.clone());
    let token_id = token.address();

    let sac = token::StellarAssetClient::new(&env, &token_id);
    sac.mint(&p1, &100000);
    sac.mint(&p2, &100000);

    let contract_id = env.register(Contract, ());

    TestEnv {
        _env: env,
        token_id,
        contract_id,
        p1,
        p2,
    }
}

#[test]
fn test_both_cooperate() {
    let t = setup();
    let client = ContractClient::new(&t._env, &t.contract_id);
    let token = token::Client::new(&t._env, &t.token_id);
    let stake: i128 = 100;

    let game_id = setup_game(&t._env, &client, &t.token_id, &t.p1, &t.p2, stake);

    let secret1 = BytesN::from_array(&t._env, &[1u8; 32]);
    let secret2 = BytesN::from_array(&t._env, &[2u8; 32]);
    do_commit(&t._env, &client, game_id, &t.p1, true, &secret1);
    do_commit(&t._env, &client, game_id, &t.p2, true, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 2);

    do_reveal(&t._env, &client, game_id, &t.p1, true, &secret1);
    do_reveal(&t._env, &client, game_id, &t.p2, true, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 3);

    let p1_before = token.balance(&t.p1);
    let p2_before = token.balance(&t.p2);

    client.resolve(&game_id);
    assert_eq!(client.get_game(&game_id).phase, 4);

    assert_eq!(token.balance(&t.p1), p1_before + stake);
    assert_eq!(token.balance(&t.p2), p2_before + stake);
}

#[test]
fn test_p1_betrays_p2_cooperates() {
    let t = setup();
    let client = ContractClient::new(&t._env, &t.contract_id);
    let token = token::Client::new(&t._env, &t.token_id);
    let stake: i128 = 100;

    let game_id = setup_game(&t._env, &client, &t.token_id, &t.p1, &t.p2, stake);

    let secret1 = BytesN::from_array(&t._env, &[3u8; 32]);
    let secret2 = BytesN::from_array(&t._env, &[4u8; 32]);
    do_commit(&t._env, &client, game_id, &t.p1, false, &secret1);
    do_commit(&t._env, &client, game_id, &t.p2, true, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 2);

    let p1_before = token.balance(&t.p1);
    let p2_before = token.balance(&t.p2);

    do_reveal(&t._env, &client, game_id, &t.p1, false, &secret1);
    do_reveal(&t._env, &client, game_id, &t.p2, true, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 3);

    client.resolve(&game_id);
    assert_eq!(client.get_game(&game_id).phase, 4);

    assert_eq!(token.balance(&t.p1), p1_before + stake * 2);
    assert_eq!(token.balance(&t.p2), p2_before);
}

#[test]
fn test_both_betray() {
    let t = setup();
    let client = ContractClient::new(&t._env, &t.contract_id);
    let token = token::Client::new(&t._env, &t.token_id);
    let stake: i128 = 100;

    let game_id = setup_game(&t._env, &client, &t.token_id, &t.p1, &t.p2, stake);

    let secret1 = BytesN::from_array(&t._env, &[5u8; 32]);
    let secret2 = BytesN::from_array(&t._env, &[6u8; 32]);
    do_commit(&t._env, &client, game_id, &t.p1, false, &secret1);
    do_commit(&t._env, &client, game_id, &t.p2, false, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 2);

    let p1_before = token.balance(&t.p1);
    let p2_before = token.balance(&t.p2);

    do_reveal(&t._env, &client, game_id, &t.p1, false, &secret1);
    do_reveal(&t._env, &client, game_id, &t.p2, false, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 3);

    client.resolve(&game_id);
    assert_eq!(client.get_game(&game_id).phase, 4);

    assert_eq!(token.balance(&t.p1), p1_before + stake / 2);
    assert_eq!(token.balance(&t.p2), p2_before + stake / 2);
}

#[test]
fn test_p2_betrays_p1_cooperates() {
    let t = setup();
    let client = ContractClient::new(&t._env, &t.contract_id);
    let token = token::Client::new(&t._env, &t.token_id);
    let stake: i128 = 100;

    let game_id = setup_game(&t._env, &client, &t.token_id, &t.p1, &t.p2, stake);

    let secret1 = BytesN::from_array(&t._env, &[7u8; 32]);
    let secret2 = BytesN::from_array(&t._env, &[8u8; 32]);
    do_commit(&t._env, &client, game_id, &t.p1, true, &secret1);
    do_commit(&t._env, &client, game_id, &t.p2, false, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 2);

    let p1_before = token.balance(&t.p1);
    let p2_before = token.balance(&t.p2);

    do_reveal(&t._env, &client, game_id, &t.p1, true, &secret1);
    do_reveal(&t._env, &client, game_id, &t.p2, false, &secret2);
    assert_eq!(client.get_game(&game_id).phase, 3);

    client.resolve(&game_id);
    assert_eq!(client.get_game(&game_id).phase, 4);

    assert_eq!(token.balance(&t.p1), p1_before);
    assert_eq!(token.balance(&t.p2), p2_before + stake * 2);
}

#[test]
#[should_panic(expected = "already committed")]
fn test_commit_twice_fails() {
    let t = setup();
    let client = ContractClient::new(&t._env, &t.contract_id);
    let stake: i128 = 100;

    let game_id = setup_game(&t._env, &client, &t.token_id, &t.p1, &t.p2, stake);

    let secret = BytesN::from_array(&t._env, &[9u8; 32]);
    do_commit(&t._env, &client, game_id, &t.p1, true, &secret);
    do_commit(&t._env, &client, game_id, &t.p1, false, &secret);
}

#[test]
#[should_panic(expected = "commitment mismatch")]
fn test_reveal_wrong_secret_fails() {
    let t = setup();
    let client = ContractClient::new(&t._env, &t.contract_id);
    let stake: i128 = 100;

    let game_id = setup_game(&t._env, &client, &t.token_id, &t.p1, &t.p2, stake);

    let secret1 = BytesN::from_array(&t._env, &[10u8; 32]);
    let secret2 = BytesN::from_array(&t._env, &[11u8; 32]);
    let wrong_secret = BytesN::from_array(&t._env, &[99u8; 32]);

    do_commit(&t._env, &client, game_id, &t.p1, true, &secret1);
    do_commit(&t._env, &client, game_id, &t.p2, true, &secret2);

    do_reveal(&t._env, &client, game_id, &t.p1, true, &wrong_secret);
}

#[test]
fn test_get_choice() {
    let t = setup();
    let client = ContractClient::new(&t._env, &t.contract_id);
    let stake: i128 = 100;

    let game_id = setup_game(&t._env, &client, &t.token_id, &t.p1, &t.p2, stake);

    let secret1 = BytesN::from_array(&t._env, &[12u8; 32]);
    let secret2 = BytesN::from_array(&t._env, &[13u8; 32]);

    do_commit(&t._env, &client, game_id, &t.p1, true, &secret1);
    do_commit(&t._env, &client, game_id, &t.p2, false, &secret2);

    do_reveal(&t._env, &client, game_id, &t.p1, true, &secret1);
    do_reveal(&t._env, &client, game_id, &t.p2, false, &secret2);

    assert_eq!(client.get_choice(&game_id, &t.p1), Some(true));
    assert_eq!(client.get_choice(&game_id, &t.p2), Some(false));
}
