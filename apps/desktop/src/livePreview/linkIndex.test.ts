import { expect, test } from "vitest";
import resolution from "../../../../fixtures/links/resolution.json";
import type { BinderDto } from "../bindings";
import { fold, LinkIndex, targetsOf } from "./linkIndex";

interface Case {
  name: string;
  docs: string[];
  links: { link: string; resolves: string | null; ambiguous?: boolean }[];
}

test.each((resolution as Case[]).map((c) => [c.name, c] as const))(
  "parity with the core: %s",
  (_name, c) => {
    const index = new LinkIndex(c.docs);
    for (const link of c.links) {
      const got = index.resolve(link.link);
      const path = got ? index.pathAt(got.doc) : null;
      expect({ link: link.link, path, ambiguous: got?.ambiguous ?? false }).toEqual({
        link: link.link,
        path: link.resolves,
        ambiguous: link.ambiguous ?? false,
      });
    }
  },
);

test("fold matches case and Unicode form", () => {
  expect(fold("Straße")).toBe(fold("STRASSE"));
  expect(fold("é")).toBe(fold("é"));
});

test("targetsOf builds Project paths from the Binder tree and leaves the Trash out", () => {
  const tree: BinderDto = {
    manuscript: [
      {
        id: "p1",
        name: "Part 1",
        children: [{ id: "d1", name: "Chapter 1.md" }],
      },
    ],
    research: [
      { id: "i1", name: "map.PNG" },
      { id: "d2", name: "Paris.md" },
      { id: "x", name: "data.csv" },
    ],
    trash: [{ id: "d3", name: "Old.md" }],
    missing: [],
  };
  const t = targetsOf(tree);
  expect(t.docIds).toEqual(["d1", "d2"]);
  const hit = t.docs.resolve("Chapter 1");
  expect(hit && t.docs.pathAt(hit.doc)).toBe("Manuscript/Part 1/Chapter 1.md");
  expect(t.docs.resolve("Old")).toBeNull();
  expect(t.images.resolve("map.png")).not.toBeNull();
  expect(t.imagePaths).toEqual(["Research/map.PNG"]);
});
