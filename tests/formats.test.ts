import { describe, it, expect } from "vitest";
import { DEFAULT_FORMAT, FORMATS, getFormat, listFormats } from "../src/formats.js";

describe("formats", () => {
  it("uses the square preset by default", () => {
    expect(DEFAULT_FORMAT).toBe("ig-square");
    expect(getFormat()?.width).toBe(1080);
    expect(getFormat()?.height).toBe(1080);
  });

  it("returns undefined for unknown", () => {
    expect(getFormat("nope")).toBeUndefined();
  });

  it("lists presets", () => {
    const names = listFormats().map((f) => f.name);
    expect(names).toContain("ig-square");
    expect(names).toContain("ig-portrait");
    expect(names).toContain("og-card");
    expect(names).toContain("ig-landscape");
    expect(names).toContain("desktop");
    expect(names).toContain("ig-story");
    expect(names).toContain("pinterest-pin");
  });

  it("assigns layouts to the supported presets", () => {
    expect(FORMATS["ig-square"].layout).toBe("square");
    expect(FORMATS["ig-portrait"].layout).toBe("portrait");
    expect(FORMATS["og-card"].layout).toBe("wide");
    expect(FORMATS.desktop.width).toBe(1920);
    expect(FORMATS.desktop.height).toBe(1080);
    expect(FORMATS["ig-story"].layout).toBe("story");
  });
});
