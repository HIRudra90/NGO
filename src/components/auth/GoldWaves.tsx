/** Flowing gold-ribbon-on-cream backdrop used on the auth welcome screen. */
export default function GoldWaves() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      <div className="absolute inset-0 bg-gradient-to-br from-[#f7f4ee] via-[#fbfaf6] to-[#f2ede1]" />
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="goldRibbon1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f2da93" />
            <stop offset="50%" stopColor="#c99a2e" />
            <stop offset="100%" stopColor="#8a611c" />
          </linearGradient>
          <linearGradient id="goldRibbon2" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e9c35c" />
            <stop offset="100%" stopColor="#a87b1f" />
          </linearGradient>
        </defs>
        <path
          d="M-100,120 C250,40 420,260 760,180 C1100,100 1250,260 1560,150"
          stroke="url(#goldRibbon1)" strokeWidth="26" strokeLinecap="round" opacity="0.55"
        />
        <path
          d="M-100,180 C250,100 420,320 760,240 C1100,160 1250,320 1560,210"
          stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.6"
        />
        <path
          d="M-100,760 C260,840 440,640 780,720 C1120,800 1260,640 1560,740"
          stroke="url(#goldRibbon2)" strokeWidth="22" strokeLinecap="round" opacity="0.45"
        />
        <path
          d="M-100,800 C260,880 440,680 780,760 C1120,840 1260,680 1560,780"
          stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.5"
        />
      </svg>
    </div>
  );
}
