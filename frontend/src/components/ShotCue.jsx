import FlickHand from "./FlickHand";

// Shared aim presentation for Story and competition matches.
export default function ShotCue({ cue, guide, power, aim }) {
  if (!cue) return null;
  return (
    <>
      <FlickHand cue={cue} guide={guide} />
      <div className="grip" style={{ left: cue.sx, top: cue.sy }} />
      {power >= 0.1 && (
        <>
          <div
            className="arrow"
            style={{
              left: cue.sx,
              top: cue.sy,
              width: power * (guide ? 128 : 64),
              transform: "rotate(" + cue.angle + "rad)",
            }}
          />
          <div
            className="tether"
            style={{
              left: cue.sx,
              top: cue.sy,
              width: aim
                ? Math.hypot(aim.x - aim.sx, aim.y - aim.sy)
                : power * 110,
              transform: "rotate(" + (cue.angle + Math.PI) + "rad)",
            }}
          />
          <div className="meter">
            <b>{Math.round(power * 100)}%</b>{" "}
            {Math.abs(cue.shot.spin) > 0.055
              ? "Big spin"
              : Math.abs(cue.shot.spin) > 0.018
                ? "Light spin"
                : "Straight"}
            {Math.abs(cue.shot.spin) > 0.018 && (cue.shot.spin > 0 ? " ↻" : " ↺")}
            <div className="powerScale"><i style={{ width: power * 100 + "%" }} /></div>
          </div>
        </>
      )}
    </>
  );
}
