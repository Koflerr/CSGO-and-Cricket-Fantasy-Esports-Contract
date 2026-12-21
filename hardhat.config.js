'use strict';
require("@nomiclabs/hardhat-waffle");
require("dotenv").config();

const { PVT_KEY, SEPOLIA_RPC_URL, AMOY_RPC_URL, SEPOLIA_GAS_PRICE_GWEI } = process.env;

// Sepolia's eth_gasPrice can come back at ~100 wei (the base fee with almost no
// tip). A deploy sent at that price is accepted by the RPC but never mined, so
// Hardhat waits forever. Pin a small fixed price instead: 0.05 gwei deploys
// everything here for well under 0.01 Sepolia ETH.
const sepoliaGasPrice = Math.round(parseFloat(SEPOLIA_GAS_PRICE_GWEI || "0.05") * 1e9);

// Only register a live network when its RPC URL and a deployer key are set,
// so `npx hardhat test` works out of the box (locally and in CI) with no .env.
const networks = {};
if (PVT_KEY && SEPOLIA_RPC_URL) {
  networks.sepolia = { url: SEPOLIA_RPC_URL, accounts: [PVT_KEY], gasPrice: sepoliaGasPrice };
}
if (PVT_KEY && AMOY_RPC_URL) {
  networks.amoy = { url: AMOY_RPC_URL, accounts: [PVT_KEY] };
}

module.exports = {
  solidity: {
    version: "0.8.13",
    // Each factory embeds its game's bytecode, so without the optimizer the
    // factories exceed the 24 KB contract-size limit and can't be deployed.
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks,
};
