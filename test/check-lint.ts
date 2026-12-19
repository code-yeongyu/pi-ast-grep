import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

// Use real filenames for Bun's import resolver. Only the in-memory snippets are linted, never executed.
function run(args: string[], input: string, status: number): string {
	const result = spawnSync("bun", args, { input, encoding: "utf8" });
	if (result.error) throw result.error;
	assert.equal(result.status, status, `${args.join(" ")}\n${result.stderr}${result.stdout}`);
	return result.stdout;
}

type Fixture = [source: string, ...errors: string[]];

function checkLint(file: string, lines: Fixture[]): void {
	const input = lines.map(([source]) => source).join("\n");
	const expected = lines.some((line) => line.length > 1) ? 1 : 0;
	const output = run(
		["lint", "--no-script", "--deny-warnings", "--stdin", `--stdin-filename=${file}`, "--format=unix"],
		input,
		expected,
	);
	const diagnostics = output.split("\n");
	for (const [index, [, ...errors]] of lines.entries()) {
		for (const rule of errors) {
			const prefix = `${file}:${index + 1}:`;
			assert.ok(
				diagnostics.some((line) => line.startsWith(prefix) && line.endsWith(`[Error/${rule}]`)),
				`Missing ${rule} at ${prefix}\n${output}`,
			);
		}
	}
}

checkLint("src/index.ts", [
	// Explicit Biome errors: useImportType, useConst, noExplicitAny, noNonNullAssertion.
	['import { Stats } from "node:fs";', "typescript(consistent-type-imports)"],
	["let result: any = 1;", "eslint(prefer-const)", "typescript(no-explicit-any)"],
	["export function read(stats?: Stats) { return stats!.size; }", "typescript(no-non-null-assertion)"],
	// Recommended rules and type-aware checks.
	["export const equal = result == 2;", "eslint(eqeqeq)"],
	["export const duplicate = { one: 1, one: 2 };", "eslint(no-dupe-keys)"],
	["export const unusedVar = () => { const unused = 1; return 2; };", "eslint(no-unused-vars)"],
	["export const absent = missingName;", "eslint(no-undef)"],
	["export const arr = [] instanceof Array;", "unicorn(no-instanceof-array)"],
	["export type Empty = {};", "typescript(no-empty-object-type)"],
	["export function exit() { return true; return false; }", "eslint(no-unreachable)"],
	["export function oldVar() { var n = 0; return n; }", "eslint(no-var)"],
	["export function split() { let a = 1, b = 2; return ++a + ++b; }", "eslint(one-var)"],
	["export function loop(n: number) { for (; n;) n--; }", "eslint(no-restricted-syntax)"],
	['export function redundant() { "use strict"; return true; }', "eslint(strict)"],
	['export const search = (x: string) => x.indexOf("ok") !== -1;', "typescript(prefer-includes)"],
	["export function broken(a: number) { if (a) {} }", "eslint(no-empty)"],
	["export const falsy = NaN === 0;", "eslint(use-isnan)"],
	["export const self = (x: number) => x !== x;", "eslint(no-self-compare)"],
	['export const concat = "a" + "b";', "eslint(no-useless-concat)"],
	["export function inspect() { debugger; }", "eslint(no-debugger)"],
	["export function branch(x: number) { if ((x = 4)) return x; }", "eslint(no-restricted-syntax)"],
	["export const approx = 3.14159;", "oxc(approx-constant)"],
	["export const bad = isNaN(42);", "unicorn(prefer-number-properties)"],
	["export const other = isFinite(3);", "unicorn(prefer-number-properties)"],
	["[1].forEach((n) => console.log(n));", "unicorn(no-array-for-each)"],
	["export const copy = [1].reduce<number[]>((a, n) => [...a, n], []);", "oxc(no-accumulating-spread)"],
	["export function old() { return arguments[0]; }", "eslint(prefer-rest-params)"],
	['export const match = new RegExp("abc");', "eslint(prefer-regex-literals)"],
	["export const optional = (item?: Stats) => item && item.size;", "typescript(prefer-optional-chain)"],
	["Promise.resolve(1);", "typescript(no-floating-promises)"],
	["export const promise = new Promise(async () => {});", "eslint(no-async-promise-executor)"],
	["export function queue(fn: () => void) { fn(); }"],
	["queue(async () => { await Promise.resolve(); });", "typescript(no-misused-promises)"],
	// Repository restrictions, including directives with descriptions.
	["export enum Mode { Read }", "eslint(no-restricted-syntax)"],
	["export const cast = result as unknown as string;", "eslint(no-restricted-syntax)"],
	["export const angle = <unknown>result;", "eslint(no-restricted-syntax)"],
	["// @ts-expect-error: described suppression", "typescript(ban-ts-comment)"],
	["export const wrong: string = 1;"],
	["// @ts-ignore: described suppression", "typescript(ban-ts-comment)"],
	["export const ignored: string = 1;"],
]);

checkLint("src/index.ts", [
	['import { statSync, readFileSync } from "node:fs";', "import(no-duplicates)", "eslint(no-unused-vars)"],
	['import { existsSync } from "node:fs";'],
	['import { it } from "vitest";', "import(no-extraneous-dependencies)"],
	["export const methods = [statSync, existsSync, it];"],
]);

checkLint("test/extension-registration.test.ts", [
	['import { it, describe, beforeEach, expect } from "vitest";'],
	["Promise.resolve();", "typescript(no-floating-promises)"],
	['describe.only("suite", () => {', "vitest(no-focused-tests)"],
	["beforeEach(() => {});"],
	["beforeEach(() => {});", "vitest(no-duplicate-hooks)"],
	['it.skip("one", () => { expect(true); });', "vitest(no-disabled-tests)", "vitest(valid-expect)"],
	['it("one", () => { expect(true).toBe(true); });', "vitest(no-identical-title)"],
	["});"],
]);

// Preserve the four opt-outs and the null exception to noDoubleEquals.
checkLint("src/index.ts", [
	['import { statSync } from "fs";'],
	['export const size = statSync(".")["size"];'],
	["export const escape = /\\x1b/;"],
	["export interface Options {}"],
	["export const exists = (value?: string) => value != null;"],
]);

const format = ["fmt", "--no-script", "--stdin-filepath=src/index.ts"];
const formatted = run(
	format,
	"import {z} from './z.js';\nimport {a} from './a.js';\nexport function probe(){return [a,z,'hello']}",
	0,
);
assert.equal(
	formatted,
	'import { a } from "./a.js";\nimport { z } from "./z.js";\nexport function probe() {\n\treturn [a, z, "hello"];\n}\n',
);
// With a 3-column tab, the first return fits exactly at column 120.
const probe = (length: number) => `function probe() { return ["${"x".repeat(length)}", 1]; }`;
assert.ok(run(format, probe(102), 0).includes('\treturn ["'));
assert.ok(run(format, probe(103), 0).includes("\treturn [\n"));
// The formatter must reject invalid input rather than silently formatting around it.
run(format, "export const = ;", 2);
