interface NexusLogoProps {
  size?: number;
  className?: string;
}

export function NexusLogo({ size = 28, className = '' }: NexusLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="16"
        cy="16"
        r="12"
        stroke="var(--border-strong)"
        strokeWidth="1.25"
        strokeDasharray="2 2.5"
      />
      <path
        d="M16 4L28 16L16 28L4 16L16 4Z"
        stroke="var(--accent)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        fill="var(--accent-soft)"
      />
      <circle cx="16" cy="4" r="2.2" fill="var(--app-codex)" />
      <circle cx="28" cy="16" r="2.2" fill="var(--app-archive)" />
      <circle cx="16" cy="28" r="2.2" fill="var(--app-chronicle)" />
      <circle cx="4" cy="16" r="2.2" fill="var(--app-tracker)" />
      <circle cx="16" cy="16" r="3" fill="var(--text)" />
    </svg>
  );
}
