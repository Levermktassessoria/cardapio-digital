import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export const authOptions: AuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/admin/login" },
  providers: [
    CredentialsProvider({
      name: "Credenciais",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: { restaurant: true },
        });
        if (!user) return null;

        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;

        // isActive só existe de verdade pra STAFF (dono/agência nunca ficam
        // desativados por aqui) — um funcionário desligado não consegue
        // logar mesmo sabendo a senha antiga.
        if (user.role === "STAFF" && !user.isActive) return null;

        await logAudit({ actorEmail: user.email, actorRole: user.role, action: "auth.login" });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          restaurantId: user.restaurantId,
          restaurantSlug: user.restaurant?.slug ?? null,
          restaurantName: user.restaurant?.name ?? null,
          clientId: user.restaurant?.clientId ?? null,
          cargoId: user.cargoId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.role = user.role;
        token.restaurantId = user.restaurantId;
        token.restaurantSlug = user.restaurantSlug;
        token.restaurantName = user.restaurantName;
        token.clientId = user.clientId;
        token.cargoId = user.cargoId;
      }

      // Troca de restaurante em uso (dono com várias lojas trocando entre
      // elas, ou super admin "entrando como" um cliente) — a validação de
      // quem pode trocar pra qual restaurante acontece aqui, no servidor,
      // nunca confiando só no que o cliente manda.
      // Depois de trocar o próprio email/nome em "Configurações", atualiza o
      // que fica guardado na sessão (senão mostraria o email antigo até
      // relogar).
      if (trigger === "update" && session?.action === "refresh_account" && token.sub) {
        const dbUser = await prisma.user.findUnique({ where: { id: token.sub } });
        if (dbUser) {
          token.email = dbUser.email;
          token.name = dbUser.name;
        }
      }

      if (trigger === "update" && session?.action === "switch_restaurant") {
        const targetId = session.restaurantId as string | null;

        if (targetId === null) {
          if (token.role === "SUPER_ADMIN") {
            token.restaurantId = null;
            token.restaurantSlug = null;
            token.restaurantName = null;
          }
        } else {
          const restaurant = await prisma.restaurant.findUnique({
            where: { id: targetId },
            include: { client: { select: { isActive: true } } },
          });
          // Pausado (restaurante ou cliente) nunca pode virar o restaurante
          // ativo da sessão — sem isso, entrar manualmente num pausado leva
          // a um beco sem saída (requireRestaurantSession redireciona pra
          // /admin/suspenso a cada página seguinte).
          const isUsable = !!restaurant && restaurant.isActive && restaurant.client.isActive;
          const allowed =
            isUsable &&
            (token.role === "SUPER_ADMIN" ||
              (token.role === "OWNER" && restaurant.clientId === token.clientId));
          if (restaurant && allowed) {
            token.restaurantId = restaurant.id;
            token.restaurantSlug = restaurant.slug;
            token.restaurantName = restaurant.name;
          }
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub!;
        session.user.role = token.role;
        session.user.restaurantId = token.restaurantId;
        session.user.restaurantSlug = token.restaurantSlug;
        session.user.restaurantName = token.restaurantName;
        session.user.clientId = token.clientId;
        session.user.cargoId = token.cargoId;
      }
      return session;
    },
  },
};
