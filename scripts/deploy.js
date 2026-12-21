'use strict';
const hre = require("hardhat");

// Deploys both contest factories. Each factory then creates one contest
// contract per match via createGame().
async function main() {
  for (const name of ["CSGOFactory", "CricketFactory"]) {
    const Factory = await hre.ethers.getContractFactory(name);
    const factory = await Factory.deploy();
    await factory.deployed();
    console.log(`${name} deployed to ${factory.address} on ${hre.network.name}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
