# CSGO & Cricket Fantasy Esports Contracts

[![Tests](https://github.com/Koflerr/CSGO-and-Cricket-Fantasy-Esports-Contract/actions/workflows/ci.yml/badge.svg)](https://github.com/Koflerr/CSGO-and-Cricket-Fantasy-Esports-Contract/actions/workflows/ci.yml)
![Solidity](https://img.shields.io/badge/Solidity-0.8.13-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e)

Solidity smart contracts for on-chain **fantasy esports and cricket contests**. Players pay an entry fee to pick a team,
player stats are pushed on-chain as the real match plays out, and when the match ends the contract scores and ranks
every entry and pays the prize pool to the winner. The entry fees and the ranking live in the contract, not on a server.

## ✨ Highlights

- **Factory pattern**: `CSGOFactory` and `CricketFactory` deploy one contest contract per match and keep a registry of
  every game, so one owner account can run many contests at once.
- **Match lifecycle as a state machine**: entering, scoring, ranking and payout are each gated by the match status,
  so for example no one can enter after the match has ended.
- **On-chain scoring and ranking**: each entry's score is totalled from its players' stats (CSGO: 2 × kills − deaths;
  cricket: player points), then entries are sorted with a **quicksort** written in Solidity.
- **Escrowed prize pool**: entry fees are held by the contract until the winner is paid, and the owner can refund
  every entry by cancelling the match.
- **Tested**: 26 Hardhat/Waffle tests cover deployment, access control, the lifecycle, scoring and payouts, for both games
  and both factories.

## 🔁 Match lifecycle

```mermaid
stateDiagram-v2
    [*] --> NOT_STARTED: createGame()
    NOT_STARTED --> ON_GOING: startGame()
    ON_GOING --> ON_GOING: enterGame() / updateScore()
    ON_GOING --> ENTRY_FREEZED: freezeEntries()
    ON_GOING --> ENDED: endGame() — totals each entry's score
    ENDED --> COMPLETED: getWinnersList() — ranks entries
    COMPLETED --> [*]: declareWinner() — pays prize pool
```

| Function | Who | What it does |
|---|---|---|
| `createGame` (factory) | Owner | Deploys a new contest with a name, description, entry fee and player list |
| `startGame` | Owner | Opens the contest for entries |
| `enterGame(team)` | Anyone | Pays the entry fee and submits a team of listed players (up to 5 entries per wallet) |
| `updateScore(players)` | Owner | Pushes the latest player stats during the match |
| `endGame` | Owner | Closes the contest and totals each entry's score |
| `getWinnersList` | Anyone | Sorts entries by score and stores the final ranking |
| `declareWinner` | Owner | Transfers the prize pool to the top entry |
| `cancelGame` | Owner | Refunds every entry fee |

## 🗂️ Project structure

```
contracts/
  CSGO.sol            # one CSGO fantasy contest
  Cricket.sol         # one cricket fantasy contest
  factoryCSGO.sol     # deploys and manages CSGO contests
  factoryCricket.sol  # deploys and manages cricket contests
test/                 # Hardhat + Waffle test suites (26 tests)
scripts/deploy.js     # deploys both factories
```

## 🚀 Run it locally

```bash
npm ci
npx hardhat compile
npx hardhat test
```

No `.env` file is needed to run the tests. To deploy to a testnet, copy `.env.example` to `.env` and fill in a
Sepolia or Polygon Amoy RPC URL and a **throwaway** deployer key:

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

## 🧰 Tech stack

Solidity · Hardhat · Waffle/Chai · ethers.js · web3.js
