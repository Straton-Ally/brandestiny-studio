import { useEffect } from "react";
import seoConfig from "@/data/seo.json";

export type SeoRouteKey = keyof typeof seoConfig.routes;

type PageSeoOptions = {
  route?: SeoRouteKey;
  title?: string;
  description?: string;
  canonical?: string;
  robots?: string;
  ogType?: string;
};

const upsertMeta = (
  selector: string,
  attrName: "name" | "property",
  attrValue: string,
  content: string,
) => {
  let meta = document.querySelector<HTMLMetaElement>(selector);
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute(attrName, attrValue);
    document.head.appendChild(meta);
  }
  meta.content = content;
};

const upsertCanonical = (href: string | null) => {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = href;
};

export const getRouteSeo = (route: SeoRouteKey) => seoConfig.routes[route];

export const usePageSeo = ({
  route,
  title,
  description,
  canonical,
  robots,
  ogType,
}: PageSeoOptions) => {
  const base = route ? seoConfig.routes[route] : undefined;
  const resolvedTitle = title ?? base?.title ?? `${seoConfig.siteName} | Digital Design Studio`;
  const resolvedDescription = description ?? base?.description ?? "";
  const resolvedCanonical =
    canonical !== undefined ? canonical : (base?.canonical ?? null);
  const resolvedRobots = robots ?? base?.robots ?? "index, follow";
  const resolvedOgType = ogType ?? base?.ogType ?? "website";

  useEffect(() => {
    document.title = resolvedTitle;

    if (resolvedDescription) {
      upsertMeta('meta[name="description"]', "name", "description", resolvedDescription);
      upsertMeta('meta[property="og:description"]', "property", "og:description", resolvedDescription);
      upsertMeta('meta[name="twitter:description"]', "name", "twitter:description", resolvedDescription);
    }

    upsertMeta('meta[name="robots"]', "name", "robots", resolvedRobots);
    upsertMeta('meta[property="og:title"]', "property", "og:title", resolvedTitle);
    upsertMeta('meta[property="og:type"]', "property", "og:type", resolvedOgType);
    upsertMeta('meta[name="twitter:title"]', "name", "twitter:title", resolvedTitle);

    if (resolvedCanonical) {
      upsertCanonical(resolvedCanonical);
      upsertMeta('meta[property="og:url"]', "property", "og:url", resolvedCanonical);
    } else {
      upsertCanonical(null);
    }
  }, [
    resolvedCanonical,
    resolvedDescription,
    resolvedOgType,
    resolvedRobots,
    resolvedTitle,
  ]);
};
