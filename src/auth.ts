import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";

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
class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

const MAX_FAILED = 5;
const WINDOW_MS = 15 * 60 * 1000;

// Saytda oddiy foydalanuvchi hisobi yo'q: faqat admin parol bilan kiradi.
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 7 * 24 * 3600 },
  pages: { signIn: "/admin/login" },
  trustHost: true,
  providers: [
    Credentials({
      id: "admin",
      name: "Admin",
      credentials: { login: {}, password: {} },
      async authorize(credentials, request) {
        const login = String(credentials?.login ?? "").trim();
        const password = String(credentials?.password ?? "");
        const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
        const key = `${ip}|${login.toLowerCase()}`;

        const since = new Date(Date.now() - WINDOW_MS);
        const failed = await db.loginAttempt.count({ where: { key, createdAt: { gt: since } } });
        if (failed >= MAX_FAILED) throw new TooManyAttempts();

        const phone = normalizePhone(login);
        const user = login
          ? await db.user.findFirst({ where: phone ? { phone } : { email: login.toLowerCase() } })
          : null;
        // Parol noto'g'ri bo'lsa ham, foydalanuvchi topilmasa ham bir xil vaqt va javob
        const hash = user?.passwordHash ?? "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi";
        const ok = (await bcrypt.compare(password, hash)) && user?.role === "ADMIN";
        if (!ok || !user) {
          await db.loginAttempt.create({ data: { key } });
          throw new InvalidLogin();
        }
        await db.loginAttempt.deleteMany({ where: { key } });
        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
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
