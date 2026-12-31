import type { PlaybackClock } from "@/modules/preview";
import type { PartPlayer } from "./motion.types";

/**
 * Plays a stretch of the user's preview once and leaves the playhead at its `rest`. A press anywhere, a
 * seek or a pause ends it where it is. While the user is playing it does nothing, and with reduced
 * motion it only plays what was `asked` for.
 */
export function createPartPlayer(playback: PlaybackClock): PartPlayer {
  let end: (() => void) | null = null;
  return {
    stop: () => end?.(),
    play({ from, to, rest }, asked = false) {
      // With reduced motion only what the user pressed Play on moves.
      if (!asked && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      end?.();
      if (playback.isPlaying() || to <= from) return;
      playback.seek(from);
      playback.play();
      if (!playback.isPlaying()) return;
      let last = from;
      const stops: (() => void)[] = [];
      const finish = () => {
        end = null;
        for (const stop of stops) stop();
        playback.pause();
      };
      const arrive = () => {
        finish();
        playback.seek(rest);
      };
      end = finish;
      window.addEventListener("pointerdown", finish, true);
      stops.push(
        () => window.removeEventListener("pointerdown", finish, true),
        // The end of the timeline stops the clock by itself.
        playback.onPlayingChange(() => (playback.getTime() >= to ? arrive() : finish())),
        playback.onSeek(finish),
        playback.onTime((time) => {
          // The user's loop region ends before the part does: it went round. A first tick can be a little
          // before the start, so not just any step back.
          const loop = playback.getLoop();
          const wentRound = loop !== null && last - time > (loop.to - loop.from) / 2;
          if (time >= to || wentRound) arrive();
          last = time;
        }),
      );
    },
  };
}
