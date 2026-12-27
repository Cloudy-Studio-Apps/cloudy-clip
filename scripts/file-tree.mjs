// Writes the file tree in each README ("## File tree"): every code file with what it holds, taken from
// its own comments. A file's line is its header comment, or the TSDoc of its main export.
//   pnpm docs:tree           rewrite the trees
//   pnpm docs:tree --check   fail when one is out of date (part of `pnpm lint`)
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import ts from "typescript";

const START = "<!-- file-tree:start (pnpm docs:tree) -->";
const END = "<!-- file-tree:end -->";
const MAX_TEXT = 150;
const MAX_NAMES = 8;

/** Folders whose README holds the tree of everything under them. */
const ROOTS = [
  "src/app",
  "src/core",
  "src/ui",
  ...readdirSync("src/modules").map((name) => `src/modules/${name}`),
  "src-tauri/src",
];

/** What a file is when no comment in it says so. */
const BY_NAME = [
  [/^index\.tsx?$/, "What this folder exports."],
  [/\.module\.ts$/, "Wires the module: what it needs, registers and contributes."],
  [/\.ref\.ts$/, "The module's typed handle."],
  [/\.commands?\.ts$/, "Commands."],
  [/\.mcp\.ts$/, "MCP tools."],
];

const byName = (name) => BY_NAME.find(([pattern]) => pattern.test(name))?.[1] ?? "";

const cut = (text, max) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

/** The first sentence of a comment, in one line. */
function sentence(comment) {
  const text = comment
    .replace(/^\s*(\/\*\*?|\*\/|\/\/[/!]?|\*(?!\/))\s?/gm, "")
    .replace(/\*\/\s*$/, "")
    .replace(/\{@link\s+([^}]+)\}/g, "$1")
    .split(/\n\s*\n|\n\s*@/)[0]
    .replace(/\s+/g, " ")
    .trim();
  return cut(/^.*?[.!?](?=\s+[A-Z`(]|$)/.exec(text)?.[0] ?? text, MAX_TEXT);
}

const list = (names) =>
  names.slice(0, MAX_NAMES).join(", ") +
  (names.length > MAX_NAMES ? `, +${names.length - MAX_NAMES}` : "");

/** The exports of a TypeScript file, each with its own comment. */
function exportsOf(source, text) {
  return source.statements.flatMap((node) => {
    const exported =
      ts.canHaveModifiers(node) &&
      ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) return [];
    const range = ts
      .getLeadingCommentRanges(text, node.pos)
      ?.findLast((r) => text.startsWith("/**", r.pos));
    const doc = range ? sentence(text.slice(range.pos, range.end)) : "";
    const names = ts.isVariableStatement(node)
      ? node.declarationList.declarations.map((d) => d.name.getText(source))
      : [node.name?.text ?? "default"];
    return names.map((name) => ({ name, doc }));
  });
}

/** A comment on top of the file that belongs to the file, not to its first declaration. */
function headerOf(source, text) {
  const first = source.statements[0];
  const ranges = ts.getLeadingCommentRanges(text, 0) ?? [];
  const own = first && !ts.isImportDeclaration(first) ? ranges.slice(0, -1) : ranges;
  const comment = own.map((r) => text.slice(r.pos, r.end)).join("\n");
  return /^\W*(eslint|@ts-)/.test(comment) ? "" : sentence(comment);
}

function describeTs(name, text) {
  const source = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true);
  const found = exportsOf(source, text);
  const names = found.map((e) => e.name);
  const header = headerOf(source, text);
  if (header) return header;
  if (name.endsWith(".types.ts") && names.length) return `Types: ${list(names)}.`;
  const key = name.replace(/\.(tsx?|hook|gesture|store|service)/g, "").replace(/\W/g, "");
  const main =
    found.find((e) => e.doc && e.name.toLowerCase().includes(key.toLowerCase())) ??
    found.find((e) => e.doc);
  if (!main) return byName(name) || (names.length ? `Exports ${list(names)}.` : "");
  if (names.length === 1) return main.doc;
  return `${main.name}: ${main.doc} Also ${list(names.filter((n) => n !== main.name))}.`;
}

function describe(path) {
  const name = basename(path);
  const text = readFileSync(path, "utf8");
  let found = "";
  if (/\.tsx?$/.test(name)) found = describeTs(name, text);
  else if (name.endsWith(".rs"))
    found = sentence(/^(\/\/!.*\n)+/m.exec(text)?.[0] ?? /^(\/\/\/.*\n)+/m.exec(text)?.[0] ?? "");
  else found = sentence(/\/\*[\s\S]*?\*\//.exec(text)?.[0] ?? "");
  return found || byName(name);
}

const SKIP = /^README\.md$|\.test\.tsx?$/;
const CODE = /\.(tsx?|rs|css)$/;

/** The lines of a folder: its files, then its folders. Files that aren't code are counted by type. */
function treeOf(folder, depth = 0) {
  const pad = "  ".repeat(depth);
  const entries = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => !SKIP.test(entry.name) && !entry.name.startsWith("."))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  const others = Map.groupBy(
    files.filter((name) => !CODE.test(name)),
    (name) => extname(name) || name,
  );
  return [
    ...files
      .filter((name) => CODE.test(name))
      .map((name) => {
        const text = describe(join(folder, name));
        if (!text) undescribed.push(join(folder, name));
        return `${pad}${name}${text ? `  # ${text}` : ""}`;
      }),
    ...[...others].map(
      ([type, all]) => `${pad}${all.length === 1 ? all[0] : `${all.length} ${type} files`}`,
    ),
    ...entries
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => [`${pad}${entry.name}/`, ...treeOf(join(folder, entry.name), depth + 1)]),
  ];
}

const undescribed = [];
const check = process.argv.includes("--check");
const stale = [];
for (const root of ROOTS) {
  const readme = join(root, "README.md");
  const before = existsSync(readme) ? readFileSync(readme, "utf8") : `# ${basename(root)}\n`;
  const block = `${START}\n\n\`\`\`text\n${treeOf(root).join("\n")}\n\`\`\`\n\n${END}`;
  const from = before.indexOf(START);
  const after =
    from < 0
      ? `${before.trimEnd()}\n\n## File tree\n\n${block}\n`
      : before.slice(0, from) + block + before.slice(before.indexOf(END) + END.length);
  if (after === before) continue;
  stale.push(readme);
  if (!check) writeFileSync(readme, after);
}
if (undescribed.length)
  console.warn(`No comment says what these hold:\n  ${undescribed.join("\n  ")}`);
if (check && stale.length) {
  console.error(`File trees out of date, run \`pnpm docs:tree\`:\n  ${stale.join("\n  ")}`);
  process.exit(1);
}
console.log(check ? "File trees are up to date." : `Updated ${stale.length} file trees.`);
