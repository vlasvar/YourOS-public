import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import styles from "./glass.module.css";

export type HeroProps = {
  /** "OWNER". */
  name: string;
  /** Pink line under the name, e.g. "Οικονομικά". A `›` is appended when `subtitleHref` is set. */
  subtitle?: ReactNode;
  subtitleHref?: string;
  /** Sync line, e.g. "Ενημέρωση: Σήμερα στις 06:47". */
  sync?: ReactNode;
  /** Image path (e.g. "/avatar.jpg"); without it the initial is shown. */
  avatarSrc?: string;
  avatarAlt?: string;
  /** Controls at the top right (the Quick Add "+"). */
  action?: ReactNode;
};

/** The header over the glow: avatar (112px, 76px ≤520px), name, subtitle, sync line. */
export function Hero({ name, subtitle, subtitleHref, sync, avatarSrc, avatarAlt = "", action }: HeroProps) {
  return (
    <header className={styles.hero}>
      {avatarSrc ? (
        <Image className={styles.avatar} src={avatarSrc} alt={avatarAlt} width={112} height={112} priority />
      ) : (
        <span className={`${styles.avatar} ${styles.avatarFallback}`} aria-hidden="true">
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <div className={styles.heroText}>
        <h1 className={styles.heroName}>{name}</h1>
        {subtitle ? (
          <p className={styles.heroSub}>
            {subtitleHref ? (
              <Link href={subtitleHref} prefetch={false}>
                {subtitle} ›
              </Link>
            ) : (
              subtitle
            )}
          </p>
        ) : null}
        {sync ? <p className={styles.heroSync}>{sync}</p> : null}
      </div>
      {action ? <div className={styles.heroAction}>{action}</div> : null}
    </header>
  );
}
