export type Category = "Work" | "Learning" | "Fitness" | "Personal" | "Other";

export type Activity = {
  id: string;
  name: string;
  category: Category;
  hours: number;
  minutes: number;
  date: string;
  description: string;
};

export type ActivityForm = Omit<Activity, "id">;
