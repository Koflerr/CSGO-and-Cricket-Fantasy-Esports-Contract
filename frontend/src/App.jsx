import { useCallback, useEffect, useState } from "react";
import {
  CHAIN_ID,
  NETWORK_LABEL,
  GAMES,
  connectWallet,
  currentChainId,
  friendlyError,
  hasWallet,
  isDeployed,
  loadFactory,
  sameAddress,
  short,
  switchNetwork,
} from "./chain.js";
import MatchList from "./components/MatchList.jsx";
import MatchDetail from "./components/MatchDetail.jsx";
import OwnerPanel from "./components/OwnerPanel.jsx";
import TxStatus from "./components/TxStatus.jsx";

const REPO_URL = "https://github.com/Koflerr/CSGO-and-Cricket-Fantasy-Esports-Contract";
const POLL_MS = 15000;

export default function App() {
  const [gameKey, setGameKey] = useState("csgo");
  const [data, setData] = useState({}); // { csgo: { owner, matches }, cricket: {...} }
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState(null); // match index within the current game
  const [account, setAccount] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [tx, setTx] = useState({ status: "idle", hash: null, message: "" });

  const game = GAMES[gameKey];
  const current = data[gameKey];
  const match = current?.matches.find((m) => m.index === selected) || null;
  const isOwner = sameAddress(account, current?.owner);
  const wrongNetwork = Boolean(account) && chainId !== null && chainId !== CHAIN_ID;

  const refresh = useCallback(async () => {
    if (!isDeployed) return;
    try {
      const [csgo, cricket] = await Promise.all([loadFactory(GAMES.csgo), loadFactory(GAMES.cricket)]);
      setData({ csgo, cricket });
      setLoadError("");
    } catch {
      setLoadError(`Couldn't reach ${NETWORK_LABEL}. Retrying…`);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    if (!hasWallet()) return;
    const onAccounts = (accs) => setAccount(accs[0] || null);
    const onChain = (hex) => setChainId(parseInt(hex, 16));
    window.ethereum.request({ method: "eth_accounts" }).then(onAccounts).catch(() => {});
    currentChainId().then(setChainId).catch(() => {});
    window.ethereum.on?.("accountsChanged", onAccounts);
    window.ethereum.on?.("chainChanged", onChain);
    return () => {
      window.ethereum.removeListener?.("accountsChanged", onAccounts);
      window.ethereum.removeListener?.("chainChanged", onChain);
    };
  }, []);

  // Runs a wallet transaction with shared pending / confirmed / error feedback.
  const runTx = useCallback(
    async (label, send) => {
      setTx({ status: "signing", hash: null, message: `${label}: confirm in your wallet…` });
      try {
        const pending = await send();
        setTx({ status: "pending", hash: pending.hash, message: `${label}: waiting for confirmation…` });
        await pending.wait();
        setTx({ status: "done", hash: pending.hash, message: `${label}: confirmed ✅` });
        await refresh();
        return true;
      } catch (err) {
        setTx({ status: "error", hash: null, message: `${label}: ${friendlyError(err)}` });
        return false;
      }
    },
    [refresh]
  );

  const onConnect = async () => {
    try {
      setAccount(await connectWallet());
      setChainId(await currentChainId());
    } catch (err) {
      setTx({ status: "error", hash: null, message: friendlyError(err) });
    }
  };

  const switchGame = (key) => {
    setGameKey(key);
    setSelected(null);
  };

  const busy = tx.status === "signing" || tx.status === "pending";

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">🏆</span>
          <div>
            <h1>Fantasy Arena</h1>
            <p>On-chain fantasy contests · {NETWORK_LABEL}</p>
          </div>
        </div>
        <div className="wallet">
          {!hasWallet() ? (
            <a className="btn btn-ghost" href="https://metamask.io/download/" target="_blank" rel="noreferrer">Install MetaMask</a>
          ) : !account ? (
            <button className="btn" onClick={onConnect}>Connect wallet</button>
          ) : wrongNetwork ? (
            <button className="btn btn-warn" onClick={() => switchNetwork().catch((e) => setTx({ status: "error", message: friendlyError(e) }))}>
              Switch network
            </button>
          ) : (
            <span className="pill">{isOwner ? "👑 Owner · " : ""}{short(account)}</span>
          )}
        </div>
      </header>

      <main className="content">
        <section className="hero">
          <h2>Pick a team. Pay the entry. Win the pool.</h2>
          <p>
            Every match is its own Solidity contract created by a factory. Entry fees are held by the contract,
            player stats are posted on-chain, and the contract ranks the teams and pays the winner.
          </p>
        </section>

        {!isDeployed ? (
          <p className="notice">The contracts haven't been deployed yet. Check back soon.</p>
        ) : (
          <>
            <nav className="tabs" role="tablist">
              {Object.values(GAMES).map((g) => (
                <button
                  key={g.key}
                  role="tab"
                  aria-selected={g.key === gameKey}
                  className={`tab ${g.key === gameKey ? "tab-active" : ""}`}
                  onClick={() => switchGame(g.key)}
                >
                  {g.icon} {g.label}
                  <span className="count">{data[g.key]?.matches.length ?? "–"}</span>
                </button>
              ))}
            </nav>

            {loadError && <p className="hint">{loadError}</p>}
            <TxStatus tx={tx} onDismiss={() => setTx({ status: "idle", hash: null, message: "" })} />

            {!current ? (
              <p className="hint">Loading matches…</p>
            ) : match ? (
              <MatchDetail
                game={game}
                match={match}
                account={account}
                canTransact={Boolean(account) && !wrongNetwork}
                busy={busy}
                runTx={runTx}
                onBack={() => setSelected(null)}
              >
                {isOwner && !wrongNetwork && <OwnerPanel game={game} match={match} busy={busy} runTx={runTx} />}
              </MatchDetail>
            ) : (
              <>
                <MatchList game={game} matches={current.matches} account={account} onOpen={setSelected} />
                {isOwner && !wrongNetwork && <OwnerPanel game={game} busy={busy} runTx={runTx} />}
              </>
            )}
          </>
        )}
      </main>

      <footer className="footer">
        <span>Built with Solidity, Hardhat, React and ethers.js</span>
        <a href={REPO_URL} target="_blank" rel="noreferrer">Source on GitHub ↗</a>
      </footer>
    </div>
  );
}
