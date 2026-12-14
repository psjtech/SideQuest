// Stores event notifications (R06.4). Called inside the same transaction as
// the event itself, so the event and its notifications are saved together.
export const notificationRepository = {
  async createMany(db, userIds, type, payload) {
    for (const userId of userIds) {
      await db.query(
        "INSERT INTO notification (user_id, type, payload) VALUES ($1, $2, $3)",
        [userId, type, payload],
      );
    }
  },
};
