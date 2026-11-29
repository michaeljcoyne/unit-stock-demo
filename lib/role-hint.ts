import type { StaffRole } from "@/lib/auth";

/** Where the header stores the signed-in role, so the next page's skeleton can take its shape. */
export const ROLE_HINT_STORAGE_KEY = "unit-stock-role";

const ROLES: readonly StaffRole[] = ["manager", "sales", "warehouse"];

/**
 * Runs in <head> before first paint, next to the theme script: puts the last signed-in role on
 * `<html data-role>`. It only shapes the loading skeletons (a manager's cost lines, the sales nav
 * without Receive) so nothing jumps when the content lands. It grants nothing: what a role sees is
 * still decided by the database.
 */
export const roleHintScript = `try{var r=localStorage.getItem(${JSON.stringify(ROLE_HINT_STORAGE_KEY)});if(${JSON.stringify(ROLES)}.indexOf(r)>=0)document.documentElement.dataset.role=r}catch(e){}`;

/** Records the role on `<html>` and in storage, for this page's skeletons and the next load's. */
export function storeRoleHint(role: StaffRole) {
  document.documentElement.dataset.role = role;
  try {
    localStorage.setItem(ROLE_HINT_STORAGE_KEY, role);
  } catch {
    // Storage can be blocked; the hint still applies for this page.
  }
}
