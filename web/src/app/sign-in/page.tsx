import { AlertTriangle, LockKeyhole } from "lucide-react";
import Image from "next/image";

import { SignInButton } from "@/components/auth/sign-in-button";
import styles from "@/components/auth/sign-in.module.css";
import { inspectMissingServerEnv } from "@/lib/env";

export default function SignInPage() {
  const missing = inspectMissingServerEnv();

  return (
    <main className={styles.page}>
      <div className={styles.glow} aria-hidden="true" />
      <section className={`glass ${styles.card}`} aria-labelledby="sign-in-title">
        <Image className={styles.mark} src="/icons/icon-192.png" alt="" width={72} height={72} priority />
        <h1 id="sign-in-title" className={styles.title}>
          YourOS
        </h1>
        <p className={styles.lead}>Your balances, bills, insurance and properties in one place.</p>
        {missing.length ? (
          <div role="alert" className={styles.alert}>
            <AlertTriangle aria-hidden="true" />
            <p>
              <b>Sign-in is unavailable.</b>
              <span>Server settings are missing. Restore the secure configuration and try again.</span>
            </p>
          </div>
        ) : (
          <SignInButton />
        )}
        <p className={styles.note}>
          <LockKeyhole aria-hidden="true" />
          Access is limited to the owner’s Google account.
        </p>
      </section>
    </main>
  );
}
