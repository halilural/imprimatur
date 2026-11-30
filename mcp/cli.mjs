#!/usr/bin/env node
// Imprimatur's tools from the shell (#240), for agents that cannot call MCP: the same
// tools as mcp/server.mjs (callTool), on the same database; JSON on stdout.
//   node mcp/cli.mjs                       instructions and the tool list
//   node mcp/cli.mjs help <tool>           one tool's description and arguments
//   node mcp/cli.mjs <tool> --name value   flags (JSON for non-string arguments)
//   node mcp/cli.mjs <tool> '{"k":"v"}'    one JSON object; "-" reads it from stdin
// Exit 0 ok, 1 the tool failed, 2 a usage error.
import fs from "node:fs";
import { createRequire } from "node:module";
import { INSTRUCTIONS, TOOLS, callTool } from "./server.mjs";

const require = createRequire(import.meta.url);

/** argv after the tool name → its arguments object. @param {any} tool @param {string[]} argv */
function parseArgs(tool, argv) {
  if (argv[0] === "-") return JSON.parse(fs.readFileSync(0, "utf8"));
  if (argv[0]?.trimStart().startsWith("{")) return JSON.parse(argv[0]);
  const props = tool.inputSchema.properties ?? {};
  /** @type {Record<string, any>} */
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([^=]+)(?:=(.*))?$/s.exec(argv[i]);
    if (!m) throw new Error(`unexpected argument ${argv[i]}; use --name value`);
    const name = m[1];
    let v = m[2];
    if (v === undefined) v = argv[i + 1] !== undefined && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
    const type = props[name]?.type;
    // A string argument stays the text given ("#58", "123"); any other type is JSON.
    const text = type === "string" || (Array.isArray(type) && type.includes("string"));
    a[name] = text ? v : JSON.parse(v);
  }
  return a;
}

function main(argv) {
  const [name, ...rest] = argv;
  if (!name || name === "help" && !rest[0] || name === "--help") {
    const list = TOOLS.map((t) => `  ${t.name.padEnd(20)} ${t.description.split(/(?<=\.) /)[0]}`).join("\n");
    process.stdout.write(`${INSTRUCTIONS}\n\nUsage: node mcp/cli.mjs <tool> [--name value ... | '<json>' | -]\n       node mcp/cli.mjs help <tool>\n\nTools:\n${list}\n`);
    return 0;
  }
  const want = name === "help" ? rest[0] : name;
  const tool = TOOLS.find((t) => t.name === want);
  if (!tool) {
    process.stderr.write(`Error: unknown tool ${want}; run with no arguments for the list\n`);
    return 2;
  }
  if (name === "help") {
    process.stdout.write(JSON.stringify({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }, null, 2) + "\n");
    return 0;
  }
  let a;
  try {
    a = parseArgs(tool, rest);
  } catch (e) {
    process.stderr.write(`Error: ${/** @type {Error} */ (e).message}\n`);
    return 2;
  }
  if (a && typeof a === "object" && !a._session && process.env.IMPRIMATUR_SESSION) a._session = process.env.IMPRIMATUR_SESSION;
  let db;
  try {
    db = require("../vscode/db.js").openDb();
  } catch (e) {
    process.stderr.write(`Error: Imprimatur database could not open: ${/** @type {Error} */ (e).message}\n`);
    return 1;
  }
  try {
    process.stdout.write(JSON.stringify(callTool(db, name, a, { client: "cli" }), null, 2) + "\n");
    return 0;
  } catch (e) {
    process.stderr.write(`Error: ${/** @type {Error} */ (e).message}\n`);
    return 1;
  } finally {
    db.close();
  }
}

process.exitCode = main(process.argv.slice(2));
