"use client";

import { useEffect } from "react";
import type { StaffRole } from "@/lib/auth";
import { storeRoleHint } from "@/lib/role-hint";

/** Keeps `<html data-role>` on the signed-in role, which the loading skeletons read. Renders nothing. */
export function RoleHint({ role }: { role: StaffRole }) {
  useEffect(() => storeRoleHint(role), [role]);
  return null;
}
