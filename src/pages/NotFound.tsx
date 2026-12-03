import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { usePageSeo } from "@/lib/seo";

const NotFound = () => {
  const location = useLocation();

  usePageSeo({
    title: "Page Not Found (404) | Brandestiny",
    description:
      "The requested page could not be found on Brandestiny.co.uk. Return to the homepage or explore our digital design and development services.",
    canonical: "",
    robots: "noindex, nofollow",
  });

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404 — Page Not Found</h1>
        <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          Return to Home
        </a>
      </div>
    </main>
  );
};

export default NotFound;
