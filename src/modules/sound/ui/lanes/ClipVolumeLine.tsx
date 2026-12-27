import { useRef } from "react";
import { useStore } from "zustand";
import { notify, useKernel, useModule } from "@/core";
import { KeyDiamond, keyframeRef, moveKeys, setKey, setKeyValues } from "@/modules/keyframe";
import { formatDb, projectRef, type Clip, bends, KEY_PATHS } from "@/modules/project";
import { pxToTime, timelineRef, timeToPx, useTimelineScope } from "@/modules/timeline";
import { cn } from "@/ui";
import { levelTop, linePoints, lineKeys, movedLine, polylineOf } from "../../logic/clipline";
import { soundRef } from "../../sound.ref";
import type { LineKey, LinePoint } from "../../sound.line.types";
import { startLineGesture } from "./clipline.gesture";

/**
 * Over a clip of an audio track: the clip's `sound.volumeDb` as a line (flat at the static level
 * when it has no keys), with a diamond for each key. Drag a diamond to move the key in time and
 * level; double-click the line to add a key where it is; a selected diamond takes Delete (see
 * `ClipLineKeys`). Everything goes through `keyframe`'s commands, one per gesture. An unkeyed line
 * shows only on a selected or hovered clip, so a plain clip stays plain. While the track's own
 * line is in front (`lineView`, on the Sound page only), it shows faintly and takes no pointer. Its box carries
 * `data-clipline-area`, so Draw volume maps a stroke onto it.
 */
export function ClipVolumeLine({ clip, selected }: { clip: Clip; selected: boolean }) {
  const { bus } = useKernel();
  const kind = useStore(useModule(projectRef).store.api, (s) => s.tracks[clip.trackId]?.kind);
  const pxPerSecond = useStore(useModule(timelineRef).view, (s) => s.pxPerSecond);
  const timeline = useModule(timelineRef);
  const { view } = useModule(keyframeRef);
  const picked = useStore(
    view,
    (s) =>
      s.selection.find((ref) => ref.ownerId === clip.id && ref.path === KEY_PATHS.volume)?.keyId,
  );
  // The track's own line in front (on the Sound page): this one shows faintly and takes no pointer.
  const sound = useModule(soundRef);
  const scope = useTimelineScope();
  const behind =
    useStore(sound.view, (s) => s.lineView[clip.trackId] ?? false) && scope === "sound";
  const area = useRef<HTMLDivElement>(null);
  const lines = useRef<(SVGPolylineElement | null)[]>([]);
  const diamonds = useRef(new Map<string, HTMLDivElement>());
  if (kind !== "audio") return null;

  const track = clip.animation?.[KEY_PATHS.volume];
  const width = Math.max(1, timeToPx(clip.duration, pxPerSecond));
  const points = linePoints(clip, track, width, pxPerSecond);
  const keys = lineKeys(clip, track, pxPerSecond);
  const keyed = keys.length > 0;
  const ease = (keyId: string) => {
    const key = track?.keys.find((k) => k.id === keyId);
    return key !== undefined && bends(key);
  };

  // A drag writes the line and the diamond with `style` and attributes only (rule 24).
  const show = (key: LineKey, to: LinePoint) => {
    const polyline = polylineOf(movedLine(points, key, to));
    for (const line of lines.current) line?.setAttribute("points", polyline);
    const element = diamonds.current.get(key.keyId);
    if (element) {
      element.style.left = `${to.x}px`;
      element.style.top = `${levelTop(to.db)}%`;
    }
  };
  const press = (key: LineKey, down: PointerEvent) => {
    sound.view.setState({ linePoint: null });
    view.setState({
      selection: [{ ownerId: clip.id, path: KEY_PATHS.volume, keyId: key.keyId }],
      focused: true,
    });
    timeline.selectClip(clip.id);
    if (!area.current) return;
    const ref = { ownerId: clip.id, path: KEY_PATHS.volume, keyId: key.keyId };
    startLineGesture({
      down,
      area: area.current,
      from: key,
      width,
      onMove: (to) => show(key, to),
      onEnd(to) {
        if (!to || (to.x === key.x && to.db === key.db)) return show(key, key);
        const delta = pxToTime(to.x - key.x, pxPerSecond);
        const run =
          delta !== 0
            ? bus.run(moveKeys, { keys: [{ ...ref, value: to.db }], delta })
            : bus.run(setKeyValues, { keys: [{ ...ref, value: to.db }] });
        void run.then((result) => {
          if (result.ok) return;
          notify("error", result.error.message);
          show(key, key);
        });
      },
    });
  };
  const add = (clientX: number) => {
    if (!area.current) return;
    const at =
      clip.start + pxToTime(clientX - area.current.getBoundingClientRect().left, pxPerSecond);
    void bus.run(setKey, { ownerId: clip.id, path: KEY_PATHS.volume, at }).then((result) => {
      if (!result.ok) notify("error", result.error.message);
    });
  };

  const polyline = polylineOf(points);
  return (
    <div
      ref={area}
      data-clipline-area={clip.id}
      className={cn(
        "absolute inset-x-0 bottom-1 top-6",
        behind
          ? cn("**:pointer-events-none!", keyed || selected ? "opacity-30" : "opacity-0")
          : !keyed && !selected && "opacity-0 group-hover:opacity-100",
      )}
    >
      <svg
        viewBox={`0 0 ${width} 100`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        <polyline
          ref={(element) => void (lines.current[0] = element)}
          points={polyline}
          vectorEffect="non-scaling-stroke"
          className="fill-none stroke-on"
          strokeWidth={1.5}
        />
        <polyline
          ref={(element) => void (lines.current[1] = element)}
          points={polyline}
          vectorEffect="non-scaling-stroke"
          className={cn(
            "fill-none stroke-transparent",
            // Hidden until the clip is hovered or selected, it can't be hit before then.
            keyed || selected
              ? "[pointer-events:stroke]"
              : "[pointer-events:none] group-hover:[pointer-events:stroke]",
          )}
          strokeWidth={9}
          onDoubleClick={(e) => {
            e.stopPropagation();
            add(e.clientX);
          }}
        />
      </svg>
      {keys.map((key) => (
        <div
          key={key.keyId}
          ref={(element) => {
            if (element) diamonds.current.set(key.keyId, element);
            else diamonds.current.delete(key.keyId);
          }}
          data-clipline-point
          className="pointer-events-auto absolute size-0"
          style={{ left: key.x, top: `${levelTop(key.db)}%` }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.stopPropagation();
            press(key, e.nativeEvent);
          }}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <KeyDiamond
            x={0}
            y={0}
            selected={picked === key.keyId}
            eased={ease(key.keyId)}
            title={`${formatDb(key.db)} dB`}
          />
        </div>
      ))}
    </div>
  );
}
