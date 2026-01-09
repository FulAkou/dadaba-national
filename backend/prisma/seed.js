import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Starting seed...");

  // --- Users & Roles ---
  const password = await bcrypt.hash("password123", 10);

  // 1. Admin
  const admin = await prisma.user.upsert({
    where: { email: "fodiki2952@gavrom.com" },
    update: {},
    create: {
      email: "fodiki2952@gavrom.com",
      name: "Admin",
      password,
      telephone: "0700400007",
      role: "ADMIN",
    },
  });
  console.log("👤 Admin created:", admin.email);
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
