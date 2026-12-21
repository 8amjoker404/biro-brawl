import { roster } from "../data/roster";
import "./RivalArt.css";
// Co-ordinates in the 760 x 608 design grid. All portraits reference the same atlas.
const centers = [82, 233, 376, 531, 674, 75, 229, 375, 527, 683];
export default function RivalArt({ i, full = false }) {
  const r = roster[i],
    x = centers[i],
    top = i < 5 ? 0 : 304;
  const window = full ? [152 * (i % 5), top, 152, 304] : [x - 46, top, 92, 92];
  return (
    <svg
      className={"rivalArt " + (full ? "figureArt" : "headArt")}
      viewBox={window.join(" ")}
      style={{ "--ink": r.color }}
      aria-hidden="true"
    >
      <image
        href="/art/elite.png"
        width="760"
        height="608"
        preserveAspectRatio="none"
      />
    </svg>
  );
}
