import { EXPLORER } from "../chain.js";

export default function TxStatus({ tx, onDismiss }) {
  if (!tx.message) return null;
  return (
    <div className={`tx tx-${tx.status}`} role="status">
      <span>{tx.message}</span>
      {tx.hash && (
        <a href={`${EXPLORER}/tx/${tx.hash}`} target="_blank" rel="noreferrer">View on Etherscan ↗</a>
      )}
      {(tx.status === "done" || tx.status === "error") && (
        <button className="link" onClick={onDismiss} aria-label="Dismiss">✕</button>
      )}
    </div>
  );
}
