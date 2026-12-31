/** Which clips' pictures stay the same from frame to frame, and what they are. */
import { mergeProps, type PictureDefinition, type TextMeasure } from "@/modules/element";
import {
  clipPlacement,
  type Clip,
  type ClipTransform,
  type ProjectFormat,
} from "@/modules/project";
import type { CachedPicture, EngineOptions, StillPicture } from "./engine.types";

/** An element's values, with a live patch over them. */
export function drawnProps(
  elements: EngineOptions["elements"],
  clip: Clip,
  format: ProjectFormat,
  override: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const saved = elements.resolve(clip, format);
  return override ? mergeProps(saved, override) : saved;
}

/** Where an element that paints itself lands, and how far past that it paints; null when it doesn't. */
export function placePicture(
  picture: PictureDefinition<Record<string, unknown>>,
  props: Record<string, unknown>,
  format: ProjectFormat,
  transform: ClipTransform,
  measure: TextMeasure,
) {
  if (!picture.size || !picture.draw) return null;
  const size = picture.size(props, { format, measure });
  const place = clipPlacement(format, size, transform, picture.fit);
  const scale = Math.max(place.width / size.width, place.height / size.height);
  return { size, place, overflow: (picture.overflow?.(props, { format, measure }) ?? 0) * scale };
}

/**
 * Tells one engine's still pictures. An element's is known by its own values, so what else changes its look counts too:
 * fonts, which a browser may load by script only when a letter of it is drawn, and what modules contribute.
 */
export class StillPictures {
  private fontLoads = 0;
  /** How many times a font wasn't there and another was drawn. */
  private missing = 0;
  private readonly onFonts = () => void this.fontLoads++;

  constructor(private readonly options: EngineOptions) {
    document.fonts.addEventListener("loadingdone", this.onFonts);
  }

  /** `EngineOptions.ensureFont`, noting when it says no. */
  readonly ensureFont: EngineOptions["ensureFont"] = (request) => {
    const ready = this.options.ensureFont(request);
    if (!ready) this.missing++;
    return ready;
  };

  /** A decoded image, which never changes: another file, or another frame of it, is another picture. */
  image(picture: CachedPicture, format: ProjectFormat, transform: ClipTransform): StillPicture {
    return {
      id: `image ${picture.id}`,
      place: clipPlacement(format, picture, transform),
      overflow: 0,
      final: () => true,
    };
  }

  /** The picture of an element that says it is `constant`; null for any other clip. */
  element(
    clip: Clip,
    format: ProjectFormat,
    transform: ClipTransform,
    override: Record<string, unknown> | undefined,
    measure: TextMeasure,
  ): StillPicture | null {
    const element = this.options.elements.get(clip.kind);
    const picture = element?.definition.picture;
    if (!element || !picture?.constant) return null;
    const props = drawnProps(this.options.elements, clip, format, override);
    if (!picture.constant(props)) return null;
    const placed = placePicture(picture, props, format, transform, measure);
    if (!placed) return null;
    // Its shared groups (transform, blend, space) come with its values, but only move it: `place` has what they do.
    const groups = new Set<string>(element.groups.map(({ key }) => key));
    const own = Object.fromEntries(Object.entries(props).filter(([key]) => !groups.has(key)));
    const { missing } = this;
    const around = `${this.fontLoads} ${this.options.surroundings?.() ?? 0}`;
    return {
      id: `${clip.kind} ${around} ${JSON.stringify(own)}`,
      place: placed.place,
      overflow: placed.overflow,
      // While any font loads, some letters may still be another's, and `loadingdone` waits for them all.
      final: () => this.missing === missing && document.fonts.status !== "loading",
    };
  }

  dispose(): void {
    document.fonts.removeEventListener("loadingdone", this.onFonts);
  }
}
