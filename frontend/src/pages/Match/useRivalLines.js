import { useEffect, useEffectEvent, useRef, useState } from "react";
import { roster } from "../../data/roster";

export default function useRivalLines({ rank, matchMode, playerReaction, hitCallout, thinking }) {
  const [rivalLine, sayRival] = useState(null);
  const lastHitQuip = useRef(0);
  function rivalQuip(kind) {
    if (!matchMode) return;
    const rival = roster[rank ?? 0];
    const chapter = rival?.chapter;
    const voice = rival?.traits || "";
    let text;
    if (kind === "aiTurn") {
      text = /quiet|observant|patient/i.test(voice)
        ? "Let it settle. Then I’ll take my shot."
        : /clever|mischievous|inventive/i.test(voice)
          ? "There’s an opening. I think I see it."
          : /fearless|intimidating|aggressive/i.test(voice)
            ? "All right. Here comes the flick."
            : "Let me line this one up.";
    } else if (kind.endsWith("Hit")) {
      const now = performance.now();
      if (now - lastHitQuip.current < 3200) return;
      lastHitQuip.current = now;
    }
    if (!text && matchMode === "Ladder" && chapter) {
      text = kind === "playerHit"
        ? chapter.returning
        : kind === "aiHit"
          ? chapter.retry
          : kind === "playerWin"
            ? chapter.loss
            : kind === "aiWin"
              ? chapter.win
              : chapter.first;
    } else if (!text && kind === "playerHit") {
      text = /quiet|observant|patient/i.test(voice)
        ? "I saw the angle. I didn't expect that spin."
        : /clever|mischievous|inventive/i.test(voice)
          ? "Nice. Now I know what that wobble means."
          : /fearless|intimidating|aggressive/i.test(voice)
            ? "Good hit. I can take another."
            : "Okay, that was clean. Your move.";
    } else if (!text && kind === "aiHit") {
      text = /quiet|observant|patient/i.test(voice)
        ? "You gave that shot away."
        : /clever|mischievous|inventive/i.test(voice)
          ? "And around it goes. Did you see that?"
          : /fearless|intimidating|aggressive/i.test(voice)
            ? "That's the sound of a direct hit."
            : "Solid contact. Let's see where it stops.";
    } else if (!text && kind === "playerWin") text = chapter?.loss || "All right. You earned that round.";
    else if (!text && kind === "aiWin") text = chapter?.win || "One round to me. Ready?";
    else if (!text) text = chapter?.retry || "Still close. Try that again.";
    if (matchMode === "Practice") {
      text = {
        playerHit: "Good practice. That angle worked.",
        aiHit: "Watch the follow-through on that one.",
        aiTurn: "Take your time. I'm ready.",
        playerWin: "Nice work. Want another round?",
        aiWin: "That was close. Let's run it back.",
      }[kind] || "Good practice. Keep working on the angle.";
    }
    sayRival({ text, id: performance.now() });
  }
  const speak = useEffectEvent(rivalQuip);
  useEffect(() => {
    if (!playerReaction || !matchMode) return;
    const rival = roster[rank ?? 0];
    const reply = /quiet|observant|patient/i.test(rival?.traits || "")
      ? "Noted. I won't rush it."
      : /clever|mischievous|inventive/i.test(rival?.traits || "")
        ? "Talk is cheap. Show me the next flick."
        : /fearless|intimidating|aggressive/i.test(rival?.traits || "")
          ? "Keep talking. I'm lining up."
          : "Ha. Your turn.";
    const timer = setTimeout(
      () => sayRival({ text: reply, id: performance.now() }),
      480,
    );
    return () => clearTimeout(timer);
  }, [playerReaction, rank, matchMode]);
  useEffect(() => {
    if (!thinking || !matchMode || Math.random() > 0.38) return;
    const timer = setTimeout(() => speak("aiTurn"), 520);
    return () => clearTimeout(timer);
  }, [thinking, matchMode]);
  useEffect(() => {
    if (!rivalLine) return;
    const timer = setTimeout(() => {
      sayRival((current) => current?.id === rivalLine.id ? null : current);
    }, hitCallout ? 3600 : 2600);
    return () => clearTimeout(timer);
  }, [rivalLine, hitCallout]);
  return { rivalLine, rivalQuip };
}
