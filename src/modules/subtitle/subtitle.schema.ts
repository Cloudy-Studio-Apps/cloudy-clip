import { z } from "zod";
import { subtitleConfig } from "./subtitle.config";

/** A subtitle preset id. */
export const subtitlePresetId = z.enum(["classic", "punchy", "intense", "whisper"]);

/** A style's name: 1 to `subtitleConfig.names.styleLength` characters. */
export const styleName = z.string().trim().min(1).max(subtitleConfig.names.styleLength);
