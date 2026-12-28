import { trackValue, type KeyEase, type KeyTrack } from "@/modules/project";
import { pathConfig } from "../path.config";

/** A trip's curve as an SVG `d`: time left to right, the place on the path bottom to top. */
export function choiceDrawing(ease: KeyEase): string {
  const { width, height, rise, samples } = pathConfig.section.choice;
  const track: KeyTrack = {
    blend: "number",
    keys: [
      { id: "leaves", t: 0, value: 0, ease },
      { id: "arrives", t: samples * 1000, value: 1 },
    ],
  };
  const points = Array.from({ length: samples + 1 }, (_, i) => {
    const place = Number(trackValue(track, i * 1000));
    return `${(i / samples) * width} ${height - place * rise}`;
  });
  return `M${points.join("L")}`;
}
