import { trackValue, type KeyEase, type KeyTrack } from "@/modules/project";
import { pathConfig } from "../path.config";

/**
 * A trip's curve as an SVG `d`: time left to right, the place on the path bottom to top. From `lands`
 * (0 to 1) on, how far it is from the end is drawn `bump` times larger.
 */
export function choiceDrawing(ease: KeyEase, lands: number): string {
  const { width, height, rise, samples, bump } = pathConfig.section.choice;
  const track: KeyTrack = {
    blend: "number",
    keys: [
      { id: "leaves", t: 0, value: 0, ease },
      { id: "arrives", t: samples, value: 1 },
    ],
  };
  const points = Array.from({ length: samples + 1 }, (_, i) => {
    const real = Number(trackValue(track, i));
    const place = i / samples < lands ? real : 1 + (real - 1) * bump;
    return `${(i / samples) * width} ${height - place * rise}`;
  });
  return `M${points.join("L")}`;
}
