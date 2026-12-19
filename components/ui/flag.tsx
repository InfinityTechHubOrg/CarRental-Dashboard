import { memo } from "react";
import { cn } from "@/lib/utils";

const H = (a: string, b: string, c: string) => (
  <>
    <rect width="30" height="6.67" fill={a} />
    <rect y="6.67" width="30" height="6.67" fill={b} />
    <rect y="13.33" width="30" height="6.67" fill={c} />
  </>
);
const V = (a: string, b: string, c: string) => (
  <>
    <rect width="10" height="20" fill={a} />
    <rect x="10" width="10" height="20" fill={b} />
    <rect x="20" width="10" height="20" fill={c} />
  </>
);
const star = (cx: number, cy: number, r: number, fill: string) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.42 : r;
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
  }).join(" ");
  return <polygon points={pts} fill={fill} />;
};

const FLAGS: Record<string, React.ReactNode> = {
  AE: (<>{H("#00732F", "#FFFFFF", "#000000")}<rect width="8" height="20" fill="#FF0000" /></>),
  IN: (<>{H("#FF9933", "#FFFFFF", "#138808")}<circle cx="15" cy="10" r="2.2" fill="none" stroke="#000080" strokeWidth="0.7" /></>),
  GB: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.4" />
      <path d="M15 0V20M0 10H30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0V20M0 10H30" stroke="#C8102E" strokeWidth="3.4" />
    </>
  ),
  IT: V("#009246", "#FFFFFF", "#CE2B37"),
  EG: (<>{H("#CE1126", "#FFFFFF", "#000000")}<circle cx="15" cy="10" r="1.6" fill="#C09300" /></>),
  RU: H("#FFFFFF", "#0039A6", "#D52B1E"),
  MA: (<><rect width="30" height="20" fill="#C1272D" />{star(15, 10.4, 4.4, "#006233")}</>),
  DE: H("#000000", "#DD0000", "#FFCE00"),
  PK: (<><rect width="30" height="20" fill="#01411C" /><rect width="7.5" height="20" fill="#fff" /><circle cx="19" cy="10" r="4.6" fill="#fff" /><circle cx="20.4" cy="9" r="4" fill="#01411C" /></>),
  NG: V("#008751", "#FFFFFF", "#008751"),
  FR: V("#0055A4", "#FFFFFF", "#EF4135"),
  PH: (<><rect width="30" height="10" fill="#0038A8" /><rect y="10" width="30" height="10" fill="#CE1126" /><polygon points="0,0 13,10 0,20" fill="#fff" /><circle cx="4.2" cy="10" r="1.6" fill="#FCD116" /></>),
  US: (
    <>
      {Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 2.86} width="30" height="1.43" fill="#B22234" />)}
      <rect y="1.43" width="30" height="17.14" fill="none" />
      {Array.from({ length: 6 }, (_, i) => <rect key={`w${i}`} y={i * 2.86 + 1.43} width="30" height="1.43" fill="#fff" />)}
      <rect width="13" height="10" fill="#3C3B6E" />
    </>
  ),
  SE: (<><rect width="30" height="20" fill="#006AA7" /><rect x="9" width="3.4" height="20" fill="#FECC00" /><rect y="8.3" width="30" height="3.4" fill="#FECC00" /></>),
  SA: (<><rect width="30" height="20" fill="#006C35" /><rect x="8" y="13" width="14" height="1" fill="#fff" /><rect x="9" y="6" width="12" height="4" rx="1" fill="#fff" opacity="0.85" /></>),
  IE: V("#169B62", "#FFFFFF", "#FF883E"),
  LB: (<><rect width="30" height="20" fill="#fff" /><rect width="30" height="5" fill="#ED1C24" /><rect y="15" width="30" height="5" fill="#ED1C24" /><polygon points="15,6.5 19,13 11,13" fill="#00A651" /></>),
  CN: (<><rect width="30" height="20" fill="#DE2910" />{star(6, 6, 3.4, "#FFDE00")}{star(11, 2.6, 1, "#FFDE00")}{star(13, 5, 1, "#FFDE00")}{star(13, 8, 1, "#FFDE00")}{star(11, 10.4, 1, "#FFDE00")}</>),
  NL: H("#AE1C28", "#FFFFFF", "#21468B"),
  JO: (<>{H("#000000", "#FFFFFF", "#007A3D")}<polygon points="0,0 13,10 0,20" fill="#CE1126" /></>),
  AT: H("#ED2939", "#FFFFFF", "#ED2939"),
  PS: (<>{H("#000000", "#FFFFFF", "#007A3D")}<polygon points="0,0 11,10 0,20" fill="#CE1126" /></>),
  LK: (<><rect width="30" height="20" fill="#FFBE29" /><rect x="1.5" y="1.5" width="3.5" height="17" fill="#00534E" /><rect x="5" y="1.5" width="3.5" height="17" fill="#EB7400" /><rect x="10" y="1.5" width="18.5" height="17" fill="#8D153A" /></>),
  KZ: (<><rect width="30" height="20" fill="#00AFCA" /><circle cx="15" cy="9" r="3.4" fill="#FEC50C" /><rect x="11" y="13.6" width="8" height="1.2" fill="#FEC50C" /></>),
  KE: (<>{H("#000000", "#BB0000", "#006600")}<rect y="6" width="30" height="0.9" fill="#fff" /><rect y="13.1" width="30" height="0.9" fill="#fff" /></>),
};

export const Flag = memo(function Flag({ code, className, title }: { code: string; className?: string; title?: string }) {
  const f = FLAGS[code];
  return (
    <span className={cn("inline-flex items-center gap-1", className)} title={title}>
      {f ? (
        <svg viewBox="0 0 30 20" className="h-[11px] w-[16.5px] shrink-0 overflow-hidden rounded-[2px] ring-1 ring-line/15" aria-hidden>
          {f}
        </svg>
      ) : null}
      <span className="font-mono text-[10px] tracking-wider text-muted">{code}</span>
    </span>
  );
});
