// Deterministic 10k-word chapter built from the fidelity sample's syntax plus filler prose.
import { readFileSync, writeFileSync } from "node:fs";
const fid = readFileSync("sample/fidelity.md", "utf8");
const front = fid.split("\n---\n")[0] + "\n---\n";
const sents = [
  "The road ran east between salt pans that shone like cracked glass.",
  "Mara counted her steps because counting kept the other thoughts quiet.",
  "Venn spoke rarely, and when he did it was about weather or rope.",
  "By noon the wind had dropped and the gulls had gone inland.",
  "She remembered the lamp in the window and the way the flame leaned.",
  "Nobody on the road asked where they were going, which suited them both.",
  "A cart passed, loaded with barrels that smelled of vinegar and tar.",
  "The driver nodded once and looked at the horizon instead of their faces.",
  "At the crossing there was a shrine with a cup of rainwater and three dead moths.",
  "Venn drank first, then handed her the cup without a word.",
];
const extras = [
  "She thought of [[Harbour Town|the harbour]] and then stopped thinking of it.",
  "The ==salt wind== found every gap in her coat.",
  "He tied the knot with *practised* hands, __twice__, then checked it.",
  "A name came back to her: **Tamsin**, who had left first.[^2]",
  "%%Check whether the lamp is introduced in chapter 1.%%",
  "Nothing about the road was *safe*, but it was **known**.",
];
let out = front + "\n# The Salt Road\n\n";
let words = 0, i = 0, sec = 1;
while (words < 10100) {
  if (i % 40 === 0) out += `\n## Section ${sec++}\n\n`;
  let p = "";
  for (let k = 0; k < 5; k++) p += sents[(i + k * 3) % sents.length] + (k === 2 ? " " + extras[i % extras.length] + " " : " ");
  out += p.trim() + (i % 17 === 5 ? " ^p" + i : "") + "\n\n";
  words += p.split(/\s+/).length; i++;
}
out += "[^1]: Venn is first named in [[Chapter 1]].\n[^2]: Tamsin appears in [[Chapter 2]].\n";
writeFileSync("sample/chapter-10k.md", out);
console.log("words", out.split(/\s+/).length);
