import type { ParentDto } from "./bindings";

/** The two hooks around every Binder action: the flush before it, and what to do when anything fails. */
export type Guard = {
  /** Rejects when the open Document could not be saved. */
  before: () => Promise<void>;
  /** `action` is the label for the Action failed dialog, when the action has one. */
  onFailure: (error: unknown, action?: string) => void;
};

/** Runs one Binder action: the flush hook first, and nothing happens when it rejects. */
export async function guarded(
  { before, onFailure }: Guard,
  run: () => Promise<unknown>,
  action?: string,
) {
  try {
    await before();
    await run();
  } catch (error) {
    onFailure(error, action);
  }
}

/** Creates an Item, opens its parent Folder and selects it. */
export async function createAndReveal(
  create: (parent: ParentDto, index: number | null, kind: "document" | "folder") => Promise<string>,
  reveal: { expand: (folder: string) => void; select: (id: string) => void },
  parent: ParentDto,
  kind: "document" | "folder",
  index: number | null,
) {
  const id = await create(parent, index, kind);
  if ("item" in parent && parent.item) reveal.expand(parent.item);
  reveal.select(id);
}
