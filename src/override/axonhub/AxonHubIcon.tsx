export function AxonHubIcon({ size = 20 }: { size?: number }) {
  return (
    <svg
      className="nav-item-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="2.6" />
      <circle cx="5" cy="5.5" r="1.8" />
      <circle cx="19" cy="5.5" r="1.8" />
      <circle cx="5" cy="18.5" r="1.8" />
      <circle cx="19" cy="18.5" r="1.8" />
      <path d="M6.4 6.9 10.2 10.3M17.6 6.9l-3.8 3.4M6.4 17.1l3.8-3.4M17.6 17.1l-3.8-3.4" />
    </svg>
  );
}
