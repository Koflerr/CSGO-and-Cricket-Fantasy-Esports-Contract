'use strict';
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

// Creates and opens one demo CSGO match and one demo cricket match so the UI has
// something to show. Run after scripts/deploy.js on the same network.
// All team and player names are fictional.
const ENTRY_FEE = hre.ethers.utils.parseEther(process.env.DEMO_ENTRY_FEE || "0.001");

const CSGO_PLAYERS = [
  ["cs01", "Nova", 0, 0, true], ["cs02", "Rook", 0, 0, true], ["cs03", "Vex", 0, 0, true],
  ["cs04", "Kite", 0, 0, true], ["cs05", "Onyx", 0, 0, true], ["cs06", "Blaze", 0, 0, true],
  ["cs07", "Echo", 0, 0, true], ["cs08", "Frost", 0, 0, true], ["cs09", "Jinx", 0, 0, true],
  ["cs10", "Sable", 0, 0, true],
];

const CRICKET_PLAYERS = [
  ["cr01", "A. Rao", 0, true], ["cr02", "K. Mehta", 0, true], ["cr03", "S. Iyer", 0, true],
  ["cr04", "D. Clarke", 0, true], ["cr05", "J. Hart", 0, true], ["cr06", "R. Pillai", 0, true],
  ["cr07", "M. Lowe", 0, true], ["cr08", "T. Banerjee", 0, true], ["cr09", "P. Grant", 0, true],
  ["cr10", "N. Kapoor", 0, true],
];

async function main() {
  const file = hre.network.name === "sepolia" ? "deployment.json" : `deployment.${hre.network.name}.json`;
  const deployment = JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "frontend", "src", "contract", file), "utf8")
  );

  const csgo = await hre.ethers.getContractAt("CSGOFactory", deployment.csgoFactory);
  const cricket = await hre.ethers.getContractAt("CricketFactory", deployment.cricketFactory);

  await (await csgo.createGame("Iron Wolves vs Neon Kings", "Best of 3 · Mirage, Inferno, Nuke", ENTRY_FEE, CSGO_PLAYERS)).wait();
  const csgoIndex = (await csgo.getGames()).length - 1;
  await (await csgo.startGame(csgoIndex)).wait();
  console.log(`CSGO demo match #${csgoIndex} created and open for entries`);

  await (await cricket.createGame("Coastal Chargers vs Hill Hawks", "T20 · Group stage", ENTRY_FEE, CRICKET_PLAYERS)).wait();
  const cricketIndex = (await cricket.getGames()).length - 1;
  await (await cricket.startGame(cricketIndex)).wait();
  console.log(`Cricket demo match #${cricketIndex} created and open for entries`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
