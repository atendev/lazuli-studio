import { invoke } from "@tauri-apps/api/core";

/** The native folder picker. Null when the writer cancels. */
export async function chooseFolder(title: string): Promise<string | null> {
  const picked = await invoke<string | null>("plugin:dialog|open", {
    options: { directory: true, multiple: false, title },
  });
  return typeof picked === "string" ? picked : null;
}

/** The native Save a copy dialog. Null when the writer cancels. */
export async function chooseSavePath(title: string, defaultName: string): Promise<string | null> {
  const picked = await invoke<string | null>("plugin:dialog|save", {
    options: { title, defaultPath: defaultName },
  });
  return typeof picked === "string" ? picked : null;
}
