// The Hostelry mark (roof + chimney + bowl), drawn in the current text colour
// so it follows light/dark mode and a client's brand colour.
export default function HostelryLogo({ className = 'w-10 h-10', title = 'Hostelry' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="225 315 575 375" className={className} role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
      <path d="M255 600 L493 368 L634 500" fill="none" stroke="currentColor" strokeWidth="54" strokeLinejoin="round" strokeLinecap="square" />
      <rect x="588" y="372" width="37" height="90" rx="5" fill="currentColor" />
      <path d="M460 510 A162 162 0 0 0 784 510 L707 510 A85 85 0 0 1 537 510 Z" fill="currentColor" />
    </svg>
  );
}
