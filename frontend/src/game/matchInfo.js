import { rivals as computers } from "./computerRivals.js";
import { face, pens, rivals } from "../data/catalog.js";
import { friendModes, goal, modes, team } from "./competition.js";

const contenders = ["You", "Theo", "Nia", "Max", "Milo", "Kai"];
const trickTargets = ["Tip", "Centre", "Tail"];

function objective(s) {
  const { mode, moves, score, serial, pieces } = s;
  if (mode === 7) return `${trickTargets[score[0]] || "Complete"} · ${6 - serial} attempts left`;
  if (mode === 6) return `${score[0]}/5 defences · ${6 - moves} moves left`;
  if (mode === 4) return `Rival ${Math.min(10, score[0] + 1)} of 10`;
  if (mode === 2 || mode === 5) {
    const remaining = moves < 9 ? 9 - moves : 4 - ((moves - 9) % 4);
    return `${pieces.filter((p) => !p.out).length} left · Outermost pen out in ${remaining} ${remaining === 1 ? "flick" : "flicks"}`;
  }
  const limit = s.moveLimit && s.moveLimit - moves;
  if (mode === 9) return `${s.drag}× drag · ${limit} flicks to centre tiebreak`;
  return limit ? `${limit} flicks to centre tiebreak` : "";
}

// Keep player identity, team ownership and the physical pen slot distinct.
// The HUD stays in player order on a shared screen while the desk changes ends.
export function matchInfo(s, { d, online, local, game, selection, preview, computer }) {
  const seat = online?.seat ?? 0;
  const viewSeat = local ? s.turn : seat;
  const { mode, pieces, score } = s;
  const squad = mode === 2, royale = mode === 5, trick = mode === 7;
  const challenger = [4, 6].includes(mode) ? Math.min(9, score[0]) : s.storyRank;
  const other = royale ? (s.turn || pieces.findIndex((p, i) => i && !p.out)) : 1 - seat;
  const friend = (local || online?.inviteCode) && friendModes.find(
    (item) => item.mode === mode && Boolean(item.firstBlood) === s.firstBlood,
  );
  const title = preview ? "Practice flick" : online?.kind || friend?.label ||
    (game?.mode === "Ladder" ? "Story" : game?.mode) || modes[mode][0];
  const name = (side) => {
    if (online) return online.names[side];
    if (side === 0) return d.name;
    if (local) return "Player 2";
    if (game) return game.opponent;
    if (trick) return "Target";
    if (challenger != null) return rivals[challenger];
    return computers[computer]?.name ?? contenders[side];
  };
  const live = (side) => pieces.flatMap((p, i) => !p.out && team(mode, i) === side ? [i] : []);
  function participant(side) {
    const slots = live(side);
    const slot = slots.includes(selection) ? selection : slots[0] ?? side;
    const mine = side === seat;
    return {
      slot,
      name: name(side),
      pen: pens[pieces[slot]?.id] || "Eliminated",
      photo: mine && !online?.watching ? d.photo || face(d.avatar) : face(online?.avatars?.[side] ?? game?.portrait ?? computers[computer]?.face ?? side),
      rank: mine ? undefined : challenger,
      count: squad ? slots.length + "/3" : undefined,
    };
  }
  const player = participant(seat);
  const rival = participant(other < 0 ? 1 : other);
  let near = viewSeat === seat ? player.slot : rival.slot;
  const far = viewSeat === seat ? rival.slot : player.slot;
  if (pieces[near]?.out) {
    const survivor = pieces.findIndex((p, i) => !p.out && i !== far);
    if (survivor >= 0) near = survivor;
  }
  const active = live(s.turn);
  const rounds = squad || royale || trick ? 0 : goal(mode);
  const ordered = [score[seat], score[1 - seat]];
  return {
    title, player, rival, near, far, seat, viewSeat, name, rounds,
    active: active.includes(selection) ? selection : active[0],
    nameOfPen: (i) => name(team(mode, i)),
    description: friend?.text || modes[mode][1],
    score: ordered,
    progress: objective(s),
    summary: trick ? `${score[0]} of 3 hits · ${s.serial} attempts`
      : squad || royale ? `${pieces.filter((p) => !p.out).length} pens left`
        : `Series score · ${ordered.join("–")}`,
    showDamage: mode === 3 || s.firstBlood,
    showMarkers: squad || royale,
    squad,
  };
}
