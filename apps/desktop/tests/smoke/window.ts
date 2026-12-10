import assert from "node:assert/strict";
import { browser } from "@wdio/globals";

describe("the built app", () => {
  it("opens a window titled Lazuli", async () => {
    assert.equal(await browser.getTitle(), "Lazuli");
  });
});
