import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import seoConfig from "@/data/seo.json";
import { usePageSeo, type SeoRouteKey } from "@/lib/seo";
import AboutSection from "@/components/AboutSection";
import Services from "@/pages/Services";
import CaseStudies from "@/pages/CaseStudies";
import Blog from "@/pages/Blog";
import LetsConnect from "@/pages/LetsConnect";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import RefundPolicy from "@/pages/RefundPolicy";
import NotFound from "@/pages/NotFound";

const rootDir = path.resolve(__dirname, "../..");

if (typeof IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
    root = null;
    rootMargin = "";
    thresholds = [];
  } as unknown as typeof IntersectionObserver;
}

if (typeof ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

const SeoHarness = ({ route }: { route: SeoRouteKey }) => {
  usePageSeo({ route });
  return null;
};

describe("Technical SEO audit compliance", () => {
  beforeEach(() => {
    cleanup();
    document.head.innerHTML = "";
    document.title = "";
  });

  it("defines unique titles, meta descriptions, canonical URLs, and H1s for all routes", () => {
    const routes = Object.values(seoConfig.routes);
    const titles = new Set(routes.map((r) => r.title));
    const descriptions = new Set(routes.map((r) => r.description));
    const canonicals = new Set(routes.map((r) => r.canonical));

    expect(routes.length).toBe(7);
    expect(titles.size).toBe(routes.length);
    expect(descriptions.size).toBe(routes.length);
    expect(canonicals.size).toBe(routes.length);

    for (const route of routes) {
      expect(route.canonical.startsWith("https://www.brandestiny.co.uk")).toBe(true);
      expect(route.h1.trim().length).toBeGreaterThan(3);
      expect(route.description.length).toBeGreaterThanOrEqual(110);
      expect(route.description.length).toBeLessThanOrEqual(165);
    }
  });

  it("updates document title, description, canonical, and robots via usePageSeo", () => {
    const routeKeys = Object.keys(seoConfig.routes) as SeoRouteKey[];

    for (const routeKey of routeKeys) {
      cleanup();
      render(<SeoHarness route={routeKey} />);
      const expected = seoConfig.routes[routeKey];

      expect(document.title).toBe(expected.title);
      expect(
        document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content,
      ).toBe(expected.description);
      expect(
        document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
      ).toBe(expected.canonical);
      expect(
        document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content,
      ).toBe("index, follow");
    }
  });

  it("renders exactly one H1 heading on each page component", () => {
    const cases: Array<{ name: string; ui: JSX.Element }> = [
      { name: "Home AboutSection", ui: <AboutSection /> },
      { name: "Services", ui: <Services /> },
      { name: "CaseStudies", ui: <CaseStudies /> },
      { name: "Blog", ui: <Blog /> },
      { name: "LetsConnect", ui: <LetsConnect /> },
      { name: "PrivacyPolicy", ui: <PrivacyPolicy /> },
      { name: "RefundPolicy", ui: <RefundPolicy /> },
      { name: "NotFound", ui: <NotFound /> },
    ];

    for (const testCase of cases) {
      cleanup();
      const { container } = render(<MemoryRouter>{testCase.ui}</MemoryRouter>);
      const h1s = container.querySelectorAll("h1");
      expect(h1s.length, `${testCase.name} should render 1 <h1>`).toBe(1);
      expect(h1s[0].textContent?.trim().length).toBeGreaterThan(2);
    }
  });

  it("provides valid XML sitemap with all canonical URLs", () => {
    const sitemap = fs.readFileSync(path.join(rootDir, "public/sitemap.xml"), "utf8");
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(sitemap).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');

    for (const route of Object.values(seoConfig.routes)) {
      expect(sitemap).toContain(`<loc>${route.canonical}</loc>`);
    }
  });

  it("declares XML sitemap in robots.txt", () => {
    const robots = fs.readFileSync(path.join(rootDir, "public/robots.txt"), "utf8");
    expect(robots).toContain("Sitemap: https://www.brandestiny.co.uk/sitemap.xml");
  });

  it("provides structured Markdown llms.txt following llmstxt.org format", () => {
    const llms = fs.readFileSync(path.join(rootDir, "public/llms.txt"), "utf8");
    expect(llms.startsWith("# Brandestiny\n")).toBe(true);
    expect(llms).toContain("\n> ");
    expect(llms).toContain("## Core Pages");
    expect(llms).toContain("## Services");
    expect(llms).toContain("https://www.brandestiny.co.uk/sitemap.xml");
  });

  it("configures HTTPS 301 redirect, strict XML/TXT routes, and security headers in nginx.conf", () => {
    const nginx = fs.readFileSync(path.join(rootDir, "nginx.conf"), "utf8");
    expect(nginx).toContain("return 301 https://www.brandestiny.co.uk$canonical_uri;");
    expect(nginx).toContain("location = /sitemap.xml");
    expect(nginx).toContain("default_type application/xml;");
    expect(nginx).toContain("Strict-Transport-Security");
    expect(nginx).toContain("Content-Security-Policy");
    expect(nginx).toContain("X-Frame-Options");
    expect(nginx).toContain("Referrer-Policy");
  });

  it("301-redirects alias domains (.co, apex .co.uk) and non-canonical paths to www.brandestiny.co.uk", () => {
    const nginx = fs.readFileSync(path.join(rootDir, "nginx.conf"), "utf8");
    expect(nginx).toContain(String.raw`~*^brandestiny\.co\.uk$     1;`);
    expect(nginx).toContain(String.raw`~*^(www\.)?brandestiny\.co$ 1;`);
    expect(nginx).toContain("return 301 https://www.brandestiny.co.uk$canonical_uri;");
  });

  it("serves only known routes and returns a real 404 for everything else", () => {
    const nginx = fs.readFileSync(path.join(rootDir, "nginx.conf"), "utf8");
    expect(nginx).toContain("error_page 404 /404.html;");
    expect(nginx).not.toContain("$uri/index.html /index.html");

    const routeMatch = nginx.match(/location ~ \^\/\(([^)]+)\)\$/);
    expect(routeMatch).not.toBeNull();
    const nginxRoutes = new Set(routeMatch![1].split("|").map((r) => `/${r}`));
    const seoRoutes = Object.values(seoConfig.routes)
      .map((r) => r.path)
      .filter((p) => p !== "/");
    expect(nginxRoutes).toEqual(new Set(seoRoutes));
  });

  it("prerenders a noindex 404 page", () => {
    const script = fs.readFileSync(path.join(rootDir, "scripts/prerender-seo.mjs"), "utf8");
    expect(script).toContain('"404.html"');
    expect(script).toContain('robots: "noindex, nofollow"');
  });

  it("never links internally to the secondary brandestiny.co website domain", () => {
    const offenders: string[] = [];
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
      );
    for (const file of [...walk(path.join(rootDir, "src")), ...walk(path.join(rootDir, "public")), path.join(rootDir, "index.html")]) {
      if (!/\.(tsx?|json|html|txt|xml)$/.test(file)) continue;
      const text = fs.readFileSync(file, "utf8");
      if (/(href|src|content|<loc>)=?["']?https?:\/\/(www\.)?brandestiny\.co(?!\.uk)(?=[/"'\s<]|$)/.test(text)) offenders.push(path.relative(rootDir, file));
    }
    expect(offenders).toEqual([]);
  });
});

