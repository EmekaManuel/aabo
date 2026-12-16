/** Aabo icon set: 24px grid, stroke 1.6, round caps and joins, currentColor. Decorative by default (aria-hidden). */
import type { SVGProps } from "react";

const P = {
  check: "M5 12.5l4.2 4.2L19 7",
  "check-circle": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.2 12.3l2.6 2.6 5-5.4",
  alert: "M12 4.2 2.9 19.5h18.2L12 4.2zM12 10v4.2M12 16.9v.1",
  "x-circle": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6",
  "minus-circle": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 12h7",
  "circle-dashed": "M10.6 3.1a9 9 0 0 1 2.8 0M17.1 4.6a9 9 0 0 1 2 2M20.9 10.6a9 9 0 0 1 0 2.8M19.4 17.1a9 9 0 0 1-2 2M13.4 20.9a9 9 0 0 1-2.8 0M6.9 19.4a9 9 0 0 1-2-2M3.1 13.4a9 9 0 0 1 0-2.8M4.6 6.9a9 9 0 0 1 2-2",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2",
  lock: "M6.5 10.5h11v9.5h-11zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5",
  unlock: "M6.5 10.5h11v9.5h-11zM8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2",
  book: "M4.5 5.5c2.5-1 5-1 7.5.5v13c-2.5-1.5-5-1.5-7.5-.5zM19.5 5.5c-2.5-1-5-1-7.5.5v13c2.5-1.5 5-1.5 7.5-.5z",
  phone: "M8.6 3.8 6 4.2c-1 .2-1.7 1.1-1.6 2.1.7 7 6.3 12.6 13.3 13.3 1 .1 1.9-.6 2.1-1.6l.4-2.6-4-1.7-1.8 2c-2.4-1.1-4.3-3-5.4-5.4l2-1.8z",
  message: "M4.5 5.5h15v10h-9l-4.5 3.5v-3.5h-1.5z",
  users: "M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3.5 19.5c.4-3.2 2.6-5.3 5.5-5.3s5.1 2.1 5.5 5.3M15.5 4.8a3.2 3.2 0 0 1 0 6M17.2 14.4c1.9.6 3.1 2.4 3.3 5.1",
  calendar: "M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5V7M15.5 3.5V7",
  "arrow-right": "M5 12h14M13.5 6.5 19 12l-5.5 5.5",
  "arrow-up-right": "M7.5 16.5l9-9M9 7.5h7.5V15",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  sun: "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v1.8M12 19.7v1.8M4.6 4.6l1.3 1.3M18.1 18.1l1.3 1.3M2.5 12h1.8M19.7 12h1.8M4.6 19.4l1.3-1.3M18.1 5.9l1.3-1.3",
  moon: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.2 10.5v6M13.8 10.5v6",
  copy: "M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4",
  download: "M12 4v11M7 10.5l5 5 5-5M5 19.5h14",
  mail: "M3.5 6h17v12h-17zM3.8 6.4 12 13l8.2-6.6",
  image: "M4 5h16v14H4zM4 15.5l4.5-4.5 4 4 2.5-2.5L20 17.5M15 9.5h.01",
  timeline: "M6 4v16M6 7h12M6 12h8M6 17h10",
  layers: "M12 4 3.5 8.5 12 13l8.5-4.5L12 4zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5",
  route: "M6 18.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 14.5V10a4 4 0 0 1 4-4h6M18 9.5V14a4 4 0 0 1-4 4H8",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4M12 16.8v.1",
  menu: "M4 7h16M4 12h16M4 17h16",
  x: "M6 6l12 12M18 6 6 18",
  "chevron-right": "M9.5 6l6 6-6 6",
  "chevron-down": "M6 9.5l6 6 6-6",
  upload: "M12 15.5V4.5M7 9l5-5 5 5M5 19.5h14",
  file: "M6.5 3.5h7.5l4.5 4.5v12.5h-12zM13.5 3.5V8.5h5",
  scale: "M12 4v16M7 20h10M5 7.5h14M5 7.5l-2.5 6a3 3 0 0 0 5 0zM19 7.5l-2.5 6a3 3 0 0 0 5 0z",
  eye: "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z",
  "eye-off": "M3.5 3.5l17 17M10 6c.6-.1 1.3-.2 2-.2 6 0 9.5 6.2 9.5 6.2a16 16 0 0 1-2.7 3.4M6.6 7.4C4 9.1 2.5 12 2.5 12s3.5 6.2 9.5 6.2c1.6 0 3-.4 4.2-1",
  play: "M8 5.5v13l10.5-6.5z",
  sparkle: "M12 4v16M4 12h16",
  command: "M9 6.5a2.5 2.5 0 1 0-2.5 2.5H9zM9 9h6v6H9zM15 6.5A2.5 2.5 0 1 1 17.5 9H15zM9 17.5A2.5 2.5 0 1 1 6.5 15H9zM15 17.5a2.5 2.5 0 1 0 2.5-2.5H15z",
  receipt: "M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3zM9 8h6M9 11.5h6M9 15h3",
  send: "M20.5 3.5 10 14M20.5 3.5l-6.5 17-4-6.5-6.5-4z",
  shield: "M12 3.5 5 6.2v5.3c0 4.4 3 7.9 7 9 4-1.1 7-4.6 7-9V6.2L12 3.5zM9 12l2.2 2.2L15.5 10",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.8v.1",
  dot: "M12 13.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4z",
} satisfies Record<string, string>;
export type IconName = keyof typeof P;

export function Icon({ name, size = 16, strokeWidth = 1.6, label, ...rest }: { name: IconName; size?: number; strokeWidth?: number; label?: string } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label} {...rest}>
      <path d={P[name]} />
    </svg>
  );
}
