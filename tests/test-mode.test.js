const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../src/testMode.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(compiled, filename);
const { isTestMode, resetProgressForTest, unlockNextRegionForTest, getTestQuestions } = loaded.exports;

const progress = {
  cauris: 120, streak: 4, lastPlayedDate: "2026-12-15", lastScore: 3,
  lastScoreDate: "2026-12-15", language: "wo", seenQuestionIds: ["q1"],
  successfulQuestionIds: ["q1"], missedQuestionIds: ["q2"],
  dailyQuestionIds: ["q1", "q2"], congratulationsSeen: true,
};

test("test mode is enabled only by the exact query value 1", () => {
  assert.equal(isTestMode("1"), true);
  assert.equal(isTestMode(["0", "1"]), true);
  for (const value of [undefined, "0", "true", "01", "", []]) {
    assert.equal(isTestMode(value), false);
  }
});

test("test reset clears gameplay progress while preserving language", () => {
  assert.deepEqual(resetProgressForTest(progress), {
    cauris: 0, streak: 0, lastPlayedDate: null, lastScore: null,
    lastScoreDate: null, language: "wo", seenQuestionIds: [],
    successfulQuestionIds: [], missedQuestionIds: [], dailyQuestionIds: [],
    congratulationsSeen: false,
  });
});

test("test unlock advances exactly one region and never exceeds the region count", () => {
  const next = unlockNextRegionForTest({ ...progress, cauris: 0 }, 14);
  assert.equal(next.cauris, 50);
  assert.equal(unlockNextRegionForTest({ ...progress, cauris: 50 }, 14).cauris, 100);
  const complete = { ...progress, cauris: 650 };
  assert.equal(unlockNextRegionForTest(complete, 14), complete);
});

test("test controls are guarded by the query flag and daily completion gate is bypassed only in test mode", () => {
  const home = fs.readFileSync(path.resolve(__dirname, "../app/index.tsx"), "utf8");
  const quiz = fs.readFileSync(path.resolve(__dirname, "../app/quiz.tsx"), "utf8");
  assert.match(home, /testMode &&/);
  assert.match(home, /Réinitialiser ma progression/);
  assert.match(home, /Débloquer la région suivante/);
  assert.match(home, /Rejouer le défi du jour/);
  assert.match(quiz, /!isReplay && !testMode && progress\.lastPlayedDate/);
});


test("test challenges contain five distinct questions from the selected region", () => {
  const pool = Array.from({ length: 8 }, (_, index) => ({ id: `q${index + 1}`, region: index < 6 ? "Dakar" : "Thiès" }));
  const selected = getTestQuestions(pool, "Dakar", [], () => 0.37);
  assert.equal(selected.length, 5);
  assert.equal(new Set(selected.map((question) => question.id)).size, 5);
  assert.ok(selected.every((question) => question.region === "Dakar"));
});

test("test challenge changes its combination when another combination exists", () => {
  const pool = Array.from({ length: 7 }, (_, index) => ({ id: `q${index + 1}`, region: "Dakar" }));
  const previous = ["q1", "q2", "q3", "q4", "q5"];
  const selected = getTestQuestions(pool, "Dakar", previous, () => 0.2);
  assert.notDeepEqual(selected.map((question) => question.id).sort(), previous);
});

test("test challenge uses only the available questions for a region with fewer than five", () => {
  const pool = [{ id: "d1", region: "Dakar" }, { id: "s1", region: "Sédhiou" }, { id: "s2", region: "Sédhiou" }];
  const selected = getTestQuestions(pool, "Sédhiou", [], () => 0.5);
  assert.deepEqual(new Set(selected.map((question) => question.id)), new Set(["s1", "s2"]));
  assert.equal(selected.length, 2);
});

test("region selection is exposed only in test mode and test results do not alter player progress", () => {
  const home = fs.readFileSync(path.resolve(__dirname, "../app/index.tsx"), "utf8");
  const quiz = fs.readFileSync(path.resolve(__dirname, "../app/quiz.tsx"), "utf8");
  assert.match(home, /testMode &&/);
  assert.match(home, /Région à tester/);
  assert.match(home, /selectedTestRegion/);
  assert.match(quiz, /sunugal\.test\.lastChallenge/);
  assert.match(quiz, /if \(testMode\) \{\s*setPhase\("complete"\)/);
});

test("test mode excludes questions without a region from all and regional selections", () => {
  const pool = [
    ...Array.from({ length: 6 }, (_, index) => ({ id: `q${index + 1}`, region: "Dakar" })),
    { id: "theme-lutte", theme: "lutte" },
    { id: "theme-musique", theme: "musique" },
  ];
  const all = getTestQuestions(pool, undefined, [], () => 0.25);
  const dakar = getTestQuestions(pool, "Dakar", [], () => 0.25);
  assert.equal(all.length, 5);
  assert.ok(all.every((question) => question.region === "Dakar"));
  assert.ok(dakar.every((question) => question.region === "Dakar"));
  assert.ok(!all.some((question) => question.theme));
});
