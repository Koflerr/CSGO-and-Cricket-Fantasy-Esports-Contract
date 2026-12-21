import { BrowserProvider, Contract, JsonRpcProvider, formatEther, parseEther } from "ethers";
import csgoAbi from "./contract/CSGO.abi.json";
import cricketAbi from "./contract/Cricket.abi.json";
import csgoFactoryAbi from "./contract/CSGOFactory.abi.json";
import cricketFactoryAbi from "./contract/CricketFactory.abi.json";

// deployment.json is the published Sepolia deployment. For local development,
// set VITE_DEPLOYMENT=localhost to use deployment.localhost.json instead.
const deployments = import.meta.glob("./contract/deployment*.json", { eager: true, import: "default" });
const DEPLOYMENT_KEY = import.meta.env.VITE_DEPLOYMENT
  ? `./contract/deployment.${import.meta.env.VITE_DEPLOYMENT}.json`
  : "./contract/deployment.json";
export const deployment = deployments[DEPLOYMENT_KEY] || deployments["./contract/deployment.json"];

export const CHAIN_ID = deployment.chainId;
export const CHAIN_HEX = "0x" + CHAIN_ID.toString(16);
export const EXPLORER = "https://sepolia.etherscan.io";
export const NETWORK_LABEL = CHAIN_ID === 11155111 ? "Sepolia testnet" : `${deployment.network} (chain ${CHAIN_ID})`;
const READ_RPC_URL = import.meta.env.VITE_READ_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";

export const STATUS = ["Not started", "Open for entries", "Entries frozen", "Ended", "Results final", "Cancelled"];
export const S = { NOT_STARTED: 0, ON_GOING: 1, FROZEN: 2, ENDED: 3, COMPLETED: 4, CANCELLED: 5 };

// The two game types share a lifecycle; they differ in player stats and scoring.
export const GAMES = {
  csgo: {
    key: "csgo",
    label: "CSGO",
    icon: "🎯",
    gameAbi: csgoAbi,
    factoryAbi: csgoFactoryAbi,
    factoryAddress: deployment.csgoFactory,
    statFields: [
      { key: "kills", label: "Kills" },
      { key: "deaths", label: "Deaths" },
    ],
    scoringNote: "Each player in your team scores 2 × kills − deaths.",
    playerScore: (p) => 2 * p.kills - p.deaths,
    toTuple: (p) => [p.playerId, p.playerName, p.kills, p.deaths, true],
  },
  cricket: {
    key: "cricket",
    label: "Cricket",
    icon: "🏏",
    gameAbi: cricketAbi,
    factoryAbi: cricketFactoryAbi,
    factoryAddress: deployment.cricketFactory,
    statFields: [{ key: "score", label: "Points" }],
    scoringNote: "Each player in your team scores their match points.",
    playerScore: (p) => p.score,
    toTuple: (p) => [p.playerId, p.playerName, p.score, true],
  },
};

export const isDeployed = Boolean(deployment.csgoFactory && deployment.cricketFactory);

let readProvider;
function reader() {
  readProvider ??= new JsonRpcProvider(READ_RPC_URL, CHAIN_ID, { staticNetwork: true });
  return readProvider;
}

const num = (v) => Number(v);
// formatEther gives "0.0" / "1.0"; drop the trailing ".0" for display.
const eth = (wei) => formatEther(wei).replace(/\.0$/, "");

function toPlayer(p) {
  return {
    playerId: p.playerId,
    playerName: p.playerName,
    kills: p.kills !== undefined ? num(p.kills) : 0,
    deaths: p.deaths !== undefined ? num(p.deaths) : 0,
    score: p.score !== undefined ? num(p.score) : 0,
  };
}

const toEntry = (e) => ({ userAddress: e.userAddress, team: [...e.team], score: num(e.score) });

export async function loadFactory(game) {
  const factory = new Contract(game.factoryAddress, game.factoryAbi, reader());
  const [owner, addresses] = await Promise.all([factory.owner(), factory.getGames()]);
  const matches = await Promise.all(addresses.map((address, index) => loadMatch(game, address, index)));
  return { owner, matches: matches.reverse() }; // newest first
}

export async function loadMatch(game, address, index) {
  const c = new Contract(address, game.gameAbi, reader());
  const [name, details, status, fee, pool, prizePaid, players, entries] = await Promise.all([
    c.name(),
    c.gameDetails(),
    c.gameStatus(),
    c.entryFee(),
    c.prizePool(),
    c.prizePaid(),
    c.getPlayers(),
    c.getEntriesList(),
  ]);
  const statusNum = num(status);
  const result = statusNum === S.COMPLETED ? (await c.getResultList()).map(toEntry) : [];
  return {
    index,
    address,
    name,
    details,
    status: statusNum,
    entryFeeWei: fee,
    entryFee: eth(fee),
    prizePool: eth(pool),
    prizePaid,
    players: players.map(toPlayer),
    entries: entries.map(toEntry),
    result,
  };
}

// ---------- wallet ----------
export const hasWallet = () => typeof window !== "undefined" && Boolean(window.ethereum);

export async function connectWallet() {
  const [account] = await window.ethereum.request({ method: "eth_requestAccounts" });
  return account;
}

export async function currentChainId() {
  return parseInt(await window.ethereum.request({ method: "eth_chainId" }), 16);
}

export async function switchNetwork() {
  await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
}

async function signer() {
  return new BrowserProvider(window.ethereum).getSigner();
}

// ---------- player actions ----------
export async function enterMatch(game, match, team) {
  const c = new Contract(match.address, game.gameAbi, await signer());
  return c.enterGame(team, { value: match.entryFeeWei });
}

// ---------- owner actions (all go through the factory, which owns each match) ----------
async function factoryWithSigner(game) {
  return new Contract(game.factoryAddress, game.factoryAbi, await signer());
}

export async function createMatch(game, { name, details, entryFee, players }) {
  const f = await factoryWithSigner(game);
  const tuples = players.map((p) =>
    game.key === "csgo" ? [p.playerId, p.playerName, 0, 0, true] : [p.playerId, p.playerName, 0, true]
  );
  return f.createGame(name, details, parseEther(entryFee), tuples);
}

export async function ownerAction(game, action, index, payload) {
  const f = await factoryWithSigner(game);
  switch (action) {
    case "start": return f.startGame(index);
    case "freeze": return f.freezeEntries(index);
    case "scores": return f.updateScore(index, payload.map(game.toTuple));
    case "end": return f.endGame(index);
    case "rank": return f.generateWinners(index);
    case "pay": return f.declareGameWinner(index);
    case "cancel": return f.cancelGame(index);
    default: throw new Error(`Unknown action ${action}`);
  }
}

// Turn wallet / contract errors into a sentence a person can act on.
export function friendlyError(err) {
  if (err?.code === "ACTION_REJECTED" || err?.code === 4001) return "You rejected the request in your wallet.";
  const reason = err?.reason || err?.info?.error?.message || err?.shortMessage || err?.message || "";
  if (reason.includes("insufficient funds")) return "Not enough Sepolia ETH for this transaction. Grab some from a faucet.";
  const sorry = reason.match(/Sorry[^"]*/);
  if (sorry) return sorry[0];
  return reason || "Something went wrong. Please try again.";
}

export const short = (addr) => (addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "");
export const sameAddress = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();
