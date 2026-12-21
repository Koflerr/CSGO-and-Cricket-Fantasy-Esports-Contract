# 🏆 Fantasy Arena: On-Chain CSGO & Cricket Fantasy Contests

[![Tests](https://github.com/Koflerr/CSGO-and-Cricket-Fantasy-Esports-Contract/actions/workflows/ci.yml/badge.svg)](https://github.com/Koflerr/CSGO-and-Cricket-Fantasy-Esports-Contract/actions/workflows/ci.yml)
[![Deploy UI](https://github.com/Koflerr/CSGO-and-Cricket-Fantasy-Esports-Contract/actions/workflows/pages.yml/badge.svg)](https://github.com/Koflerr/CSGO-and-Cricket-Fantasy-Esports-Contract/actions/workflows/pages.yml)
![Solidity](https://img.shields.io/badge/Solidity-0.8.13-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-f7df1e)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react)

**▶️ Live demo: [koflerr.github.io/CSGO-and-Cricket-Fantasy-Esports-Contract](https://koflerr.github.io/CSGO-and-Cricket-Fantasy-Esports-Contract/)** (Ethereum Sepolia testnet)

Solidity smart contracts and a React dApp for **fantasy esports and cricket contests**. Players pay an entry fee to
pick a team, player stats are posted on-chain as the real match plays out, and when the match ends the contract
scores and ranks every entry and pays the prize pool to the winner. Entry fees and rankings live in the contract,
not on a server.

## ✨ Highlights

- **Factory pattern**: `CSGOFactory` and `CricketFactory` deploy one contest contract per match and keep a registry
  of every game, so one owner account can run many contests at once.
- **Match lifecycle as a state machine**: entering, scoring, ranking, payout and cancellation are each gated by the
  match status, so no one can enter after entries freeze and a paid-out match can't be cancelled.
- **On-chain scoring and ranking**: each entry's score is totalled from its players' stats (CSGO: 2 × kills − deaths;
  cricket: player points), then entries are sorted with a **quicksort** written in Solidity.
- **Escrowed prize pool**: entry fees stay in the contract until the winner is paid **exactly once**, and cancelling
  a match refunds every entry.
- **React dApp**: browse matches, pick a team and enter with MetaMask, and follow a live leaderboard. The factory
  owner's wallet also gets an admin panel to create, run, score, rank, pay out and cancel matches.
- **Tested**: 44 Hardhat/Waffle tests cover deployment, access control, the full lifecycle, scoring, payouts and
  refunds, for both games and both factories. CI also builds the UI and audits its dependencies.

## 🖥️ The app

| Who | What they can do |
|---|---|
| Anyone | Switch between CSGO and Cricket, see each match's status, entry fee, prize pool and entries |
| Connected wallet | Pick up to 5 players and enter for the match's fee (up to 5 entries per wallet), then see their team on the leaderboard |
| Factory owner | Create matches, open and freeze entries, post player stats, end the match, rank entries, pay the winner, or cancel and refund |

Reads go through a public Sepolia RPC, so the page works without a wallet. Writes are signed in MetaMask. The
owner panel only renders when the connected account is the factory's `owner()`, and the contracts enforce it anyway.

## 🔁 Match lifecycle

```mermaid
stateDiagram-v2
    [*] --> NOT_STARTED: createGame()
    NOT_STARTED --> ON_GOING: startGame()
    ON_GOING --> ON_GOING: enterGame() / updateScore()
    ON_GOING --> ENTRY_FREEZED: freezeEntries()
    ENTRY_FREEZED --> ENTRY_FREEZED: updateScore()
    ON_GOING --> ENDED: endGame()
    ENTRY_FREEZED --> ENDED: endGame() (totals each entry's score)
    ENDED --> COMPLETED: generateWinners() (ranks entries)
    COMPLETED --> [*]: declareGameWinner() (pays prize pool once)
    NOT_STARTED --> CANCELLED: cancelGame()
    ON_GOING --> CANCELLED: cancelGame() (refunds every entry)
    ENTRY_FREEZED --> CANCELLED: cancelGame()
```

| Function (on the factory) | Who | What it does |
|---|---|---|
| `createGame` | Owner | Deploys a new contest with a name, description, entry fee and player list |
| `startGame` | Owner | Opens the contest for entries |
| `enterGame(team)` (on the match) | Anyone | Pays the entry fee and submits a team of listed players |
| `freezeEntries` | Owner | Stops new entries while the match is played |
| `updateScore(players)` | Owner | Posts the latest player stats |
| `endGame` | Owner | Closes the contest and totals each entry's score |
| `generateWinners` | Owner | Sorts entries by score and stores the final ranking |
| `declareGameWinner` | Owner | Transfers the prize pool to the top entry, once |
| `cancelGame` | Owner | Refunds every entry fee |

## 🛠️ Contract fixes in this version

- `cancelGame` can no longer run after a match has ended, so ranked results can't be refunded out from under the winner.
- `declareWinner` pays out only once and only when there are entries.
- Stats can be posted after entries freeze, and a match can end from either the open or the frozen state.
- Teams can't be empty, and `destroy` is blocked while entry fees are still held.
- New `getPlayers()` view so the UI can show the roster with live stats, plus a factory-level `freezeEntries`.
- The optimizer is on, which keeps both factories under the 24 KB contract size limit.

## 🗂️ Project structure

```
contracts/
  CSGO.sol            # one CSGO fantasy contest
  Cricket.sol         # one cricket fantasy contest
  factoryCSGO.sol     # deploys and manages CSGO contests
  factoryCricket.sol  # deploys and manages cricket contests
test/                 # Hardhat + Waffle test suites (44 tests)
scripts/
  deploy.js           # deploys both factories, exports ABIs and addresses for the UI
  seed-demo.js        # creates and opens one demo match per game
frontend/             # React + Vite + ethers.js dApp, deployed to GitHub Pages
```

## 🚀 Run it locally

```bash
npm ci
npx hardhat compile
npx hardhat test
```

To try the full app on a local chain, run these in three terminals:

```bash
npx hardhat node
```

```bash
npx hardhat run scripts/deploy.js --network localhost && npx hardhat run scripts/seed-demo.js --network localhost
```

```bash
cd frontend && npm ci && VITE_DEPLOYMENT=localhost VITE_READ_RPC_URL=http://127.0.0.1:8545 VITE_BASE_PATH=/ npm run dev
```

Then import one of the Hardhat node's test accounts into MetaMask. Account #0 deployed the factories, so it sees the owner panel.

## 🌐 Deploy to Sepolia

Copy `.env.example` to `.env` and fill in a Sepolia RPC URL and a **throwaway** deployer key, then:

```bash
npx hardhat run scripts/deploy.js --network sepolia
npx hardhat run scripts/seed-demo.js --network sepolia
```

Transactions use a fixed 0.05 gwei gas price (set `SEPOLIA_GAS_PRICE_GWEI` in `.env` to change it), so the
whole deploy and seed costs well under 0.01 Sepolia ETH.

`deploy.js` writes the factory addresses to `frontend/src/contract/deployment.json`. Commit that file and the Pages
workflow publishes the UI against the new contracts.

## 🧰 Tech stack

Solidity · Hardhat · Waffle/Chai · ethers.js · React · Vite · GitHub Actions · GitHub Pages
