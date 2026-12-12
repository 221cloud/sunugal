import test from "node:test";
import assert from "node:assert/strict";
import {
  completeDailyQuiz,
  completeReplayQuiz,
  getDailyQuestions,
  getLocalDateKey,
  getReplayQuestions,
  getUnlockedRegionCount,
} from "../src/game";
import type { Progress, Question } from "../src/types";

const pool: Question[] = Array.from({ length: 7 }, (_, index) => ({
  id: `q${index + 1}`,
  region: "Dakar",
  langue: "fr",
  type: "text",
  question: `Question ${index + 1}`,
  choix: ["A", "B"],
  reponse: "A",
  explication: "Explication",
  media: null,
}));

const base: Progress = {
  cauris: 20,
  streak: 2,
  lastPlayedDate: "2026-12-10",
  lastScore: 3,
  lastScoreDate: "2026-12-10",
  language: "fr",
  seenQuestionIds: ["q1"],
  successfulQuestionIds: ["q1"],
  missedQuestionIds: ["q2", "q3"],
  dailyQuestionIds: ["q1", "q2", "q3"],
  congratulationsSeen: false,
};

test("daily challenge prefers unseen questions and fills to five with seen questions", () => {
  const daily = getDailyQuestions(["q1", "q2", "q3", "q4", "q5"], new Date(2026, 11, 12), pool);
  assert.equal(daily.length, 5);
  assert.deepEqual(daily.map((question) => question.id).filter((id) => !["q1", "q2", "q3", "q4", "q5"].includes(id)).length, 2);
});

test("daily challenge is deterministic for the phone's local calendar day", () => {
  const date = new Date(2026, 11, 12, 23, 59);
  assert.deepEqual(
    getDailyQuestions([], date, pool).map((question) => question.id),
    getDailyQuestions([], new Date(2026, 11, 12, 1), pool).map((question) => question.id),
  );
  assert.equal(getLocalDateKey(date), "2026-12-12");
});

test("replay contains only failed questions", () => {
  const replay = getReplayQuestions(["q2", "q4"], pool);
  assert.equal(replay.length, 2);
  assert.deepEqual(new Set(replay.map((question) => question.id)), new Set(["q2", "q4"]));
});

test("daily completion preserves progress and records failed questions and rewards", () => {
  const daily = pool.slice(0, 5);
  const result = completeDailyQuiz({ ...base, lastPlayedDate: "2026-12-11" }, daily, ["q1", "q2"], new Date(2026, 11, 12));
  assert.equal(result.cauris, 30);
  assert.equal(result.streak, 3);
  assert.deepEqual(result.successfulQuestionIds, ["q1", "q2"]);
  assert.deepEqual(result.missedQuestionIds, ["q3", "q4", "q5"]);
  assert.equal(result.lastPlayedDate, "2026-12-12");
});

test("replay removes found questions and never rewards a question twice", () => {
  const result = completeReplayQuiz(base, ["q2"]);
  assert.equal(result.cauris, 30);
  assert.deepEqual(result.missedQuestionIds, ["q3"]);
  const again = completeReplayQuiz(result, ["q2"]);
  assert.equal(again.cauris, 30);
});

test("region thresholds unlock one additional region per fifty cauris", () => {
  assert.equal(getUnlockedRegionCount(0), 1);
  assert.equal(getUnlockedRegionCount(49), 1);
  assert.equal(getUnlockedRegionCount(50), 2);
  assert.equal(getUnlockedRegionCount(650), 14);
});
