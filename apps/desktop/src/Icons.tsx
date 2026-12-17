import type { RowKind } from "./binderModel";

const PATHS = {
  book: "M4 19V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM6 21h13",
  folder: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  "folder-open":
    "M3 18V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v2M3 18l2.5-8H22l-2.5 8a2 2 0 0 1-2 1.5H5a2 2 0 0 1-2-1.5",
  "file-text": "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6",
  library: "M4 4v16M9 4v16M14 6l4-1 3 14-4 1z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  image:
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 8.5v.01M21 15l-5-5L5 21",
  file: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5",
  "file-question":
    "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M10 13a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.5M12 19v.01",
  chevron: "M9 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  alert: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5M12 16v.01",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8v.01",
} as const;

export type IconName = keyof typeof PATHS;

/** A Lucide-style outline icon, 1.5px stroke, drawn inline so the app has no icon dependency. */
export function Icon({ name, size = 14 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon={name}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The icon for a Binder row. */
export function ItemIcon({ kind, open }: { kind: RowKind; open?: boolean }) {
  const name: IconName =
    kind === "folder"
      ? open
        ? "folder-open"
        : "folder"
      : kind === "document"
        ? "file-text"
        : kind === "image"
          ? "image"
          : kind === "pdf"
            ? "file"
            : "file-question";
  return <Icon name={name} />;
}
