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
const { isTestMode, resetProgressForTest, unlockNextRegionForTest } = loaded.exports;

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
