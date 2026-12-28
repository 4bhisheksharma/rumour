/** The site's mark, the same shape as public/favicon.svg. */
export function Mark() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="currentColor" d="M25 4a21 21 0 1 1-8 40.4L5 48l2.2-12.8A21 21 0 0 1 25 4Z"/>
      <circle fill="var(--mark, #e2502e)" cx="51" cy="51" r="9"/>
    </svg>
  )
}
