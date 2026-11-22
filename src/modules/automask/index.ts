/**
 * Automask module: auto masks, shapes that follow an object you click on. This part holds the
 * module, its state, the native service and Settings.
 * @module automask
 */
export type {
  AutomaskApi,
  AutomaskService,
  AutomaskSettings,
  AutomaskStatus,
  AutomaskUi,
  FrameScore,
  MaskJobState,
  ProblemSpan,
} from "./automask.types";
/** Module definition, loaded by the app shell. */
export { automaskModule } from "./automask.module";
/** Handle for `require(automaskRef)` / `useModule(automaskRef)`. */
export { automaskRef } from "./automask.ref";
