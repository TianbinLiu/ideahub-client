/** ★ 这是独立的同源家庭试用通道，不走启梦、诗绘的 GitHub 发布接口。 */
const FILES = {
  android: "StockBook.apk",
  reader: "StockBookReader.apk",
  windows: "StockBook-Windows.zip",
  androidSource: "Android-Source.zip",
  windowsSource: "Windows-Source.zip",
  license: "LICENSE.txt",
  manifest: "latest.json",
  sums: "SHA256SUMS.txt",
} as const;

type FileKey = keyof typeof FILES;

export type StockBookRelease = {
  android: string;
  reader: string;
  windows: string;
  href: (key: FileKey) => string;
};

function objectWith(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).length === keys.length
    && keys.every((key) => Object.hasOwn(value, key));
}

function versionOf(item: unknown, id?: string): string {
  if (!objectWith(item, id ? ["version", "code", "id"] : ["version", "code"])
    || (id && item.id !== id)
    || typeof item.code !== "number" || !Number.isSafeInteger(item.code) || item.code < 1
    || typeof item.version !== "string" || !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(item.version)) {
    throw new Error("Invalid StockBook release");
  }
  return item.version;
}

async function digest(bytes: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** ★ 发布切换时两次 GET 可能跨越两版。先核对清单原始字节，绝不把不同批次拼在一起。 */
export async function parseStockBook(manifest: ArrayBuffer, sums: ArrayBuffer): Promise<StockBookRelease> {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const data: unknown = JSON.parse(decoder.decode(manifest));
  if (!objectWith(data, ["schema", "android", "reader", "windows"]) || data.schema !== 1) {
    throw new Error("Unsupported StockBook schema");
  }

  const hashes = new Map<string, string>();
  for (const line of decoder.decode(sums).split(/\r?\n/)) {
    if (!line) continue;
    const match = /^([0-9a-fA-F]{64}) [ *]([A-Za-z0-9][A-Za-z0-9._-]*)$/.exec(line);
    if (!match || hashes.has(match[2])) throw new Error("Invalid StockBook checksums");
    hashes.set(match[2], match[1].toLowerCase());
  }
  if (hashes.get(FILES.manifest) !== await digest(manifest)) throw new Error("StockBook release changed");
  if (hashes.size !== Object.keys(FILES).length - 1) throw new Error("Unexpected StockBook file list");
  hashes.set(FILES.sums, await digest(sums));
  if (Object.values(FILES).some((file) => !hashes.has(file))) throw new Error("Incomplete StockBook checksums");

  return {
    android: versionOf(data.android, "cn.family.stockbook"),
    reader: versionOf(data.reader, "cn.family.stockreader"),
    windows: versionOf(data.windows),
    // ★ 文件名只从本地白名单取，远端只能提供十六进制缓存标识，不能指定主机、路径或跳转。
    href: (key) => "/stockbook/" + FILES[key] + "?v=" + hashes.get(FILES[key])!.slice(0, 20),
  };
}

export async function loadStockBook(signal: AbortSignal): Promise<StockBookRelease> {
  const read = async (name: string) => {
    const response = await fetch("/stockbook/" + name, {
      signal, cache: "no-store", credentials: "omit", mode: "same-origin", redirect: "error",
    });
    // ★ 缺失资源可能被 SPA 回退成 200 HTML，不能据此显示下载成功。
    if (response.status !== 200 || response.redirected || response.headers.get("content-type")?.includes("html")) {
      throw new Error("Unavailable StockBook metadata");
    }
    if (Number(response.headers.get("content-length")) > 16384) throw new Error("Oversized StockBook metadata");
    const buffer = await response.arrayBuffer();
    if (!buffer.byteLength || buffer.byteLength > 16384) throw new Error("Invalid StockBook metadata size");
    return buffer;
  };
  const [manifest, sums] = await Promise.all([read(FILES.manifest), read(FILES.sums)]);
  return parseStockBook(manifest, sums);
}
