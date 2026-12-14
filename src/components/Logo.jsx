export default function Logo({ compact = false }) {
  return (
    <span className="group flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center">
        <span className="absolute inset-0 rounded-xl bg-brand-500/40 blur-md transition group-hover:bg-brand-500/70" />
        <svg viewBox="0 0 64 64" className="relative h-9 w-9" aria-hidden>
          <defs>
            <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ff4d5a" />
              <stop offset="1" stopColor="#b20710" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill="#120608" />
          <path d="M22 14h20a6 6 0 0 1 6 6v4a4 4 0 0 0 0 8v12a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V32a4 4 0 0 0 0-8v-4a6 6 0 0 1 6-6z" fill="url(#lg)" />
          <path d="M28 24l12 8-12 8z" fill="#fff" />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-xl font-extrabold tracking-tight text-white">
          Shruthi<span className="text-gradient-brand">Flix</span>
        </span>
      )}
    </span>
  );
}
