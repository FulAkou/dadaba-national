import { prisma } from "../lib/prisma.js";

export const getNotifications = async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
    });

    res.json(notifications);
  } catch (error) {
    next(error);
  }
};

export const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    const notification = await prisma.notification.findUnique({
      where: { id },
    });
    if (!notification || notification.userId !== req.user.id) {
      return res.status(404).json({ error: "Notification non trouvée" });
    }

    await prisma.notification.update({ where: { id }, data: { read: true } });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};
