export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="18" cy="18" r="16" stroke="#123D2C" strokeWidth="2.5" strokeDasharray="72 28" strokeLinecap="round" transform="rotate(-35 18 18)" />
      <path d="M18 8C14.2 12.2 12 16 12 19.6C12 23.1 14.7 26 18 26C21.3 26 24 23.1 24 19.6C24 16 21.8 12.2 18 8Z" fill="#16865B" />
      <path d="M18 14V25.5" stroke="#DDF4E7" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="29.5" cy="10.5" r="2.8" fill="#F49A43" />
    </svg>
  );
}
