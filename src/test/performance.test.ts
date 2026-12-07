import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const rootDir = path.resolve(__dirname, "../..");

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });

describe("Media payload guards (SEO report Dec 2026)", () => {
  it("only lets LazyVideo and on-demand overlays render raw autoplay <video> elements", () => {
    const allowed = new Set([
      "src/components/LazyVideo.tsx",
      "src/components/HeroSection.tsx", // above-the-fold hero background only
      "src/components/ServiceDetailOverlay.tsx", // opened on click
      "src/pages/CaseStudies.tsx", // detail overlay hero, opened on click
    ]);
    const offenders = walk(path.join(rootDir, "src"))
      .filter((f) => f.endsWith(".tsx"))
      .filter((f) => fs.readFileSync(f, "utf8").includes("<video"))
      .map((f) => path.relative(rootDir, f).split(path.sep).join("/"))
      .filter((f) => !allowed.has(f));
    expect(offenders).toEqual([]);

    for (const file of allowed) {
      if (file.endsWith("LazyVideo.tsx")) continue;
      const count = (fs.readFileSync(path.join(rootDir, file), "utf8").match(/<video/g) || []).length;
      expect(count, `${file} should have a single raw <video>`).toBe(1);
    }
  });

  it("keeps every shipped video under 3 MB and image under 400 KB", () => {
    const files = [
      ...walk(path.join(rootDir, "src/assets")),
      ...walk(path.join(rootDir, "src/case studies")),
      path.join(rootDir, "public/Brandestiny.mp4"),
      path.join(rootDir, "public/0318.mp4"),
      path.join(rootDir, "public/brandestiny.png"),
      path.join(rootDir, "public/brandestiny-footer-logo.png"),
    ];
    const used = new Set(
      walk(path.join(rootDir, "src"))
        .filter((f) => /\.(tsx?|css)$/.test(f))
        .map((f) => fs.readFileSync(f, "utf8"))
        .join("\n")
        .match(/@\/assets\/[^"']+/g)
        ?.map((m) => m.replace("@/assets/", "")) ?? [],
    );

    const tooBig = files.filter((file) => {
      const rel = path.relative(rootDir, file).split(path.sep).join("/");
      const isGlobbed = rel.startsWith("src/case studies/") || rel.startsWith("public/");
      const isImported = rel.startsWith("src/assets/") && used.has(rel.replace("src/assets/", ""));
      if (!isGlobbed && !isImported) return false;
      const size = fs.statSync(file).size;
      if (/\.mp4$/i.test(file)) return size > 3 * 1024 * 1024;
      if (/\.(png|jpe?g|webp|svg)$/i.test(file)) return size > 400 * 1024;
      return false;
    });
    expect(tooBig).toEqual([]);
  });

  it("does not use render-blocking font @imports or a 5000px favicon", () => {
    const css = fs.readFileSync(path.join(rootDir, "src/index.css"), "utf8");
    expect(css).not.toMatch(/@import\s+url\(['"]?https:\/\/fonts\.googleapis/);
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    expect(html).toContain(`media="print" onload="this.media='all'"`);
    expect(html).not.toContain('rel="icon" type="image/png" href="/brandestiny-footer-logo.png"');
  });

  it("fetches the preloader logo (first above-the-fold image / mobile LCP candidate) early and never lazily", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    expect(html).toMatch(/<link rel="preload" as="image" href="\/src\/assets\/brandestiny-footer-logo\.webp"[^>]*fetchpriority="high"/);
    const preloader = fs.readFileSync(path.join(rootDir, "src/components/Preloader.tsx"), "utf8");
    expect(preloader).toContain('fetchPriority="high"');
    expect(preloader).not.toContain('loading="lazy"');
  });
});

