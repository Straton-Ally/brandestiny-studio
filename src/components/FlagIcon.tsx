export const FlagIcon = ({
  country,
  className = "h-[18px] w-[30px] shrink-0 rounded-sm",
}: {
  country: "uk" | "us";
  className?: string;
}) => {
  if (country === "uk") {
    return (
      <svg viewBox="0 0 60 36" className={className} aria-hidden="true">
        <rect width="60" height="36" rx="3" fill="#012169" />
        <path d="M0 0l60 36M60 0 0 36" stroke="#fff" strokeWidth="8" />
        <path d="M0 0l60 36M60 0 0 36" stroke="#C8102E" strokeWidth="4" />
        <path d="M30 0v36M0 18h60" stroke="#fff" strokeWidth="12" />
        <path d="M30 0v36M0 18h60" stroke="#C8102E" strokeWidth="7" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 60 36" className={className} aria-hidden="true">
      <rect width="60" height="36" rx="3" fill="#fff" />
      <path
        d="M0 1.4h60M0 6.9h60M0 12.5h60M0 18h60M0 23.5h60M0 29.1h60M0 34.6h60"
        stroke="#B22234"
        strokeWidth="2.8"
      />
      <rect width="24" height="19.4" fill="#3C3B6E" />
      <path
        d="M4 3.5h1M9 3.5h1M14 3.5h1M19 3.5h1M6.5 7.5h1M11.5 7.5h1M16.5 7.5h1M4 11.5h1M9 11.5h1M14 11.5h1M19 11.5h1M6.5 15.5h1M11.5 15.5h1M16.5 15.5h1"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
};
