import { useEffect, useRef } from "react";

export default function Soundscape({ music, atmosphere }) {
  const song = useRef(null),
    room = useRef(null);
  useEffect(() => {
    const tracks = [
      [song.current, music, 0.18],
      [room.current, atmosphere, 0.25],
    ];
    function sync() {
      for (const [track, enabled, volume] of tracks) {
        track.volume = volume;
        if (enabled && !document.hidden) {
          if (track.paused) track.play().catch(() => {});
        } else track.pause();
      }
    }
    sync();
    window.addEventListener("pointerdown", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("pointerdown", sync);
      document.removeEventListener("visibilitychange", sync);
      for (const [track] of tracks) track.pause();
    };
  }, [music, atmosphere]);
  return (
    <>
      <audio ref={song} src="/music.m4a" loop preload="none" />
      <audio ref={room} src="/room.m4a" loop preload="none" />
    </>
  );
}
