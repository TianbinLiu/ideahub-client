import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Download, Monitor, RefreshCw, Smartphone } from "lucide-react";
import { loadStockBook, type StockBookRelease } from "../utils/stockbookRelease";

type Props = {
  jump: boolean;
  qr?: ReactNode;
  ios: boolean;
  inAppBrowser: boolean;
};

export default function StockBookCard({ jump, qr, ios, inAppBrowser }: Props) {
  const { t } = useTranslation();
  const card = useRef<HTMLElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [release, setRelease] = useState<StockBookRelease | "failed" | null>(null);

  useEffect(() => {
    // ★ /download 是懒加载路由，浏览器第一次按锚点定位时卡片可能还没挂载。
    if (jump) card.current?.scrollIntoView({ block: "start" });
    // 初始加载时骨架很短，页面末尾可能没有足够的滚动距离。仅在用户还没自行浏览时校正一次。
    if (!jump || typeof ResizeObserver === "undefined") return;
    const node = card.current;
    const align = () => node?.scrollIntoView({ block: "start" });
    const observer = new ResizeObserver(align);
    const cancel = () => observer.disconnect();
    if (node) observer.observe(node);
    const inputs = ["touchstart", "wheel", "pointerdown", "keydown"];
    inputs.forEach((name) => window.addEventListener(name, cancel, { passive: true }));
    const timer = setTimeout(cancel, 8000);
    return () => {
      cancel();
      clearTimeout(timer);
      inputs.forEach((name) => window.removeEventListener(name, cancel));
    };
  }, [jump]);

  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    loadStockBook(controller.signal)
      .then((result) => { if (mounted) setRelease(result); })
      .catch(() => {
        if (mounted) {
          console.warn("StockBook: release details could not be verified.");
          setRelease("failed");
        }
        controller.abort();
      })
      .finally(() => clearTimeout(timeout));
    return () => { mounted = false; clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  function retry() {
    setRelease(null);
    setAttempt((value) => value + 1);
  }

  const actions = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-center font-semibold";
  const secondary = actions + " border border-gray-700 text-gray-100 hover:bg-gray-800";
  const infoLink = "inline-flex min-h-10 items-center text-sky-300 underline underline-offset-4 hover:text-sky-200";

  return (
    <section id="stockbook" ref={card} aria-labelledby="stockbook-title"
      className="mt-4 scroll-mt-4 rounded-2xl border border-gray-800 bg-gray-900 p-5">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3 sm:gap-4">
            <img src="/stockbook-icon.svg" width={64} height={64} alt=""
              className="h-14 w-14 shrink-0 rounded-2xl sm:h-16 sm:w-16" />
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-white" id="stockbook-title">{t("download.stockbook.name")}</h2>
              <p className="mt-1 text-sm text-sky-300">{t("download.stockbook.platforms")}</p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-gray-300">{t("download.stockbook.intro")}</p>
          {ios && <p className="mt-2 text-sm text-amber-200">{t("download.stockbook.ios")}</p>}
          {inAppBrowser && <p className="mt-2 text-sm text-amber-200">{t("download.inAppBrowserWarning")}</p>}
          {release && release !== "failed" && (
            <a href={release.href("android")} download
              className={actions + " mt-4 bg-sky-400 text-gray-950 hover:bg-sky-300"}>
              <Download className="h-5 w-5 shrink-0" aria-hidden />
              {t("download.stockbook.main", { version: release.android })}
            </a>
          )}
        </div>
        {qr && <div className="hidden shrink-0 sm:block">{qr}</div>}
      </div>

      {!release ? <p role="status" className="mt-4 text-sm text-gray-300">{t("download.stockbook.loading")}</p>
        : release === "failed" ? (
          <div role="alert" className="mt-4 flex flex-wrap items-center gap-3">
            <p className="flex-1 text-sm text-amber-200">{t("download.stockbook.error")}</p>
            <button type="button" onClick={retry}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-700 px-4 text-sm text-white hover:bg-gray-800">
              <RefreshCw className="h-4 w-4" aria-hidden /> {t("download.stockbook.retry")}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <a href={release.href("reader")} download className={secondary}>
                  <Smartphone className="h-5 w-5 shrink-0" aria-hidden />
                  {t("download.stockbook.reader", { version: release.reader })}
                </a>
                <p className="mt-2 text-sm text-gray-400">{t("download.stockbook.readerHint")}</p>
              </div>
              <div>
                <a href={release.href("windows")} download className={secondary}>
                  <Monitor className="h-5 w-5 shrink-0" aria-hidden />
                  {t("download.stockbook.windows", { version: release.windows })}
                </a>
                <p className="mt-2 text-sm text-gray-400">{t("download.stockbook.windowsHint")}</p>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-gray-950/60 p-3 text-sm leading-relaxed text-gray-300">
              <h3 className="font-semibold text-white">{t("download.stockbook.install")}</h3>
              <p className="mt-1">{t("download.stockbook.installHint")}</p>
              <p className="mt-1">{t("download.stockbook.update")}</p>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 text-sm">
              <a className={infoLink} href={release.href("androidSource")} download>{t("download.stockbook.androidSource")}</a>
              <a className={infoLink} href={release.href("windowsSource")} download>{t("download.stockbook.windowsSource")}</a>
              <a className={infoLink} href={release.href("license")}>{t("download.stockbook.license")}</a>
              <a className={infoLink} href={release.href("sums")}>{t("download.stockbook.sums")}</a>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-gray-400">{t("download.stockbook.notice")}</p>
          </>
        )}
    </section>
  );
}
