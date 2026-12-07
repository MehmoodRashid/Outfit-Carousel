const Svg = ({ w, h, vb = '0 0 24 24', d, sw, className }) => (
  <svg className={className} width={w} height={h} viewBox={vb} fill="none" stroke="currentColor" strokeWidth={sw}
       strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={d} /></svg>
);

export const Plus = () => <Svg className="rw__i-plus" w={20} h={20} sw={1.3} d="M12 4v16M4 12h16" />;
export const Check = () => <Svg className="rw__i-check" w={20} h={20} sw={1.5} d="M4.5 12.5l5 5L19.5 7" />;
export const Spin = ({ size, sw }) => <Svg className="rw__i-spin" w={size} h={size} sw={sw} d="M12 3a9 9 0 1 1-9 9" />;
export const Close = () => <Svg w={16} h={16} sw={1.5} d="M5 5l14 14M19 5L5 19" />;
export const ArrowLeft = () => <Svg w={26} h={14} vb="0 0 26 14" sw={1.3} d="M25 7H1M7 1L1 7l6 6" />;
export const ArrowRight = () => <Svg w={26} h={14} vb="0 0 26 14" sw={1.3} d="M1 7h24M19 1l6 6-6 6" />;
export const CtaArrow = () => <Svg className="rw__i-arrow" w={22} h={12} vb="0 0 26 14" sw={1.4} d="M1 7h24M19 1l6 6-6 6" />;
export const Play = () => <svg className="rw__i-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>;
export const Pause = () => <svg className="rw__i-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" /></svg>;
export const BagIcon = () => (
  <svg width="22" height="24" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
    <path d="M4 8h16l1 16H3L4 8zM8 8V6a4 4 0 0 1 8 0v2" />
  </svg>
);
