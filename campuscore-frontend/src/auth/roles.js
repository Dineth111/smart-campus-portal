export const Roles = {
  ADMIN: "ADMIN",
  MANAGER: "MANAGER",
  STUDENT: "STUDENT",
  LECTURER: "LECTURER",
  TECHNICIAN: "TECHNICIAN",
};

export function normalizeRole(role) {
  if (!role) return null;
  const r = String(role).trim().toUpperCase();
  if (r.startsWith("ROLE_")) return r.slice("ROLE_".length);
  if (r === "LECTURER") return Roles.LECTURER;
  if (r === "LECTURE") return Roles.LECTURER;
  if (r === "TECHNICHIAN") return Roles.TECHNICIAN;
  return r;
}

export function pickLandingPath(roles) {
  const normalized = (roles ?? []).map(normalizeRole).filter(Boolean);
  if (normalized.includes(Roles.ADMIN)) return "/admin";
  if (normalized.includes(Roles.MANAGER)) return "/manager/dashboard";
  if (normalized.includes(Roles.TECHNICIAN)) return "/technician/dashboard";
  if (normalized.includes(Roles.LECTURER)) return "/lecturer/dashboard";
  return "/resources";
}
