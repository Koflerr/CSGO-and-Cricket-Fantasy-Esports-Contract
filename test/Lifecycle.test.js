'use strict';
// Lifecycle and payout safety tests, run against both game contracts.
const { expect } = require("chai");
const { ethers } = require("hardhat");

const FEE = ethers.utils.parseEther("1.0");
const STATUS = { NOT_STARTED: 0, ON_GOING: 1, ENTRY_FREEZED: 2, ENDED: 3, COMPLETED: 4, CANCELLED: 5 };

// Per-game player tuples: CSGO tracks kills/deaths, Cricket a single score.
const GAMES = [
  {
    name: "CSGO",
    factory: "CSGOFactory",
    roster: [["p1", "Alpha", 0, 0, true], ["p2", "Bravo", 0, 0, true], ["p3", "Charlie", 0, 0, true]],
    stats: [["p1", "Alpha", 10, 2, true], ["p2", "Bravo", 3, 1, true], ["p3", "Charlie", 1, 5, true]],
  },
  {
    name: "Cricket",
    factory: "CricketFactory",
    roster: [["p1", "Alpha", 0, true], ["p2", "Bravo", 0, true], ["p3", "Charlie", 0, true]],
    stats: [["p1", "Alpha", 50, true], ["p2", "Bravo", 20, true], ["p3", "Charlie", 5, true]],
  },
];

for (const game of GAMES) {
  describe(`${game.name} lifecycle and payouts`, function () {
    let contract;
    let owner;
    let alice;
    let bob;

    beforeEach(async function () {
      [owner, alice, bob] = await ethers.getSigners();
      const Game = await ethers.getContractFactory(game.name);
      contract = await Game.deploy("Test match", "lifecycle test", FEE, game.roster);
      await contract.deployed();
    });

    async function startWithEntries() {
      await contract.startGame();
      await contract.connect(alice).enterGame(["p1", "p2"], { value: FEE }); // strongest team
      await contract.connect(bob).enterGame(["p3"], { value: FEE });
    }

    it("lists the roster in order through getPlayers()", async function () {
      const players = await contract.getPlayers();
      expect(players.map((p) => p.playerId)).to.deep.equal(["p1", "p2", "p3"]);
      expect(players[0].playerName).to.equal("Alpha");
    });

    it("rejects an entry with an empty team", async function () {
      await contract.startGame();
      await expect(contract.connect(alice).enterGame([], { value: FEE }))
        .to.be.revertedWith("Sorry! Pick at least one player");
    });

    it("cancelGame refunds every entry exactly once", async function () {
      await startWithEntries();
      const before = await alice.getBalance();
      await contract.cancelGame();

      expect(await contract.gameStatus()).to.equal(STATUS.CANCELLED);
      expect(await contract.prizePool()).to.equal(0);
      expect((await alice.getBalance()).sub(before)).to.equal(FEE);
      await expect(contract.cancelGame()).to.be.revertedWith("Sorry! The game can no longer be cancelled");
    });

    it("cannot be cancelled after the match has ended", async function () {
      await startWithEntries();
      await contract.endGame();
      await expect(contract.cancelGame()).to.be.revertedWith("Sorry! The game can no longer be cancelled");
    });

    it("declareWinner pays the whole pool to the top entry, once", async function () {
      await startWithEntries();
      await contract.updateScore(game.stats);
      await contract.endGame();
      await contract.getWinnersList();

      const before = await alice.getBalance();
      await contract.declareWinner();
      expect((await alice.getBalance()).sub(before)).to.equal(FEE.mul(2));
      expect(await contract.prizePaid()).to.equal(true);
      expect(await contract.prizePool()).to.equal(0);

      await expect(contract.declareWinner()).to.be.revertedWith("Sorry! The prize has already been paid");
    });

    it("after freezing entries, the match can still be scored and ended", async function () {
      await startWithEntries();
      await contract.freezeEntries();
      expect(await contract.gameStatus()).to.equal(STATUS.ENTRY_FREEZED);

      await expect(contract.connect(alice).enterGame(["p1"], { value: FEE })).to.be.reverted;

      await contract.updateScore(game.stats);
      await contract.endGame();
      await contract.getWinnersList();
      const result = await contract.getResultList();
      expect(result[0].userAddress).to.equal(alice.address);
    });

    it("destroy is blocked while entry fees are held for players", async function () {
      await startWithEntries();
      await expect(contract.destroy()).to.be.revertedWith("Sorry! Entry fees are still held for players");
    });

    it("only the owner can run the match", async function () {
      await expect(contract.connect(alice).startGame()).to.be.revertedWith("Only the owner has access to this");
    });
  });

  describe(`${game.factory} freezeEntries`, function () {
    it("freezes a game through the factory, owner only", async function () {
      const [, stranger] = await ethers.getSigners();
      const Factory = await ethers.getContractFactory(game.factory);
      const factory = await Factory.deploy();
      await factory.deployed();
      await factory.createGame("Test match", "factory test", FEE, game.roster);
      await factory.startGame(0);
      await factory.freezeEntries(0);

      const [address] = await factory.getGames();
      const child = (await ethers.getContractFactory(game.name)).attach(address);
      expect(await child.gameStatus()).to.equal(STATUS.ENTRY_FREEZED);
      await expect(factory.connect(stranger).freezeEntries(0)).to.be.revertedWith("Sorry the owner can only access");
    });
  });
}
