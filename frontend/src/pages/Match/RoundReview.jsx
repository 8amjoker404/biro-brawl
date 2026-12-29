import { desk } from "../../game/physics";
import { tune } from "../../data/pens";

export default function RoundReview({ movie, name }) {
  const { review, roundWinner } = movie;
  const margin = Math.abs(review[0].distance - review[1].distance);
  const precision = margin < 0.1 ? 3 : 1;
  const { width, depth } = desk;
  return (
    <section className="roundReview" role="status">
      <small>Bell review · Distance from centre</small>
      <strong>{name(roundWinner)} wins the round</strong>
      <svg viewBox={`-510 -300 1020 600`} aria-hidden="true">
        <rect x={-width / 2} y={-depth / 2} width={width} height={depth} rx="18" fill="#16382f" stroke="#dae6c7" strokeWidth="4" />
        {[90, 180, 270].map(r => <circle key={r} r={r} fill="none" stroke="#d6eac040" strokeWidth="3" />)}
        {review.map(({ x, y, angle }, i) => {
          const pen = movie.origin?.pieces[i] ?? movie.state.pieces[i];
          const { length, balance } = tune(pen.id, pen.mod);
          return <g key={i} color={i === roundWinner ? "#ffda73" : "#99dbff"}>
            <line x2={x} y2={y} stroke="currentColor" strokeWidth="6" strokeDasharray="12 8" />
            <g transform={`translate(${x} ${y}) rotate(${angle * 180 / Math.PI})`}>
              <rect x={-length / 2 - balance} y="-11" width={length} height="22" rx="8" fill="currentColor" stroke="#10221f" strokeWidth="4" />
              <circle r="8" fill="#10221f" />
            </g>
          </g>;
        })}
        <path d="M-18 0H18M0-18V18" stroke="white" strokeWidth="7" />
      </svg>
      <div>{review.map(({ distance }, i) => (
        <span key={i} data-winner={roundWinner === i}>
          <b>{name(i)}</b>{distance.toFixed(precision)} units
        </span>
      ))}</div>
      <small>{margin === 0 ? "Equal distance" : `Closer by ${margin < 0.001 ? "<0.001" : margin.toFixed(precision)} units`}</small>
    </section>
  );
}
