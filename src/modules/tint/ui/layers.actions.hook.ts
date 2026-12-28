import { useMemo } from "react";
import { useKernel } from "@/core";
import { group, setGroup, ungroup } from "../tint.group.commands";
import { addCorrection, moveLayer, removeNodes, setCorrection } from "../tint.node.commands";
import { selectNode } from "../tint.view.commands";
import type { GradeTarget } from "../tint.types";
import type { LayerActions } from "./ui.types";

/** The layer list's actions on a grade, through the command bus. A refusal is shown to the user. */
export function useLayerActions(target: GradeTarget): LayerActions {
  const { bus } = useKernel();
  return useMemo(() => {
    return {
      async add(at) {
        const result = await bus.run(addCorrection, { target, at });
        if (result.ok) void bus.run(selectNode, { nodeId: result.value.nodeId });
      },
      async group(nodeIds, kind) {
        const result = await bus.run(group, { target, nodeIds, kind });
        if (result.ok) void bus.run(selectNode, { nodeId: result.value.joinId });
      },
      ungroup: (joinId) => void bus.run(ungroup, { target, joinId }),
      changeGroup: async (joinId, patch) => (await bus.run(setGroup, { target, joinId, patch })).ok,
      change: async (nodeId, patch) => (await bus.run(setCorrection, { target, nodeId, patch })).ok,
      remove: (nodeId) => void bus.run(removeNodes, { target, nodeIds: [nodeId] }),
      move: (nodeId, to) => void bus.run(moveLayer, { target, nodeId, to }),
    };
  }, [bus, target]);
}
