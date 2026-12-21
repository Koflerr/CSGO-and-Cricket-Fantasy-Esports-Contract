'use strict';
require("@nomiclabs/hardhat-waffle");
require("dotenv").config();

const { PVT_KEY, SEPOLIA_RPC_URL, AMOY_RPC_URL } = process.env;

// Only register a live network when its RPC URL and a deployer key are set,
// so `npx hardhat test` works out of the box (locally and in CI) with no .env.
const networks = {};
if (PVT_KEY && SEPOLIA_RPC_URL) {
  networks.sepolia = { url: SEPOLIA_RPC_URL, accounts: [PVT_KEY] };
}
if (PVT_KEY && AMOY_RPC_URL) {
  networks.amoy = { url: AMOY_RPC_URL, accounts: [PVT_KEY] };
}

module.exports = {
  solidity: "0.8.13",
  networks,
};
