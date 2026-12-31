// @vitest-environment node
import { afterEach, describe, expect, test, vi } from "vitest";
import { loadStockBook, parseStockBook } from "./stockbookRelease";

const sample = {
  schema: 1,
  android: { id: "cn.family.stockbook", version: "1.2.3", code: 31 },
  reader: { id: "cn.family.stockreader", version: "1.1.9", code: 21 },
  windows: { version: "1.2.4", code: 32 },
};

const bytes = (text: string) => new TextEncoder().encode(text).buffer;
const helpers = ["StockBook.apk", "StockBookReader.apk", "StockBook-Windows.zip", "Android-Source.zip", "Windows-Source.zip", "LICENSE.txt"];

async function fixtures(data: unknown = sample) {
  const json = JSON.stringify(data);
  const hash = await crypto.subtle.digest("SHA-256", bytes(json));
  const sha = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
  const sums = helpers.map((name, i) => String(i + 1).repeat(64) + "  " + name + "\n").join("") + sha + "  latest.json\n";
  return { json, sums };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("StockBook release metadata", () => {
  test("uses independent version labels and fixed digest-keyed downloads", async () => {
    const { json, sums } = await fixtures();
    const request = vi.fn((url: string) => Promise.resolve(new Response(url.endsWith(".json") ? json : sums)));
    vi.stubGlobal("fetch", request);
    const signal = new AbortController().signal;
    const actual = await loadStockBook(signal);
    expect(request).toHaveBeenCalledTimes(2);
    for (const key of ["latest.json", "SHA256SUMS.txt"]) {
      expect(request).toHaveBeenCalledWith("/stockbook/" + key, {
        signal, mode: "same-origin", credentials: "omit", redirect: "error", cache: "no-store",
      });
    }
    expect(actual).toMatchObject({ android: "1.2.3", reader: "1.1.9", windows: "1.2.4" });
    const keys = ["android", "reader", "windows", "androidSource", "windowsSource", "license"] as const;
    keys.forEach((name, i) => expect(actual.href(name)).toBe("/stockbook/" + helpers[i] + "?v=" + String(i + 1).repeat(20)));
    expect(actual.href("sums")).toMatch(/^\/stockbook\/SHA256SUMS\.txt\?v=[0-9a-f]{20}$/);
  });

  test("rejects mismatched, missing, duplicate or malformed release records", async () => {
    const { json, sums } = await fixtures();
    for (const invalid of [
      sums.replace("  latest.json", "  latest.js"),
      sums.replace(/^.+\n/, ""),
      sums.replace("StockBookReader.apk", "StockBook.apk"),
      sums.replace("StockBookReader.apk", "https://example.invalid/autodownload"),
      sums.replace("LICENSE.txt", "../LICENSE.txt"),
      sums.replace(/^1+/, "n/a"),
      sums + "b".repeat(64) + "  bonus.apk\n",
    ]) await expect(parseStockBook(bytes(json), bytes(invalid))).rejects.toThrow();
    await expect(parseStockBook(bytes(json + "\n"), bytes(sums))).rejects.toThrow("release changed");
  });

  test("rejects unsupported schemas, package swaps, extra keys and malformed versions", async () => {
    for (const invalid of [
      null, {}, { ...sample, schema: 2 }, { ...sample, url: "https://example.invalid/" },
      { ...sample, android: sample.reader }, { ...sample, reader: sample.android },
      { ...sample, reader: { ...sample.reader, code: 0 } },
      { ...sample, windows: { ...sample.windows, code: 1.5 } },
      { ...sample, windows: { ...sample.windows, version: "<div>text</div>" } },
      { ...sample, android: { ...sample.android, href: "//example.invalid" } },
    ]) {
      const { json, sums } = await fixtures(invalid);
      await expect(parseStockBook(bytes(json), bytes(sums))).rejects.toThrow();
    }
  });

  test("rejects an unavailable server, an SPA fallback, and oversize responses", async () => {
    for (const response of [
      () => new Response("not found", { status: 404 }),
      () => new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      () => new Response("x".repeat(16385)),
      () => new Response("small", { headers: { "content-length": "999999" } }),
    ]) {
      vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(response())));
      await expect(loadStockBook(new AbortController().signal)).rejects.toThrow();
    }
  });
});
