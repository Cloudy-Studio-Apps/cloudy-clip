/** The ready-made starts and ends. */
import { faded } from "@/modules/motion";
import { edgePreset } from "./options";
import { kineticConfig } from "../kinetic.config";

const { typewriter, rise, reveal, slide, pop, drop, spin, zoom, tracking } = kineticConfig.edges;

/** The starts and ends, in the order they are offered. */
export const edgePresets = [
  edgePreset("typewriter", {
    name: "Typewriter",
    by: "letter",
    order: "forward",
    endOrder: "backward",
    ease: "linear",
    cursor: true,
    channels: [faded(typewriter.shown)],
  }),
  edgePreset("fade", {
    name: "Fade",
    by: "letter",
    order: "forward",
    ease: "ease",
    channels: [faded()],
  }),
  edgePreset("rise", {
    name: "Rise",
    by: "word",
    order: "forward",
    ease: "snap",
    channels: [{ field: "y", away: rise.y }, faded()],
  }),
  edgePreset("reveal", {
    name: "Reveal",
    by: "word",
    order: "forward",
    ease: "snap",
    reveal: true,
    channels: [{ field: "y", away: reveal.y }],
  }),
  edgePreset("slide", {
    name: "Slide",
    by: "letter",
    order: "forward",
    ease: "snap",
    channels: [{ field: "x", away: slide.x }, faded()],
  }),
  edgePreset("pop", {
    name: "Pop",
    by: "letter",
    order: "forward",
    ease: "overshoot",
    channels: [{ field: "scale", away: pop.scale }, faded(pop.shown)],
  }),
  edgePreset("drop", {
    name: "Drop",
    by: "letter",
    order: "forward",
    ease: "bounce",
    channels: [{ field: "y", away: drop.y }, faded(drop.shown)],
  }),
  edgePreset("spin", {
    name: "Spin",
    by: "letter",
    order: "forward",
    ease: "snap",
    channels: [
      { field: "rotation", away: spin.rotation },
      { field: "scale", away: spin.scale },
      faded(spin.shown),
    ],
  }),
  edgePreset("zoom", {
    name: "Zoom",
    by: "word",
    order: "forward",
    ease: "snap",
    channels: [{ field: "scale", away: zoom.scale }, faded()],
  }),
  edgePreset("tracking", {
    name: "Tracking",
    by: "letter",
    order: "forward",
    ease: "snap",
    channels: [{ field: "spread", away: tracking.spread }, faded()],
  }),
];
