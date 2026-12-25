import RoundBar from "./RoundBar";

export default function DuelHUD({ player, rival, turn, score, rounds = 2 }) {
  return (
    <div className="score">
      <span className={!turn ? "hot" : ""}>
        {player.art}
        <div>
          {player.name}
          <small>{player.pen}</small>
        </div>
        <RoundBar wins={score[0]} rounds={rounds} side="player" />
      </span>
      <span className={turn ? "hot" : ""}>
        <RoundBar wins={score[1]} rounds={rounds} side="opponent" />
        <div>
          {rival.name}
          <small>{rival.pen}</small>
        </div>
        {rival.art}
      </span>
    </div>
  );
}
