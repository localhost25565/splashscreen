// The finish of the showcase look (config/finish.ts): Low stays as light as it was, and "less plastic" parts can be switched off.
import { expect, test } from "bun:test";
import { FINISH } from "#config/finish";
import { LENS } from "#config/lens";
import { natural } from "#scene/surfaceDetail";
import { tankMirror } from "#scene/tankMirror";

test("Low has none of the heavier finish", () => {
  expect(Object.values(FINISH.low).every((v) => v === 0)).toBe(true);
});

test("every part has a strength for High and for Low, from 0 up", () => {
  expect(Object.keys(FINISH.low)).toEqual(Object.keys(FINISH.high));
  expect(Object.values(FINISH.high).every((v) => v >= 0)).toBe(true);
});

test("mirrors and natural surfaces are off until the showcase look asks for them", () => {
  expect([natural.value, tankMirror.strength.value]).toEqual([0, 0]);
});

test("the lens smooths edges one way or the other, and Low the cheap one", () => {
  for (const work of Object.values(LENS)) expect(work.samples > 0).toBe(!work.fxaa);
  expect(LENS.low.fxaa).toBe(true);
});
