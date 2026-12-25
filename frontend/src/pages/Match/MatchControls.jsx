import { Camera, Pause, RotateCw } from "lucide-react";
import ReactionControl from "../../components/ReactionControl";

export default function MatchControls({ top, rotate, toggleView, pause, react }) {
  return (
    <div className="controls" role="group" aria-label="Match controls">
      <ReactionControl onReact={react} />
      <button className="pauseButton" data-back aria-label="Pause" onClick={pause}>
        <Pause size={18} />
      </button>
      <div className="viewControls">
        <button aria-pressed={top} onClick={toggleView}>
          <Camera size={18} /> {top ? "Top view" : "Desk view"}
        </button>
        <button
          className="rotateViewButton"
          aria-label="Rotate table view 90 degrees"
          title="Rotate table view 90°"
          onClick={rotate}
        >
          <RotateCw size={18} /> <span>Rotate</span>
        </button>
      </div>
    </div>
  );
}
