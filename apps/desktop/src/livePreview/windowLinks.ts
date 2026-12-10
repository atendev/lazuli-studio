import { convertFileSrc } from "@tauri-apps/api/core";
import type { BinderDto, NodeDto } from "../bindings";
import { joinPath } from "../names";
import { ProjectLinks } from "./projectLinks";

/** The Folders that hold the node `id`, outermost first, so a link that opens it can show it in the Binder. */
export function ancestorFolderIds(tree: BinderDto, id: string): string[] {
  const walk = (nodes: NodeDto[], trail: string[]): string[] | null => {
    for (const node of nodes) {
      if (node.id === id) return trail;
      const inner = walk(node.children ?? [], [...trail, node.id]);
      if (inner) return inner;
    }
    return null;
  };
  return walk(tree.manuscript, []) ?? walk(tree.research, []) ?? [];
}

/** The window's `ProjectLinks`: images load from the Project folder through the Tauri asset protocol. */
export function createProjectLinks(projectRoot: string): ProjectLinks {
  return new ProjectLinks((path) => convertFileSrc(joinPath(projectRoot, path)));
}
