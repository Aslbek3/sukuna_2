import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { verifyPhoneCode } from "@/lib/phone-code";
import { phoneLoginAvailable } from "@/lib/sms";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: "USER" | "ADMIN" } & DefaultSession["user"];
  }
  interface User {
    role?: "USER" | "ADMIN";
  }
}

class InvalidLogin extends CredentialsSignin {
  code = "invalid_login";
}

export const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

const providers: Provider[] = [
  Credentials({
    id: "password",
    name: "Parol",
    credentials: { login: {}, password: {} },
    async authorize(credentials) {
      const login = String(credentials?.login ?? "").trim();
      const password = String(credentials?.password ?? "");
      if (!login || !password) throw new InvalidLogin();
      const phone = normalizePhone(login);
      const user = await db.user.findFirst({
        where: phone ? { phone } : { email: login.toLowerCase() },
      });
      if (!user?.passwordHash) throw new InvalidLogin();
      const ok = await bcrypt.compare(password, user.passwordHash);
      if (!ok) throw new InvalidLogin();
      return { id: user.id, name: user.name, email: user.email, image: user.image, role: user.role };
    },
  }),
];

if (phoneLoginAvailable()) {
  providers.push(
    Credentials({
      id: "phone-code",
      name: "SMS kod",
      credentials: { phone: {}, code: {} },
      async authorize(credentials) {
        const phone = normalizePhone(String(credentials?.phone ?? ""));
        const code = String(credentials?.code ?? "");
        if (!phone || !code) throw new InvalidLogin();
        if (!(await verifyPhoneCode(phone, code))) throw new InvalidLogin();
        const user = await db.user.upsert({
          where: { phone },
          update: { phoneVerified: new Date() },
          create: { phone, phoneVerified: new Date() },
        });
        return { id: user.id, name: user.name, email: user.email, image: user.image, role: user.role };
      },
    }),
  );
}

if (googleEnabled) providers.push(Google);

export const { handlers, auth, signIn, signOut } = NextAuth({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  adapter: PrismaAdapter(db as any),
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  trustHost: true,
  providers,
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "USER";
      }
      return token;
    },
    async session({ session, token }) {
      if (token.id) session.user.id = token.id as string;
      session.user.role = (token.role as "USER" | "ADMIN") ?? "USER";
      return session;
    },
  },
});
