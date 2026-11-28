"use client";

import { signOut } from "next-auth/react";

export function SignOutButton() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/admin/login" })}
      className="rounded-lg border px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100"
    >
      Sair
    </button>
  );
}
