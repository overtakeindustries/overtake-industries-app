import type { StaffPermission, StaffRole } from "./types";

const ROLE_PERMISSIONS: Record<StaffRole, StaffPermission[]> = {
  owner: [
    "dashboard",
    "events",
    "content",
    "inquiries",
    "subscribers",
    "customers",
    "reviews",
    "restock",
    "security",
    "backup",
    "spotlight",
    "media",
    "staff",
    "settings",
  ],
  admin: [
    "dashboard",
    "events",
    "content",
    "inquiries",
    "subscribers",
    "customers",
    "reviews",
    "restock",
    "security",
    "backup",
    "spotlight",
    "media",
  ],
  editor: ["dashboard", "content", "spotlight", "media", "security"],
};

export function permissionsFor(role: StaffRole) {
  return ROLE_PERMISSIONS[role];
}

export function roleHasPermission(role: StaffRole, permission: StaffPermission) {
  return ROLE_PERMISSIONS[role].includes(permission);
}
