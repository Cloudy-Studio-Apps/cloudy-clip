import {
  createKernel,
  createLogger,
  createMcpBridge,
  createTauriMcpTransport,
  notify,
  type Kernel,
  type AnyModuleDefinition,
} from "@/core";
import { animationModule } from "@/modules/animation";
import { automaskModule } from "@/modules/automask";
import { audioModule } from "@/modules/audio";
import { collabModule } from "@/modules/collab";
import { compositionModule } from "@/modules/composition";
import { elementModule } from "@/modules/element";
import { exportModule } from "@/modules/export";
import { fontsModule } from "@/modules/fonts";
import { inspectorModule } from "@/modules/inspector";
import { junctionModule } from "@/modules/junction";
import { keyframeModule } from "@/modules/keyframe";
import { kineticModule } from "@/modules/kinetic";
import { mediaModule } from "@/modules/media";
import { previewModule } from "@/modules/preview";
import { projectModule } from "@/modules/project";
import { settingsModule } from "@/modules/settings";
import { markerModule } from "@/modules/marker";
import { maskModule } from "@/modules/mask";
import { motionModule } from "@/modules/motion";
import { pathModule } from "@/modules/path";
import { solidModule } from "@/modules/solid";
import { soundModule } from "@/modules/sound";
import { spaceModule } from "@/modules/space";
import { speedModule } from "@/modules/speed";
import { stickerModule } from "@/modules/sticker";
import { storageModule } from "@/modules/storage";
import { subtitleModule } from "@/modules/subtitle";
import { textModule } from "@/modules/text";
import { themeModule } from "@/modules/theme";
import { tintModule } from "@/modules/tint";
import { timelineModule } from "@/modules/timeline";
import { transformModule } from "@/modules/transform";
import { transitionModule } from "@/modules/transition";
import { workspaceModule } from "@/modules/workspace";

const log = createLogger("app");

/** Built-in modules, in any order: the kernel orders them by their dependencies. */
const MODULES: AnyModuleDefinition[] = [
  settingsModule,
  storageModule,
  themeModule,
  projectModule,
  animationModule,
  elementModule,
  junctionModule,
  fontsModule,
  mediaModule,
  timelineModule,
  previewModule,
  compositionModule,
  inspectorModule,
  transformModule,
  spaceModule,
  textModule,
  transitionModule,
  stickerModule,
  solidModule,
  audioModule,
  speedModule,
  keyframeModule,
  motionModule,
  kineticModule,
  pathModule,
  maskModule,
  automaskModule,
  markerModule,
  subtitleModule,
  collabModule,
  tintModule,
  soundModule,
  exportModule,
  workspaceModule,
];

/**
 * Starts the editor: creates the kernel, loads modules, surfaces command results to the user,
 * and connects the MCP bridge so agents can drive the editor.
 */
export async function bootstrap(): Promise<Kernel> {
  const kernel = await createKernel();

  const statuses = await kernel.modules.loadAll(MODULES);
  for (const module of MODULES) {
    const status = statuses[module.ref.id];
    if (status === "failed") notify("error", `${module.name} failed to load; see the logs.`);
    if (status === "skipped") {
      notify("error", `${module.name} was skipped: a module it needs did not load.`);
    }
  }

  kernel.bus.onExecuted(({ origin, actor, result, commandId }) => {
    const command = kernel.bus.get(commandId);
    if (!result.ok) {
      if (origin === "user") notify("error", result.error.message);
    } else if (origin === "agent" && command?.undoable) {
      // Tell the user what an agent changed. It can be undone like any edit.
      notify("info", `${kernel.history.nameOf(actor)}: ${command.label}`);
    }
  });

  const bridge = createMcpBridge({
    registry: kernel.mcp,
    transport: createTauriMcpTransport(),
    bus: kernel.bus,
    history: kernel.history,
    modules: kernel.modules,
  });
  bridge.start().catch((error: unknown) => log.error("MCP bridge failed to start", error));

  return kernel;
}
