import { PrismaClient, RoleName } from "@prisma/client";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const rolesData: Array<{ name: RoleName; description: string }> = [
    { name: RoleName.CUSTOMER, description: "Customer who browses and orders groceries" },
    { name: RoleName.SHOPKEEPER, description: "Shopkeeper who manages shop and inventory" },
    { name: RoleName.DELIVERY_PARTNER, description: "Partner who delivers customer orders" },
    { name: RoleName.ADMIN, description: "Platform administrator with full access" },
  ];

  for (const role of rolesData) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env");
  }

  const adminRole = await prisma.role.findUnique({
    where: { name: RoleName.ADMIN },
  });

  if (!adminRole) {
    throw new Error("ADMIN role was not created");
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {},
    create: {
      fullName: "Cooksy Platform Admin",
      email: adminEmail.toLowerCase(),
      passwordHash,
      isEmailVerified: true,
      isActive: true,
      roleId: adminRole.id,
    },
  });

  console.log("Seeded 4 roles and initial Admin user successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
