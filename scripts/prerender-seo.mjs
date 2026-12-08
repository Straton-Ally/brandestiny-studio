import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const seoPath = path.join(rootDir, "src", "data", "seo.json");

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const renderRouteBody = (route) => {
  const sectionsHtml = (route.sections || [])
    .map((section) => {
      const paragraphs = (section.paragraphs || [])
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("");
      const items =
        section.items && section.items.length
          ? `<ul>${section.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
          : "";
      return `<section><h2>${escapeHtml(section.heading)}</h2>${paragraphs}${items}</section>`;
    })
    .join("");

  return [
    `<header>`,
    `<nav aria-label="Primary">`,
    `<a href="/">Home</a>`,
    `<a href="/services">Services</a>`,
    `<a href="/case-studies">Case Studies</a>`,
    `<a href="/blog">Blog</a>`,
    `<a href="/lets-connect">Let's Connect</a>`,
    `</nav>`,
    `</header>`,
    `<main>`,
    `<h1>${escapeHtml(route.h1)}</h1>`,
    `<p>${escapeHtml(route.lead)}</p>`,
    sectionsHtml,
    `</main>`,
    `<footer>`,
    `<p>Brandestiny Ltd (Company No. 16558368) — Doncaster, UK &amp; Sherman Oaks, USA — <a href="mailto:info@brandestiny.co">info@brandestiny.co</a></p>`,
    `<nav aria-label="Legal">`,
    `<a href="/privacy-policy">Privacy Policy</a>`,
    `<a href="/refund-policy">Refund Policy</a>`,
    `</nav>`,
    `</footer>`,
  ].join("");
};

const injectMeta = (template, route) => {
  const title = escapeHtml(route.title);
  const description = escapeHtml(route.description);
  const canonical = escapeHtml(route.canonical);
  const robots = escapeHtml(route.robots || "index, follow");
  const ogType = escapeHtml(route.ogType || "website");

  return template
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${description}" />`,
    )
    .replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${robots}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${canonical}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${title}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${description}" />`,
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${ogType}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${canonical}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${title}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${description}" />`,
    )
    .replace(
      /<div id="root"><\/div>/i,
      `<div id="root">${renderRouteBody(route)}</div>`,
    );
};

const main = () => {
  const indexHtmlPath = path.join(distDir, "index.html");
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(`Missing built index.html at ${indexHtmlPath}`);
  }

  const template = fs.readFileSync(indexHtmlPath, "utf8");
  const seo = JSON.parse(fs.readFileSync(seoPath, "utf8"));

  for (const route of Object.values(seo.routes)) {
    const html = injectMeta(template, route);
    const outPath =
      route.path === "/"
        ? indexHtmlPath
        : path.join(distDir, route.path.replace(/^\/+/, ""), "index.html");

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, html, "utf8");
    console.log(`[prerender-seo] wrote ${path.relative(rootDir, outPath)}`);
  }

  // 404 page served by nginx (error_page 404) with a real 404 status: noindex, no canonical.
  const notFound = {
    title: "Page Not Found (404) | Brandestiny",
    description:
      "The requested page could not be found on Brandestiny.co.uk. Return to the homepage or explore our digital design and development services.",
    robots: "noindex, nofollow",
    canonical: "",
    h1: "404 — Page Not Found",
    lead: "The page you are looking for does not exist or has moved.",
    sections: [],
  };
  const notFoundHtml = injectMeta(template, notFound)
    .replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, "")
    .replace(/\s*<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, "");
  const notFoundPath = path.join(distDir, "404.html");
  fs.writeFileSync(notFoundPath, notFoundHtml, "utf8");
  console.log(`[prerender-seo] wrote ${path.relative(rootDir, notFoundPath)}`);

  // SPA shell for app-only routes (/brief, /admin): noindex, no canonical, empty root.
  const appShell = injectMeta(template, {
    title: "Project Brief | Brandestiny",
    description: "Tell Brandestiny about your project.",
    robots: "noindex, nofollow",
    canonical: "",
    h1: "",
    lead: "",
    sections: [],
  })
    .replace(/<div id="root">[\s\S]*?<\/div>/i, '<div id="root"></div>')
    .replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, "")
    .replace(/\s*<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, "");
  const appShellPath = path.join(distDir, "app.html");
  fs.writeFileSync(appShellPath, appShell, "utf8");
  console.log(`[prerender-seo] wrote ${path.relative(rootDir, appShellPath)}`);
};

main();
