import { invoke } from "@tauri-apps/api/core";

/** The native folder picker. Null when the writer cancels. */
export async function chooseFolder(title: string): Promise<string | null> {
  const picked = await invoke<string | null>("plugin:dialog|open", {
    options: { directory: true, multiple: false, title },
  });
  return typeof picked === "string" ? picked : null;
}
