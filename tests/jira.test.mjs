// Runs jira.js against a stand-in `curl`, through the real shell script. Run: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "jira-lens-"));
writeFileSync(join(dir, "curl"), `#!/bin/sh\ncat > /dev/null\nprintf '%s\\0' "$@" > "${dir}/args"\n[ -z "$FAKE_EXIT" ] || exit "$FAKE_EXIT"\nprintf '%s\\n%s' "$FAKE_BODY" "$FAKE_STATUS"\n`, { mode: 0o755 });

let answer = {};
globalThis.fakeHerdr = {
  home: () => dir,
  readTextFile: async () => JSON.stringify({ site: "https://x.atlassian.net", email: "a@b.c", favorites: [{ id: "2", name: "Bob" }, { name: "No id" }, { id: "1", name: "Ann" }] }),
  exec: async (cmd, args) => {
    const r = spawnSync(cmd, args, { encoding: "utf8", env: { PATH: `${dir}:${process.env.PATH}`, JIRA_LENS_TOKEN: "s3cret",
      FAKE_BODY: answer.body ? JSON.stringify(answer.body) : "", FAKE_STATUS: String(answer.status ?? 200), FAKE_EXIT: answer.exit ?? "" } });
    return { code: r.status, stdout: r.stdout, stderr: r.stderr };
  },
};
registerHooks({ resolve: (s, c, next) => s === "herdr"
  ? { url: "data:text/javascript,export const { home, readTextFile, exec } = globalThis.fakeHerdr;", shortCircuit: true } : next(s, c) });
const jira = await import("../mods/jira-lens/jira.js");

const sent = () => {
  const a = readFileSync(join(dir, "args"), "utf8").split("\0").slice(0, -1);
  const at = a.indexOf("--data-raw");
  return { args: a, method: a[a.indexOf("-X") + 1], url: a.at(-1), body: at < 0 ? null : JSON.parse(a[at + 1]) };
};

test("a comment survives the shell and becomes paragraphs", async () => {
  answer = { status: 201, body: { id: "1" } };
  await jira.comment("ab-1", `it's "$HOME" \`x\`\nline 2\n\n@next`);
  const s = sent();
  assert.equal(s.method, "POST");
  assert.equal(s.url, "https://x.atlassian.net/rest/api/3/issue/AB-1/comment");
  assert.deepEqual(s.body, { body: { type: "doc", version: 1, content: [
    { type: "paragraph", content: [{ type: "text", text: `it's "$HOME" \`x\`` }, { type: "hardBreak" }, { type: "text", text: "line 2" }] },
    { type: "paragraph", content: [{ type: "text", text: "@next" }] },
  ] } });
  assert.ok(!s.args.join(" ").includes("s3cret"), "token stays out of argv");
});

test("an internal note is marked internal", async () => {
  answer = { status: 201, body: {} };
  await jira.comment("AB-1", "x", { internal: true });
  assert.deepEqual(sent().body.properties, [{ key: "sd.public.comment", value: { internal: true } }]);
});

test("transitions list the fields Jira insists on", async () => {
  answer = { body: { transitions: [{ id: "9", name: "Close", to: { name: "Closed", statusCategory: { key: "done" } }, fields: {
    resolution: { required: true, name: "Resolution", schema: { type: "resolution" }, allowedValues: [{ id: "1", name: "Fixed" }] },
    versions: { required: true, name: "Versions", schema: { type: "array" }, allowedValues: [{ id: "2", name: "v2" }] },
    defaulted: { required: true, hasDefaultValue: true }, optional: { required: false } } }] } };
  const [x] = await jira.transitions("AB-1");
  assert.equal(sent().body, null);
  assert.deepEqual(x.needs, [{ id: "resolution", name: "Resolution", options: [{ id: "1", name: "Fixed" }] }, { id: "versions", name: "Versions", options: null }]);
});

test("moving and assigning accept Jira's empty 204", async () => {
  answer = { status: 204 };
  await jira.transition("AB-1", "9", { resolution: { id: "1" } });
  assert.deepEqual(sent().body, { transition: { id: "9" }, fields: { resolution: { id: "1" } } });
  await jira.assign("AB-1", "acc");
  assert.equal(sent().method, "PUT");
  assert.deepEqual(sent().body, { accountId: "acc" });
});

test("favorites come from the config by name, without unusable entries", async () => {
  assert.deepEqual(await jira.favorites(), [{ id: "1", name: "Ann" }, { id: "2", name: "Bob" }]);
});

test("failures use Jira's words, and a lost answer says it may have been saved", async () => {
  answer = { status: 400, body: { errorMessages: [], errors: { assignee: "User cannot be assigned." } } };
  await assert.rejects(jira.assign("AB-1", "acc"), /User cannot be assigned/);
  answer = { exit: "28" };
  await assert.rejects(jira.comment("AB-1", "x"), /may or may not have been saved/);
});
