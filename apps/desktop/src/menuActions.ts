import type { MenuActionDto } from "./bindings";

/**
 * Who runs each menu action the shell sends the page. A `Record` over every action, so a new
 * action in the shell fails the type check until a window handles it.
 */
export const MENU_ACTION_OWNER = {
  save: "project",
  undo: "project",
  redo: "project",
  find: "project",
  replace: "project",
  rename: "project",
  move_to_trash: "project",
  empty_trash: "project",
  new_document: "project",
  new_folder: "project",
  focus_mode: "project",
  hide_binder: "app",
} as const satisfies Record<MenuActionDto, "project" | "app">;

export type ProjectAction = {
  [K in MenuActionDto]: (typeof MENU_ACTION_OWNER)[K] extends "project" ? K : never;
}[MenuActionDto];
