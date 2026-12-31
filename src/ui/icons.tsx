/** Two posts and a floor make a U; the bug standing between them makes it an H. */
export function Logo({ className = 'logo' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 3.5V14a8 8 0 0 0 16 0V3.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M4 11h16" stroke="currentColor" strokeWidth="1.8" />
      <path d="m10.4 6.2-1.3-2M13.6 6.2l1.3-2" stroke="var(--blue)" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="12" cy="11" rx="4" ry="5" fill="var(--blue)" />
    </svg>
  )
}

export const ArrowOut = () => (
  <svg className="icon" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2.5 9.5 9.2 2.8M4 2.6h5.4V8" stroke="currentColor" strokeWidth="1.3" />
  </svg>
)
export const Arrow = ({ back = false }: { back?: boolean }) => (
  <svg className="icon icon--lg" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M1.5 8h12.6M9.6 3.4 14.2 8l-4.6 4.6" stroke="currentColor" strokeWidth="1.3" />
  </svg>
)
export const Cross = () => (
  <svg className="icon" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="m1.5 1.5 9 9m0-9-9 9" stroke="currentColor" strokeWidth="1.3" />
  </svg>
)
export const Bug = () => (
  <svg className="icon icon--bug" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
    <path d="M12 7c3 0 5 2.6 5 6.2S15 20 12 20s-5-3.2-5-6.8S9 7 12 7ZM12 7v13M9.5 7.5 8 4M14.5 7.5 16 4M7 12H3.5M20.5 12H17M7.8 16.6l-3 2M16.2 16.6l3 2M7.5 9.5 5 7.5M16.5 9.5l2.5-2" />
  </svg>
)
export const SoundBars = () => (
  <svg className="icon icon--sound" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
    <path className="bar" d="M3 6.5v3" /><path className="bar" d="M6.3 4v8" /><path className="bar" d="M9.7 5.5v5" /><path className="bar" d="M13 3v10" />
    <path className="slash" d="M1.5 13.5 14.5 2.5" />
  </svg>
)

const tab = (d: string) => () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
/** The bottom bar, by section id. */
export const TAB_ICONS: Record<string, () => React.JSX.Element> = {
  home: tab('M4 10.8 12 4l8 6.8V19a1 1 0 0 1-1 1h-4.6v-5.4H9.6V20H5a1 1 0 0 1-1-1z'),
  about: tab('M12 11.6a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6M4.8 20c.5-3.6 3.4-5.6 7.2-5.6s6.7 2 7.2 5.6'),
  skills: tab('M6 8.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M18 10.7a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M10.5 20a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M8.2 6.6l7.6 1.5M6.9 8.3l2.7 7.5M16.6 10.3l-4.5 5.8'),
  journey: tab('M6 20.5V3.8M6 4.8h11.5l-2.6 3.9 2.6 3.9H6'),
  work: tab('M4 5h16v10.5H4zM9 20h6M12 15.5V20'),
  contact: tab('M4 6h16v12H4zM4.5 6.7 12 12.6l7.5-5.9'),
}
