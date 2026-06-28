/** Brushed-metal silver/white backdrop for the admin login screen — mirrors the
 * GoldWaves component used on the donor/NGO auth pages, but in a chrome palette. */
export default function SilverWaves() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="absolute inset-0 bg-gradient-to-br from-[#eef1f4] via-[#f7f8fa] to-[#dde3e9]" />
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="silverRibbon1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#aab4bf" />
            <stop offset="100%" stopColor="#5c6773" />
          </linearGradient>
          <linearGradient id="silverRibbon2" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cfd6dd" />
            <stop offset="100%" stopColor="#7a8694" />
          </linearGradient>
        </defs>
        <path
          d="M-100,140 C260,50 430,280 770,190 C1110,100 1260,280 1560,160"
          stroke="url(#silverRibbon1)" strokeWidth="28" strokeLinecap="round" opacity="0.6"
        />
        <path
          d="M-100,200 C260,120 430,340 770,250 C1110,160 1260,340 1560,220"
          stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.7"
        />
        <path
          d="M-100,740 C270,830 450,620 790,710 C1130,800 1270,620 1560,730"
          stroke="url(#silverRibbon2)" strokeWidth="24" strokeLinecap="round" opacity="0.5"
        />
        <path
          d="M-100,780 C270,870 450,660 790,750 C1130,840 1270,660 1560,770"
          stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.55"
        />
      </svg>
    </div>
  );
}
