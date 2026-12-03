export type ActivityCategory = "Work" | "Learning" | "Fitness" | "Personal" | "Other";
export type HabitCategory = "Learning" | "Fitness" | "Health" | "Personal" | "Other";
export type PlannerCategory = "Work" | "Learning" | "Fitness" | "Personal" | "Other";
export type GoalStatus = "Active" | "Completed" | "Archived";
export type HabitFrequency = "Daily" | "Weekly" | "Selected Days";

export type Activity = {
  id: string;
  title: string;
  category: ActivityCategory;
  duration: number;
  dateKey: string;
};

export type Habit = {
  id: string;
  title: string;
  frequency: HabitFrequency;
  selectedDays: number[];
  createdAt: string;
  completedDates: string[];
};

export type Goal = {
  id: string;
  title: string;
  status: GoalStatus;
  targetDate: string;
  progress: { completed: number; total: number; percentage: number };
};

export type PlannerTask = {
  id: string;
  title: string;
  category: PlannerCategory;
  dateKey: string;
  startTime: string;
  endTime: string;
  isCompleted: boolean;
  isFocus: boolean;
};

export type DashboardData = {
  activities: Activity[];
  habits: Habit[];
  goals: Goal[];
  tasks: PlannerTask[];
};

export type ChartDay = { dateKey: string; label: string; hours: number; activityCount: number };

export type DashboardMetrics = {
  totalMinutes: number;
  activitiesByCategory: Map<ActivityCategory, number>;
  dueHabits: Habit[];
  completedHabits: Habit[];
  habitCompletionPercent: number;
  bestStreak: { habit: Habit; count: number } | null;
  activeGoals: Goal[];
  completedGoals: Goal[];
  upcomingGoal: Goal | null;
  averageGoalProgress: number;
  focusTask: PlannerTask | null;
  completedTasks: number;
  pendingTasks: number;
  chartDays: ChartDay[];
  chartActivities: Activity[];
  rangeCategoryMinutes: { category: ActivityCategory; minutes: number }[];
  rangeMinutes: number;
  recentActivities: Activity[];
};
