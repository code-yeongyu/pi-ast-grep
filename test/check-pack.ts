import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { sep } from "node:path";

// Check npm's actual pack list, not just the manifest's files patterns.
const report: unknown = JSON.parse(readFileSync(0, "utf8"));
assert.ok(Array.isArray(report) && report.length === 1);
const pack: unknown = report[0];
assert.ok(pack && typeof pack === "object" && "name" in pack && "files" in pack);
assert.equal(pack.name, "pi-ast-grep");
assert.ok(Array.isArray(pack.files));

const paths = new Set<string>();
for (const file of pack.files) {
	assert.ok(file && typeof file.path === "string");
	paths.add(file.path);
}
const expected = new Set(["package.json", "LICENSE", "NOTICE", "README.md", "CHANGELOG.md"]);
for (const path of readdirSync("src", { recursive: true, encoding: "utf8" })) {
	if (path.endsWith(".ts")) expected.add(`src/${path.split(sep).join("/")}`);
}
assert.ok(paths.has("src/index.ts"), "Missing Pi extension entry point");
assert.deepEqual(paths, expected);
