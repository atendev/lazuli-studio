/**
 * The note encoding of `docs/markdown-dialect.md`, "Text inside a note". Obsidian ends a `%%` comment at
 * the first `%%` and has no escape, so a note is written so that its body never holds two `%` side by side
 * and never touches a delimiter with a `%`. A Comment typed in the editor can then never end early.
 */

/** The body written between the `%%` delimiters for `note`. */
export function encodeNote(note: string): string {
  let body = note.replace(/\\+(?=%)/g, (run) => run + run);
  body = body.replace(/%(?=%)/g, "%\\");
  if (/^ *%/.test(note)) body = ` ${body}`;
  if (/% *$/.test(note)) body = `${body} `;
  return body;
}

/** The note a written body stands for. Runs that Lazuli never writes are shown as they are. */
export function decodeNote(body: string): string {
  let text = body;
  if (/^ +%/.test(text)) text = text.slice(1);
  if (/% +$/.test(text)) text = text.slice(0, -1);
  return text.replace(/\\+(?=%)/g, (run, offset: number) => {
    if (run.length === 1 && text[offset - 1] === "%") return "";
    if (run.length % 2 === 0) return run.slice(run.length / 2);
    return run;
  });
}

/** An Annotation as written: `%%note%%`, or `%%🔴 note%%` with a Palette emoji added before encoding. */
export function annotationMarkup(note: string, colour?: string): string {
  return `%%${encodeNote(colour ? `${colour} ${note}` : note)}%%`;
}
