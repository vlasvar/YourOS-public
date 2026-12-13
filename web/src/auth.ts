import "server-only";

import { getServerSession, type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

import { tryCreateGoogleTokenStore } from "@/lib/integrations/token-store";

export function isAllowedEmail(email: string | null | undefined, allowed: string): boolean {
  return Boolean(email && email.trim().toLowerCase() === allowed.trim().toLowerCase());
}

export const googleAuthorizationParams = {
  access_type: "offline",
  include_granted_scopes: "true",
  prompt: "consent",
  scope: [
    "openid",
    "email",
    "profile",
    ...(process.env.YOUROS_GOOGLE_AUTOMATIONS === "true" ? [
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/calendar.events",
    ] : []),
  ].join(" "),
} as const;

type RefreshTokenInput = {
  provider: string | undefined;
  refreshToken: string | undefined;
  email: string | null | undefined;
  allowedEmail: string;
};

export async function persistAllowedGoogleRefreshToken(
  input: RefreshTokenInput,
  save: (refreshToken: string) => Promise<void>,
): Promise<boolean> {
  if (
    input.provider !== "google" ||
    !input.refreshToken ||
    !isAllowedEmail(input.email, input.allowedEmail)
  ) {
    return false;
  }
  await save(input.refreshToken);
  return true;
}

export async function tryPersistAllowedGoogleRefreshToken(
  input: RefreshTokenInput,
  save: (refreshToken: string) => Promise<void>,
): Promise<boolean> {
  try {
    return await persistAllowedGoogleRefreshToken(input, save);
  } catch {
    return false;
  }
}

export const authOptions: NextAuthOptions = {
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in" },
  providers: [
    GoogleProvider({
      clientId: process.env.AUTH_GOOGLE_ID ?? "not-configured",
      clientSecret: process.env.AUTH_GOOGLE_SECRET ?? "not-configured",
      authorization: { params: googleAuthorizationParams },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      return isAllowedEmail(user.email, process.env.ALLOWED_GOOGLE_EMAIL ?? "");
    },
    async jwt({ token, account, user }) {
      if (account?.provider === "google" && account.refresh_token) {
        const tokenStore = tryCreateGoogleTokenStore();
        if (tokenStore) {
          await tryPersistAllowedGoogleRefreshToken(
            {
              provider: account.provider,
              refreshToken: account.refresh_token,
              email: user?.email ?? token.email,
              allowedEmail: process.env.ALLOWED_GOOGLE_EMAIL ?? "",
            },
            (refreshToken) => tokenStore.saveRefreshToken(refreshToken),
          );
        }
      }
      return token;
    },
  },
};

export async function requireAllowedSession() {
  const session = await getServerSession(authOptions);
  if (!isAllowedEmail(session?.user?.email, process.env.ALLOWED_GOOGLE_EMAIL ?? "")) {
    throw new Error("Unauthorized");
  }
  return session;
}
