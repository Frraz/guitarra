/** Palheta de guitarra — a marca do app. */
export function PickMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 36" aria-hidden className={className}>
      <path
        d="M16 35c-2.6 0-13.8-14.6-14.9-22C.3 7.4 6.6 1 16 1s15.7 6.4 14.9 12C29.8 20.4 18.6 35 16 35Z"
        fill="var(--primary)"
      />
      <path
        d="M16 31c-1.6 0-9.9-11.5-10.7-17.4C4.7 9.3 9.4 5 16 5"
        fill="none"
        stroke="rgb(255 255 255 / 0.35)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}
