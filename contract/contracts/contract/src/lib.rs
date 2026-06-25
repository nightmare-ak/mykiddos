#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Bytes, BytesN, Env};

#[contracttype]
pub enum DataKey {
    Game(u64),
    Commit(u64, Address),
    Choice(u64, Address),
    NextId,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Game {
    pub player1: Address,
    pub player2: Option<Address>,
    pub token: Address,
    pub stake: i128,
    pub phase: u32, // 0=open, 1=committing, 2=revealing, 3=ready_resolve, 4=done
}

#[contract]
pub struct Contract;

#[contractimpl]
impl Contract {
    pub fn create_game(env: Env, player1: Address, token: Address, stake: i128) -> u64 {
        player1.require_auth();
        assert!(stake > 0, "stake must be positive");
        assert!(
            token != env.current_contract_address(),
            "token cannot be the contract itself"
        );
        let id = next_id(&env);
        token::Client::new(&env, &token)
            .transfer(&player1, &env.current_contract_address(), &stake);
        env.storage().instance().set(
            &DataKey::Game(id),
            &Game {
                player1: player1.clone(),
                player2: None,
                token,
                stake,
                phase: 0,
            },
        );
        env.storage().instance().set(&DataKey::NextId, &(id + 1));
        id
    }

    pub fn join_game(env: Env, game_id: u64, player2: Address) {
        player2.require_auth();
        let game = get_game(&env, game_id);
        assert!(game.phase == 0, "game not open");
        assert!(player2 != game.player1, "cannot join own game");
        assert!(
            game.token != env.current_contract_address(),
            "token cannot be the contract itself"
        );
        let mut g = game;
        g.player2 = Some(player2.clone());
        g.phase = 1;
        token::Client::new(&env, &g.token)
            .transfer(&player2, &env.current_contract_address(), &g.stake);
        env.storage().instance().set(&DataKey::Game(game_id), &g);
    }

    pub fn commit(env: Env, game_id: u64, player: Address, commitment: BytesN<32>) {
        player.require_auth();
        let game = get_game(&env, game_id);
        assert!(game.phase == 1, "not in commit phase");
        assert!(
            player == game.player1 || game.player2.as_ref() == Some(&player),
            "not a player"
        );
        let key = DataKey::Commit(game_id, player.clone());
        assert!(!env.storage().instance().has(&key), "already committed");
        env.storage().instance().set(&key, &commitment);
        let p1_key = DataKey::Commit(game_id, game.player1.clone());
        let p2_key = DataKey::Commit(
            game_id,
            game.player2.as_ref().unwrap().clone(),
        );
        if env.storage().instance().has(&p1_key)
            && env.storage().instance().has(&p2_key)
        {
            let mut g = game;
            g.phase = 2;
            env.storage().instance().set(&DataKey::Game(game_id), &g);
        }
    }

    pub fn reveal(
        env: Env,
        game_id: u64,
        player: Address,
        choice: bool,
        secret: BytesN<32>,
    ) {
        player.require_auth();
        let mut game = get_game(&env, game_id);
        assert!(game.phase == 2, "not in reveal phase");
        assert!(
            player == game.player1 || game.player2.as_ref() == Some(&player),
            "not a player"
        );
        let stored: BytesN<32> = env
            .storage()
            .instance()
            .get(&DataKey::Commit(game_id, player.clone()))
            .unwrap();
        let computed = hash_commitment(&env, choice, &secret);
        assert!(computed == stored, "commitment mismatch");
        env.storage()
            .instance()
            .set(&DataKey::Choice(game_id, player.clone()), &choice);
        let p1_key = DataKey::Choice(game_id, game.player1.clone());
        let p2_key = DataKey::Choice(
            game_id,
            game.player2.as_ref().unwrap().clone(),
        );
        if env.storage().instance().has(&p1_key)
            && env.storage().instance().has(&p2_key)
        {
            game.phase = 3;
            env.storage().instance().set(&DataKey::Game(game_id), &game);
        }
    }

    pub fn resolve(env: Env, game_id: u64) {
        let game = get_game(&env, game_id);
        assert!(game.phase == 3, "not ready to resolve");
        let p1_choice: bool = env
            .storage()
            .instance()
            .get(&DataKey::Choice(game_id, game.player1.clone()))
            .unwrap();
        let p2_choice: bool = env
            .storage()
            .instance()
            .get(&DataKey::Choice(
                game_id,
                game.player2.as_ref().unwrap().clone(),
            ))
            .unwrap();
        let tkn = token::Client::new(&env, &game.token);
        let contract = env.current_contract_address();
        let p2 = game.player2.as_ref().unwrap();
        match (p1_choice, p2_choice) {
            (true, true) => {
                tkn.transfer(&contract, &game.player1, &game.stake);
                tkn.transfer(&contract, p2, &game.stake);
            }
            (true, false) => {
                tkn.transfer(&contract, p2, &(game.stake * 2));
            }
            (false, true) => {
                tkn.transfer(&contract, &game.player1, &(game.stake * 2));
            }
            (false, false) => {
                let half = game.stake / 2;
                tkn.transfer(&contract, &game.player1, &half);
                tkn.transfer(&contract, p2, &half);
            }
        }
        let mut g = game;
        g.phase = 4;
        env.storage().instance().set(&DataKey::Game(game_id), &g);
    }

    pub fn get_game(env: Env, game_id: u64) -> Game {
        env.storage()
            .instance()
            .get(&DataKey::Game(game_id))
            .unwrap()
    }

    pub fn get_choice(env: Env, game_id: u64, player: Address) -> Option<bool> {
        env.storage()
            .instance()
            .get(&DataKey::Choice(game_id, player))
    }
}

fn next_id(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::NextId)
        .unwrap_or(1)
}

fn get_game(env: &Env, game_id: u64) -> Game {
    env.storage()
        .instance()
        .get(&DataKey::Game(game_id))
        .unwrap()
}

fn hash_commitment(env: &Env, choice: bool, secret: &BytesN<32>) -> BytesN<32> {
    let mut data = Bytes::new(env);
    data.push_back(if choice { 1u8 } else { 0u8 });
    for b in secret.to_array().iter() {
        data.push_back(*b);
    }
    env.crypto().keccak256(&data).into()
}

mod test;
