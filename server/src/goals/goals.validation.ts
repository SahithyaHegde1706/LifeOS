import { isDescription } from "../routes/api.utils.js";

export function isGoalDescription(value: unknown): value is string {
  return isDescription(value);
}