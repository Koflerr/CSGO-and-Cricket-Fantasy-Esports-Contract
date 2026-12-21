import { useMemo, useState } from "react";
import { EXPLORER, S, enterMatch, sameAddress, short } from "../chain.js";
import StatusPill from "./StatusPill.jsx";

const MAX_TEAM = 5;
const MAX_ENTRIES_PER_WALLET = 5;

export default function MatchDetail({ game, match, account, canTransact, busy, runTx, onBack, children }) {
  const [team, setTeam] = useState([]);
  const byId = useMemo(() => Object.fromEntries(match.players.map((p) => [p.playerId, p])), [match.players]);
  const myEntries = match.entries.filter((e) => sameAddress(e.userAddress, account)).length;
  const open = match.status === S.ON_GOING;

  // Before the match ends, scores are projected from the latest posted stats.
  const projected = (t) => t.reduce((sum, id) => sum + (byId[id] ? game.playerScore(byId[id]) : 0), 0);
  const final = match.status === S.COMPLETED;
  const board = final
    ? match.result
    : [...match.entries].map((e) => ({ ...e, score: match.status >= S.ENDED ? e.score : projected(e.team) }))
        .sort((a, b) => b.score - a.score);

  const toggle = (id) =>
    setTeam((t) => (t.includes(id) ? t.filter((x) => x !== id) : t.length < MAX_TEAM ? [...t, id] : t));

  const onEnter = async () => {
    const ok = await runTx(`Entering ${match.name}`, () => enterMatch(game, match, team));
    if (ok) setTeam([]);
  };

  return (
    <section className="detail">
      <button className="link back" onClick={onBack}>← All {game.label} matches</button>

      <div className="detail-head">
        <div>
          <StatusPill status={match.status} />
          <h2>{match.name}</h2>
          <p className="muted">{match.details}</p>
        </div>
        <dl className="stats stats-lg">
          <div><dt>Prize pool</dt><dd>{match.prizePaid ? "Paid out" : `${match.prizePool} ETH`}</dd></div>
          <div><dt>Entry fee</dt><dd>{match.entryFee} ETH</dd></div>
          <div><dt>Entries</dt><dd>{match.entries.length}</dd></div>
        </dl>
      </div>

      {children}

      <div className="columns">
        <div className="panel">
          <div className="panel-head">
            <h3>Players</h3>
            {open && <span className="muted">Pick up to {MAX_TEAM}</span>}
          </div>
          <p className="hint left">{game.scoringNote}</p>
          <ul className="roster">
            {match.players.map((p) => {
              const picked = team.includes(p.playerId);
              return (
                <li key={p.playerId}>
                  <button
                    className={`player ${picked ? "player-picked" : ""}`}
                    onClick={() => toggle(p.playerId)}
                    disabled={!open}
                    aria-pressed={picked}
                  >
                    <span className="player-name">{picked ? "✓ " : ""}{p.playerName}</span>
                    <span className="player-stats">
                      {game.statFields.map((f) => `${p[f.key]} ${f.label.toLowerCase()}`).join(" · ")}
                    </span>
                    <span className="player-pts">{game.playerScore(p)} pts</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {open && (
            <div className="enter">
              <div className="muted">
                Your team: {team.length ? team.map((id) => byId[id]?.playerName).join(", ") : "none picked yet"}
              </div>
              {!account ? (
                <p className="hint left">Connect a wallet to enter.</p>
              ) : myEntries >= MAX_ENTRIES_PER_WALLET ? (
                <p className="hint left">You've used all {MAX_ENTRIES_PER_WALLET} entries for this match.</p>
              ) : (
                <button className="btn" disabled={!canTransact || busy || team.length === 0} onClick={onEnter}>
                  Enter for {match.entryFee} ETH
                </button>
              )}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>{final ? "Final standings" : "Leaderboard"}</h3>
            {!final && match.status < S.ENDED && <span className="muted">projected</span>}
          </div>
          {board.length === 0 ? (
            <p className="hint left">No entries yet.</p>
          ) : (
            <ol className="board">
              {board.map((e, i) => (
                <li key={`${e.userAddress}-${i}`} className={sameAddress(e.userAddress, account) ? "me" : ""}>
                  <span className="rank">{final && i === 0 ? "🏆" : i + 1}</span>
                  <span className="who">
                    <a href={`${EXPLORER}/address/${e.userAddress}`} target="_blank" rel="noreferrer">
                      {sameAddress(e.userAddress, account) ? "You" : short(e.userAddress)}
                    </a>
                    <small>{e.team.map((id) => byId[id]?.playerName || id).join(", ")}</small>
                  </span>
                  <span className="score">{e.score}</span>
                </li>
              ))}
            </ol>
          )}
          {final && match.prizePaid && <p className="hint left">Prize paid to {short(match.result[0]?.userAddress)}.</p>}
        </div>
      </div>

      <p className="hint left">
        Match contract{" "}
        <a href={`${EXPLORER}/address/${match.address}`} target="_blank" rel="noreferrer">{short(match.address)} ↗</a>
      </p>
    </section>
  );
}
