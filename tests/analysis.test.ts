import test from "node:test";
import assert from "node:assert/strict";
import { validText, ranked, percent, submitPhase } from "../src/lib/analysis";
test("input validation accepts names and rejects numbers or markup", () => {
  for (const value of ["Hyun", "New York", "Jean-Luc", "São Paulo"])
    assert.equal(validText(value), true);
  for (const value of ["", " ", "a", "John123", "<script>", "---"])
    assert.equal(validText(value), false);
});
test("scores sort descending without mutating and display two decimal percentages", () => {
  const scores = { low: 0.025, high: 0.975 };
  assert.deepEqual(ranked(scores), [
    ["high", 0.975],
    ["low", 0.025],
  ]);
  assert.equal(percent(0.975), "97.50");
});
test("API rejects malformed results and non-success responses", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        JSON.stringify({
          data: { race: { a: 1 }, age: { x: -1 }, gender: { male: 1 } },
        }),
        { status: 200 },
      ),
  );
  await assert.rejects(submitPhase("Two", { image: "test" }), /incomplete/);
  t.mock.restoreAll();
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 503 }),
  );
  await assert.rejects(
    submitPhase("One", { name: "Test", location: "City" }),
    /could not complete/,
  );
});
