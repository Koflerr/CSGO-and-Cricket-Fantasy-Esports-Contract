import { useEffect, useState } from "react";
import { S, createMatch, ownerAction } from "../chain.js";

// Shown only to the factory owner. With a match: lifecycle controls and a stats
// form. Without one: a form to create a new match.
export default function OwnerPanel({ game, match, busy, runTx }) {
  return (
    <div className="panel owner">
      <div className="panel-head">
        <h3>👑 Owner controls</h3>
        <span className="muted">only visible to the factory owner</span>
      </div>
      {match ? <MatchControls game={game} match={match} busy={busy} runTx={runTx} /> : <CreateMatch game={game} busy={busy} runTx={runTx} />}
    </div>
  );
}

function MatchControls({ game, match, busy, runTx }) {
  const [stats, setStats] = useState(match.players);
  useEffect(() => setStats(match.players), [match.players]);

  const act = (label, action, payload) => runTx(label, () => ownerAction(game, action, match.index, payload));
  const s = match.status;
  const live = s === S.ON_GOING || s === S.FROZEN;

  const setStat = (id, key, value) =>
    setStats((rows) => rows.map((r) => (r.playerId === id ? { ...r, [key]: Number(value) } : r)));

  return (
    <>
      <div className="owner-actions">
        {s === S.NOT_STARTED && <button className="btn" disabled={busy} onClick={() => act("Opening entries", "start")}>Open entries</button>}
        {s === S.ON_GOING && <button className="btn btn-ghost" disabled={busy} onClick={() => act("Freezing entries", "freeze")}>Freeze entries</button>}
        {live && <button className="btn" disabled={busy} onClick={() => act("Ending match", "end")}>End match</button>}
        {s === S.ENDED && <button className="btn" disabled={busy} onClick={() => act("Ranking entries", "rank")}>Rank entries</button>}
        {s === S.COMPLETED && !match.prizePaid && match.entries.length > 0 && (
          <button className="btn" disabled={busy} onClick={() => act("Paying the winner", "pay")}>Pay winner</button>
        )}
        {(s === S.NOT_STARTED || live) && (
          <button className="btn btn-danger" disabled={busy} onClick={() => act("Cancelling and refunding", "cancel")}>Cancel &amp; refund</button>
        )}
        {(s === S.CANCELLED || match.prizePaid) && <span className="muted">This match is closed.</span>}
      </div>

      {live && (
        <form
          className="stats-form"
          onSubmit={(e) => {
            e.preventDefault();
            act("Posting player stats", "scores", stats);
          }}
        >
          <h4>Post player stats</h4>
          <table>
            <thead>
              <tr><th>Player</th>{game.statFields.map((f) => <th key={f.key}>{f.label}</th>)}</tr>
            </thead>
            <tbody>
              {stats.map((p) => (
                <tr key={p.playerId}>
                  <td>{p.playerName}</td>
                  {game.statFields.map((f) => (
                    <td key={f.key}>
                      <input type="number" min="0" value={p[f.key]} onChange={(e) => setStat(p.playerId, f.key, e.target.value)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn" disabled={busy}>Save stats on-chain</button>
        </form>
      )}
    </>
  );
}

const SAMPLE = {
  csgo: "Nova\nRook\nVex\nKite\nOnyx\nBlaze",
  cricket: "A. Rao\nK. Mehta\nS. Iyer\nD. Clarke\nJ. Hart\nR. Pillai",
};

function CreateMatch({ game, busy, runTx }) {
  const [form, setForm] = useState({ name: "", details: "", entryFee: "0.001", players: SAMPLE[game.key] });
  useEffect(() => setForm((f) => ({ ...f, players: SAMPLE[game.key] })), [game.key]);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const names = form.players.split("\n").map((n) => n.trim()).filter(Boolean);
    const prefix = game.key === "csgo" ? "cs" : "cr";
    const players = names.map((playerName, i) => ({ playerId: `${prefix}${String(i + 1).padStart(2, "0")}`, playerName }));
    const ok = await runTx(`Creating ${form.name}`, () => createMatch(game, { ...form, players }));
    if (ok) setForm({ name: "", details: "", entryFee: "0.001", players: SAMPLE[game.key] });
  };

  return (
    <form className="create" onSubmit={onSubmit}>
      <h4>Create a {game.label} match</h4>
      <label>Match name<input required value={form.name} onChange={set("name")} placeholder="Team A vs Team B" /></label>
      <label>Details<input value={form.details} onChange={set("details")} placeholder="Best of 3 · Group stage" /></label>
      <label>Entry fee (ETH)<input required type="number" min="0.0001" step="0.0001" value={form.entryFee} onChange={set("entryFee")} /></label>
      <label>Players (one per line)<textarea rows={6} value={form.players} onChange={set("players")} /></label>
      <button className="btn" disabled={busy}>Create match</button>
    </form>
  );
}
