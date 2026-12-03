export type GoalCategory = "Learning" | "Career" | "Fitness" | "Personal";
export type Priority = "Low" | "Medium" | "High";
export type GoalStatus = "Active" | "Completed" | "Archived";
export type GoalDisplayStatus = "active" | "completed" | "overdue" | "archived";
export type Filter = "All goals" | "Active" | "Completed" | "Overdue" | "Archived";

export type Milestone = { id: string; title: string; completed: boolean; completedAt: string | null };

export type Goal = {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  priority: Priority;
  startDate: string;
  targetDate: string;
  status: GoalStatus;
  progress: { completed: number; total: number; percentage: number };
  milestones: Milestone[];
};

export type GoalForm = Omit<Goal, "id" | "milestones" | "progress">;
export type GoalFormValue = GoalForm;
