const BLOCKED_CHARS = ["\\", "/", ":", "*", "?", '"', "<", ">", "|", "[", "]", "#", "^"];
const DEVICE_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Why a Project name cannot be used, or null when it can. The rules are the blocked names in
 * docs/project-format.md that apply to a Project folder. An empty name is not an error, only unusable.
 */
export function blockedNameReason(name: string): string | null {
  const bad = BLOCKED_CHARS.find((ch) => name.includes(ch));
  if (bad) {
    return `A name can't contain ${bad} so choose another.`;
  }
  if (name.startsWith(".")) {
    return "A name can't start with a dot so choose another.";
  }
  if (name.endsWith(" ") || name.endsWith(".")) {
    return "A name can't end with a space or a period so choose another.";
  }
  const stem = name.split(".")[0] ?? "";
  if (DEVICE_NAME.test(stem)) {
    return `${stem} is reserved by Windows so choose another name.`;
  }
  return null;
}

/** True when the name is non-blank and passes every rule. */
export function isUsableName(name: string): boolean {
  return name.trim().length > 0 && blockedNameReason(name) === null;
}

/** `parent` and `name` joined with the separator the parent already uses. */
export function joinPath(parent: string, name: string): string {
  const sep = parent.includes("\\") && !parent.includes("/") ? "\\" : "/";
  return parent.endsWith(sep) ? `${parent}${name}` : `${parent}${sep}${name}`;
}
