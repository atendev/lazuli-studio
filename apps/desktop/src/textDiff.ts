import { ChangeSet } from "@codemirror/state";

/** The smallest single change that turns `from` into `to`. */
export function diffChange(from: string, to: string) {
  let start = 0;
  const max = Math.min(from.length, to.length);
  while (start < max && from.charCodeAt(start) === to.charCodeAt(start)) start++;
  let endFrom = from.length;
  let endTo = to.length;
  while (
    endFrom > start &&
    endTo > start &&
    from.charCodeAt(endFrom - 1) === to.charCodeAt(endTo - 1)
  ) {
    endFrom--;
    endTo--;
  }
  return { from: start, to: endFrom, insert: to.slice(start, endTo) };
}

/**
 * A `Merged` save result, moved onto the editor text that kept changing while the save ran.
 * `sent` turns `sentText` into the current text. The result applies to the current text and
 * leaves it equal to the merged text plus whatever was typed since.
 */
export function rebaseMerged(sentText: string, sent: ChangeSet, merged: string): ChangeSet {
  const toMerged = ChangeSet.of(diffChange(sentText, merged), sentText.length);
  return toMerged.map(sent);
}
