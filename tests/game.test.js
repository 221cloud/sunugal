const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const pool = [
  ...Array.from({ length: 7 }, (_, index) => ({
    id: `q${index + 1}`, region: "Dakar", langue: "fr", type: "text",
    question: `Question ${index + 1}`, choix: ["A", "B"], reponse: "A",
    explication: "Explication", media: null,
  })),
  { id: "theme-lutte", theme: "lutte", langue: "fr", type: "text", question: "Lutte ?", choix: ["A", "B"], reponse: "A", explication: "À vérifier — Test", media: null },
  { id: "theme-musique", theme: "musique", langue: "fr", type: "text", question: "Musique ?", choix: ["A", "B"], reponse: "A", explication: "À vérifier — Test", media: null },
];
const regions = Array.from({ length: 14 }, (_, index) => ({ id: String(index), name: index === 0 ? "Dakar" : `Region ${index + 1}` }));
const filename = path.resolve(__dirname, "../src/game.ts");
const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(path.dirname(filename));
const nativeRequire = loaded.require.bind(loaded);
loaded.require = (specifier) => {
  if (specifier === "../data/questions.json") return { default: pool, __esModule: true };
  if (specifier === "../data/regions") return { regions };
  return nativeRequire(specifier);
};
loaded._compile(compiled, filename);
const game = loaded.exports;

const base = {
  cauris: 20, streak: 2, lastPlayedDate: "2026-12-10", lastScore: 3,
  lastScoreDate: "2026-12-10", language: "fr", seenQuestionIds: ["q1"],
  successfulQuestionIds: ["q1"], missedQuestionIds: ["q2", "q3"],
  dailyQuestionIds: ["q1", "q2", "q3"], congratulationsSeen: false,
};

test("daily selection prioritizes unseen questions and fills to five with seen questions", () => {
  const daily = game.getDailyQuestions(["q1", "q2", "q3", "q4", "q5"], new Date(2026, 11, 12), pool);
  assert.equal(daily.length, 5);
  assert.equal(daily.filter((question) => !["q1", "q2", "q3", "q4", "q5"].includes(question.id)).length, 2);
});

test("daily selection is stable within the phone's local calendar day", () => {
  const date = new Date(2026, 11, 12, 23, 59);
  assert.deepEqual(game.getDailyQuestions([], date, pool).map((q) => q.id), game.getDailyQuestions([], new Date(2026, 11, 12, 1), pool).map((q) => q.id));
  assert.equal(game.getLocalDateKey(date), "2026-12-12");
});

test("replay contains only failed questions", () => {
  const replay = game.getReplayQuestions(["q2", "q4"], pool);
  assert.equal(replay.length, 2);
  assert.deepEqual(new Set(replay.map((q) => q.id)), new Set(["q2", "q4"]));
});

test("daily completion preserves progress, adds rewards once, and records failures", () => {
  const result = game.completeDailyQuiz({ ...base, lastPlayedDate: "2026-12-11" }, pool.slice(0, 5), ["q1", "q2"], new Date(2026, 11, 12));
  assert.equal(result.cauris, 30);
  assert.equal(result.streak, 3);
  assert.deepEqual(result.successfulQuestionIds, ["q1", "q2"]);
  assert.deepEqual(result.missedQuestionIds, ["q3", "q4", "q5"]);
  assert.equal(result.lastPlayedDate, "2026-12-12");
});

test("replay removes found questions and never awards a question twice", () => {
  const result = game.completeReplayQuiz(base, ["q2"]);
  assert.equal(result.cauris, 30);
  assert.deepEqual(result.missedQuestionIds, ["q3"]);
  assert.equal(game.completeReplayQuiz(result, ["q2"]).cauris, 30);
});

test("replay clears a previously mastered question without awarding it twice", () => {
  const result = game.completeReplayQuiz({ ...base, missedQuestionIds: ["q1"] }, ["q1"]);
  assert.equal(result.cauris, 20);
  assert.deepEqual(result.missedQuestionIds, []);
});

test("region thresholds unlock one additional region per fifty cauris", () => {
  assert.equal(game.getUnlockedRegionCount(0), 1);
  assert.equal(game.getUnlockedRegionCount(49), 1);
  assert.equal(game.getUnlockedRegionCount(50), 2);
  assert.equal(game.getUnlockedRegionCount(650), 14);
});

test("regional daily challenge excludes questions without a region", () => {
  const daily = game.getDailyQuestions([], new Date(2026, 11, 12), pool, ["Dakar"]);
  assert.equal(daily.length, 5);
  assert.ok(daily.every((question) => question.region === "Dakar"));
});

test("infinite challenge includes thematic questions without a region", () => {
  const infinitePool = pool.slice(-5);
  const selected = game.getInfiniteQuestions([], new Date(2026, 11, 12), infinitePool);
  assert.equal(selected.length, 5);
  assert.ok(selected.some((question) => question.theme === "lutte"));
  assert.ok(selected.some((question) => question.theme === "musique"));
});

test("thematic questions without a region never appear in replay", () => {
  const replay = game.getReplayQuestions(["theme-lutte", "q1"], pool);
  assert.deepEqual(replay.map((question) => question.id), ["q1"]);
});

test("the 18 added questions have a theme, no region, and are marked to verify", () => {
  const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data/questions.json"), "utf8"));
  const thematic = data.filter((question) => question.theme === "lutte" || question.theme === "musique");
  assert.equal(thematic.length, 18);
  assert.ok(thematic.every((question) => !Object.hasOwn(question, "region")));
  assert.ok(thematic.every((question) => question.explication.startsWith("À vérifier —")));
  assert.equal(thematic.filter((question) => question.theme === "lutte").length, 9);
  assert.equal(thematic.filter((question) => question.theme === "musique").length, 9);
});
