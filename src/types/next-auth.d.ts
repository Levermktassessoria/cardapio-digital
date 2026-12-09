import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: string;
      restaurantId: string | null;
      restaurantSlug: string | null;
      restaurantName: string | null;
      clientId: string | null;
      cargoId: string | null;
    };
  }

  interface User {
    role: string;
    restaurantId: string | null;
    restaurantSlug: string | null;
    restaurantName: string | null;
    clientId: string | null;
    cargoId: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: string;
    restaurantId: string | null;
    restaurantSlug: string | null;
    restaurantName: string | null;
    clientId: string | null;
    cargoId: string | null;
  }
}
