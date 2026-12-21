import { S, STATUS } from "../chain.js";

const TONE = {
  [S.NOT_STARTED]: "muted",
  [S.ON_GOING]: "live",
  [S.FROZEN]: "warn",
  [S.ENDED]: "warn",
  [S.COMPLETED]: "done",
  [S.CANCELLED]: "bad",
};

export default function StatusPill({ status }) {
  return <span className={`status-pill tone-${TONE[status]}`}>{status === S.ON_GOING && <i className="dot" />}{STATUS[status]}</span>;
}
