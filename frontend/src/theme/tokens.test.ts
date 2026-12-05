import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(__dirname, "tokens.css"), "utf8");

/** The `--name: value` declarations of the first block whose selector is exactly `selector`. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no ${selector} block in tokens.css`);
  const body = css.slice(start, css.indexOf("}", start));
  const tokens: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g))
    tokens[name!] = value!.trim();
  return tokens;
}

const light = block(":root");
const dark = { ...light, ...block(':root[data-theme="dark"]') };

/** A token's hex value, following `var(--x)` references. */
function hex(tokens: Record<string, string>, name: string): string {
  const value = tokens[name];
  if (!value) throw new Error(`${name} is not defined`);
  const ref = /^var\((--[\w-]+)\)$/.exec(value);
  if (ref) return hex(tokens, ref[1]!);
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${name} is not a hex color: ${value}`);
  return value;
}

function luminance(color: string): number {
  const channel = (i: number) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const TEXT = [
  "--ink",
  "--ink-muted",
  "--ink-faint",
  "--link",
  "--sea-green-ink",
  "--marigold-ink",
  "--coral-ink",
  "--cerulean-ink",
  "--raspberry-ink",
];

describe("tokens.css", () => {
  it("computes contrast as WCAG does", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });

  it("defines every token the dark block changes in light mode too", () => {
    for (const name of Object.keys(block(':root[data-theme="dark"]'))) {
      expect(light, name).toHaveProperty(name);
    }
  });

  describe("R-THEME-6: dark-mode text is at least 4.5:1 on the page and on a panel", () => {
    for (const surface of ["--page", "--panel"]) {
      for (const text of TEXT) {
        it(`${text} on ${surface}`, () => {
          expect(contrast(hex(dark, text), hex(dark, surface))).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  });

  it("R-THEME-6: chart tooltip text is at least 4.5:1 in both modes", () => {
    for (const tokens of [light, dark]) {
      for (const text of ["--tooltip-ink", "--tooltip-muted"]) {
        expect(contrast(hex(tokens, text), hex(tokens, "--tooltip"))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("gives the page and panels dark colors in dark mode", () => {
    expect(luminance(hex(dark, "--page"))).toBeLessThan(0.05);
    expect(hex(dark, "--panel")).toBe("#000000");
    expect(hex(dark, "--ink")).toBe(hex(light, "--sea-mist"));
  });
});
