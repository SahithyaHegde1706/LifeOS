export function goalProgress(completed: number, total: number) {
  return { completed, total, percentage: total === 0 ? 0 : Math.round((completed / total) * 100) };
}