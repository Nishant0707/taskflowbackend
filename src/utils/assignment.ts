import { AppError } from "./app-error.js";
export function assertValidAssigneeMembership(isMember: boolean) {
  if (!isMember) throw new AppError(400, "Assignee must belong to the same organization", "INVALID_ASSIGNEE");
}
