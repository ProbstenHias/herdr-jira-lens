import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeSeen } from "../mods/jira-lens/seen.js";

test("tickets stay after they leave the screen, and don't move", () => {
  assert.deepEqual(mergeSeen(["A-1", "B-1"], []), ["A-1", "B-1"]);
  assert.deepEqual(mergeSeen(["A-1", "B-1"], ["B-1", "C-1"]), ["C-1", "A-1", "B-1"]);
});

test("past the limit, tickets off screen go first and the result settles", () => {
  const next = mergeSeen(["A-1", "B-1", "C-1"], ["C-1", "D-1"], 3);
  assert.deepEqual(next, ["D-1", "A-1", "C-1"]);
  assert.deepEqual(mergeSeen(next, ["C-1", "D-1"], 3), next);
});
