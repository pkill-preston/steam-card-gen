import { describe, it, expect } from "vitest";
import { FORMATS, getFormat, listFormats } from "../src/formats.js";

describe("formats", () => {
  it("has desktop default size", () => {
    expect(FORMATS.desktop.width).toBe(1920);
    expect(FORMATS.desktop.height).toBe(1080);
  });

  it("returns undefined for unknown", () => {
    expect(getFormat("nope")).toBeUndefined();
  });

  it("lists presets", () => {
    const names = listFormats().map((f) => f.name);
    expect(names).toContain("ig-portrait");
    expect(names).toContain("x-header");
    expect(names).toContain("pinterest-pin");
  });

  it("banner and story layouts assigned", () => {
    expect(FORMATS["x-header"].layout).toBe("banner");
    expect(FORMATS["ig-story"].layout).toBe("story");
  });
});
