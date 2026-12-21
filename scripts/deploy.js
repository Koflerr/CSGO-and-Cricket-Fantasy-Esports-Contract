'use strict';
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

// The frontend reads ABIs and factory addresses from here at build time.
const FRONTEND_CONTRACT_DIR = path.join(__dirname, "..", "frontend", "src", "contract");
const CONTRACTS = ["CSGO", "Cricket", "CSGOFactory", "CricketFactory"];

// Deploys both contest factories. Each factory then creates one contest
// contract per match via createGame() (see scripts/seed-demo.js).
async function main() {
  const addresses = {};
  for (const name of ["CSGOFactory", "CricketFactory"]) {
    const Factory = await hre.ethers.getContractFactory(name);
    const factory = await Factory.deploy();
    console.log(`${name}: sent ${factory.deployTransaction.hash}, waiting for it to be mined…`);
    await factory.deployed();
    addresses[name] = factory.address;
    console.log(`${name} deployed to ${factory.address} on ${hre.network.name}`);
  }

  fs.mkdirSync(FRONTEND_CONTRACT_DIR, { recursive: true });
  for (const name of CONTRACTS) {
    const { abi } = await hre.artifacts.readArtifact(name);
    fs.writeFileSync(path.join(FRONTEND_CONTRACT_DIR, `${name}.abi.json`), JSON.stringify(abi, null, 2) + "\n");
  }

  const { chainId } = await hre.ethers.provider.getNetwork();
  const deployment = {
    network: hre.network.name,
    chainId: Number(chainId),
    csgoFactory: addresses.CSGOFactory,
    cricketFactory: addresses.CricketFactory,
  };
  // Local runs go to a separate file so they never overwrite the published deployment.
  const file = hre.network.name === "sepolia" ? "deployment.json" : `deployment.${hre.network.name}.json`;
  fs.writeFileSync(path.join(FRONTEND_CONTRACT_DIR, file), JSON.stringify(deployment, null, 2) + "\n");
  console.log(`Wrote frontend/src/contract/${file}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
