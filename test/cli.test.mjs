// Imprimatur's CLI (#240): the MCP tools from the shell, for agents without MCP.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

const CLI = new URL("../mcp/cli.mjs", import.meta.url).pathname;
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "imprimatur-240-")));
execFileSync("git", ["init", "-q"], { cwd: root });
const db = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "imprimatur-240-db-")), "i.db");

/** @param {string[]} args @param {string} [input] */
const cli = (args, input) => {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    cwd: root, input, encoding: "utf8",
    env: { ...process.env, IMPRIMATUR_DB: db, CLAUDE_PROJECT_DIR: "", IMPRIMATUR_SESSION: "" },
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

test("no arguments: the instructions and every tool", () => {
  const r = cli([]);
  assert.equal(r.code, 0);
  assert.match(r.out, /where_we_left_off/);
  assert.match(r.out, /record_add/);
});

test("help <tool>: its argument schema", () => {
  const r = cli(["help", "record_add"]);
  assert.equal(r.code, 0);
  assert.deepEqual(JSON.parse(r.out).inputSchema.required, ["task", "kind", "title"]);
});

test("flags, a JSON argument and stdin all write; task_get reads them back", () => {
  assert.equal(cli(["record_add", "--task", "#7", "--kind", "note", "--title", "123", "--pointer"]).code, 0);
  assert.equal(cli(["record_add", JSON.stringify({ task: "#7", kind: "todo", title: "from json" })]).code, 0);
  assert.equal(cli(["record_add", "-"], JSON.stringify({ task: "#7", kind: "decision", title: "from stdin" })).code, 0);
  const r = cli(["task_get", "--key", "#7"]);
  assert.equal(r.code, 0, r.err);
  const titles = JSON.parse(r.out).records.map((/** @type {any} */ x) => x.title);
  assert.deepEqual(titles.sort(), ["123", "from json", "from stdin"]);
});

test("a missing required argument exits 1; an unknown tool exits 2", () => {
  const miss = cli(["record_add", "--task", "#7"]);
  assert.equal(miss.code, 1);
  assert.match(miss.err, /kind is required/);
  assert.equal(cli(["nope"]).code, 2);
});
