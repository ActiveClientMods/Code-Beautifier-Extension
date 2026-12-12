import { describe, expect, test } from "bun:test";
import { Observable } from "../../../src/view/observable.ts";

describe("Observable", () => {
  test("calls a new listener at once with the current value", () => {
    const calls: [string, string][] = [];
    new Observable("formatted").subscribe((value, previous) => calls.push([value, previous]));
    expect(calls).toEqual([["formatted", "formatted"]]);
  });

  test("tells listeners the new and the previous value", () => {
    const mode = new Observable("formatted");
    const calls: [string, string][] = [];
    mode.subscribe((value, previous) => calls.push([value, previous]));
    mode.set("source");
    expect(mode.value).toBe("source");
    expect(calls.at(-1)).toEqual(["source", "formatted"]);
  });

  test("does not call listeners when the value stays the same", () => {
    const wrap = new Observable(true);
    let calls = 0;
    wrap.subscribe(() => calls++);
    wrap.set(true);
    expect(calls).toBe(1);
  });

  test("stops calling a listener after it unsubscribes", () => {
    const count = new Observable(0);
    let calls = 0;
    const unsubscribe = count.subscribe(() => calls++);
    unsubscribe();
    count.set(1);
    expect(calls).toBe(1);
  });
});
