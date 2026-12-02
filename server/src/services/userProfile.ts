export type PublicUserRecord = {
  _id: unknown;
  name: string;
  email: string;
  createdAt: Date;
  preferences?: {
    timezone?: string;
    notifications?: { habits?: boolean; goals?: boolean; planner?: boolean };
  };
};

export function publicUser(user: PublicUserRecord) {
  const notifications = user.preferences?.notifications;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    preferences: {
      timezone: user.preferences?.timezone ?? "UTC",
      notifications: {
        habits: notifications?.habits ?? true,
        goals: notifications?.goals ?? true,
        planner: notifications?.planner ?? true,
      },
    },
  };
}
