export type DateRange = 7 | 30 | 90;
export type ActivityCategory = "Work" | "Learning" | "Fitness" | "Personal" | "Other";
export type HabitFrequency = "Daily" | "Weekly" | "Selected Days";

export type ActivityRecord = {
  id: string;
  category: ActivityCategory;
  duration: number;
  date: string;
};

export type HabitRecord = {
  id: string;
  title: string;
  frequency: HabitFrequency;
  selectedDays: number[];
  isActive: boolean;
  createdAt: string;
  completedDates: string[];
};

export type GoalRecord = {
  id: string;
  title: string;
  status: "Active" | "Completed" | "Archived";
  targetDate: string;
  progress: { completed: number; total: number; percentage: number };
};

export type PlannerRecord = {
  id: string;
  date: string;
  isCompleted: boolean;
  title: string;
  category: ActivityCategory;
  startTime: string;
  endTime: string;
};

export type AnalyticsData = {
  activities: ActivityRecord[];
  habits: HabitRecord[];
  goals: GoalRecord[];
  plannerTasks: PlannerRecord[];
};

export type AnalyticsResult = {
  allTimeActivityCount: number;
  allTimeActivityMinutes: number;
  averageDailyMinutes: number;
  chartData: { date: string; label: string; hours: number }[];
  categoryData: { name: ActivityCategory; count: number; minutes: number; percentage: number }[];
  selectedActivityCount: number;
  selectedActivityMinutes: number;
  mostProductiveDay: { date: string; minutes: number } | null;
  completedPlannerTasks: number;
  habitCompletionRate: number | null;
  activeHabitCount: number;
  habitTrend: { date: string; day: string; rate: number | null }[];
  habitConsistency: {
    id: string;
    name: string;
    completed: number;
    expected: number;
    rate: number;
    streak: number;
    streakUnit: "days" | "weeks";
  }[];
  totalHabitCompletions: number;
  totalHabitExpected: number;
  goals: GoalRecord[];
  activeGoalCount: number;
  completedGoalCount: number;
  averageGoalProgress: number | null;
  milestoneCompleted: number;
  milestoneTotal: number;
  upcomingGoals: GoalRecord[];
  overdueGoalCount: number;
};
