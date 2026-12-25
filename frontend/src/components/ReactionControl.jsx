import { useState } from "react";

export default function ReactionControl({ onReact }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        😄 React
      </button>
      {open && (
        <div className="reactionMenu">
          <div className="reactionEmojis">
            {["😂", "😮", "😤", "👏", "🔥", "😭"].map((emoji) => (
              <button key={emoji} onClick={() => { onReact({ emoji, text: "" }); setOpen(false); }} aria-label={`React ${emoji}`}>
                {emoji}
              </button>
            ))}
          </div>
          <div className="reactionLines">
            {["Nice flick!", "So close!", "Is that all?", "Bye bye, pen 👋", "It's done, bro", "Time's running! ⏰", "GG"].map((line) => (
              <button key={line} onClick={() => { onReact({ emoji: "", text: line }); setOpen(false); }}>
                {line}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
