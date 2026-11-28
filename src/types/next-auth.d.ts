import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      role: string;
      restaurantId: string;
      restaurantSlug: string;
      restaurantName: string;
    };
  }

  interface User {
    role: string;
    restaurantId: string;
    restaurantSlug: string;
    restaurantName: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: string;
    restaurantId: string;
    restaurantSlug: string;
    restaurantName: string;
  }
}
