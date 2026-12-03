export type Category = "Work" | "Learning" | "Fitness" | "Personal" | "Other";
export type Priority = "Low" | "Medium" | "High";

export type PlannerTask = {
  id: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  dateKey: string;
  startTime: string;
  endTime: string;
  isCompleted: boolean;
  isFocus: boolean;
};

export type TaskFormValue = Pick<PlannerTask, "title" | "description" | "category" | "priority" | "startTime" | "endTime">;
