import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

// Keep the Bun toolchain check separate from the Node-only npm test suite.
const input = `
import { Stats } from "node:fs";
let result: any = 1;
export const equal = result == 2;
export function read(stats?: Stats) { return stats!.size; }
Promise.resolve(1);
`;
const lint = spawnSync("bun", ["lint", "--no-script", "--stdin", "--stdin-filename=test/probe.ts", "--format=unix"], {
	input,
	encoding: "utf8",
});
assert.equal(lint.status, 1, lint.error?.message ?? lint.stderr);
for (const rule of [
	"typescript(consistent-type-imports)",
	"eslint(prefer-const)",
	"typescript(no-explicit-any)",
	"eslint(eqeqeq)",
	"typescript(no-non-null-assertion)",
	"typescript(no-floating-promises)",
]) {
	assert.ok(lint.stdout.includes(`[Error/${rule}]`), `Missing ${rule} diagnostic:\n${lint.stdout}`);
}
