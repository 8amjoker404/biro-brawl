import RivalArt from "./RivalArt";
import RoundBar from "./RoundBar";

export default function DuelHUD({ player, rival, turn, score, rounds }) {
  return (
    <div className="score">
      {[player, rival].map(({ name, photo, rank, pen, count }, side) => (
        <span key={side} className={turn === side ? "hot" : ""}>
          {rank != null ? <RivalArt i={rank} /> : <img src={photo} alt="" />}
          <div>{name}<small>{pen}</small></div>
          {count && <em>{count}</em>}
          {rounds > 0 && <RoundBar wins={score[side]} rounds={rounds} side={side ? "opponent" : "player"} />}
        </span>
      ))}
    </div>
  );
}
