import { sameAddress } from "../chain.js";
import StatusPill from "./StatusPill.jsx";

export default function MatchList({ game, matches, account, onOpen }) {
  if (matches.length === 0) {
    return <p className="notice">No {game.label} matches yet.</p>;
  }
  return (
    <div className="grid">
      {matches.map((m) => {
        const mine = m.entries.filter((e) => sameAddress(e.userAddress, account)).length;
        return (
          <button key={m.address} className="match-card" onClick={() => onOpen(m.index)}>
            <div className="match-card-top">
              <StatusPill status={m.status} />
              <span className="muted">#{m.index}</span>
            </div>
            <h3>{m.name}</h3>
            <p className="muted">{m.details}</p>
            <dl className="stats">
              <div><dt>Prize pool</dt><dd>{m.prizePool} ETH</dd></div>
              <div><dt>Entry</dt><dd>{m.entryFee} ETH</dd></div>
              <div><dt>Entries</dt><dd>{m.entries.length}</dd></div>
            </dl>
            {mine > 0 && <span className="mine">You have {mine} {mine === 1 ? "entry" : "entries"}</span>}
          </button>
        );
      })}
    </div>
  );
}
