import type { SVGProps } from "react";

/**
 * The artifact's own glyphs (24×24, filled with currentColor unless noted).
 * Decorative by default (`aria-hidden`); pass `aria-label` + `role="img"` to
 * make one meaningful.
 */
type IconProps = SVGProps<SVGSVGElement>;

function Svg({ children, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" {...props}>
      {children}
    </svg>
  );
}

/** Σύνοψη (outlined heart). */
export function HeartIcon(props: IconProps) {
  return (
    <Svg fill="none" stroke="currentColor" strokeWidth={2} {...props}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
    </Svg>
  );
}

/** Έξοδα (shopping bag). */
export function BagIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 6a4 4 0 1 1 8 0h2a2 2 0 0 1 2 2l-1 11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3L4 8a2 2 0 0 1 2-2h2Zm2 0h4a2 2 0 1 0-4 0Z" />
    </Svg>
  );
}

/** Κινήσεις (list bars). */
export function ListIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 5h16v3H4V5Zm0 6h16v3H4v-3Zm0 6h10v3H4v-3Z" />
    </Svg>
  );
}

/** Τάσεις (rising line, stroked). */
export function TrendIcon(props: IconProps) {
  return (
    <Svg fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </Svg>
  );
}

/** Υποχρεώσεις / Ανά ημέρα (calendar). */
export function CalendarIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h1V3a1 1 0 0 1 1-1ZM4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9H4Z" />
    </Svg>
  );
}

/** Statements (document). */
export function DocIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 2h8l6 6v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3Zm7 1.5V8a1 1 0 0 0 1 1h4.5L13 3.5ZM7 13h10v2H7v-2Zm0 4h7v2H7v-2Z" />
    </Svg>
  );
}

/** Διαθέσιμο (wallet). */
export function WalletIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 7a3 3 0 0 1 3-3h11a1 1 0 1 1 0 2H6a1 1 0 0 0 0 2h13a2 2 0 0 1 2 2v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7Zm14 7.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
    </Svg>
  );
}

/** Μεγαλύτερη αγορά (bank building). */
export function BankIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 2 3 7v2h18V7l-9-5ZM5 11v7h3v-7H5Zm5.5 0v7h3v-7h-3ZM16 11v7h3v-7h-3ZM3 20v2h18v-2H3Z" />
    </Svg>
  );
}

/** The `›` disclosure chevron used on cards and rows. */
export function ChevronGlyph({ className }: { className?: string }) {
  return (
    <span className={className} aria-hidden="true">
      ›
    </span>
  );
}
