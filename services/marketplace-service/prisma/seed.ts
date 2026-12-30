import { PrismaClient } from "@prisma/client";
import dotenv from "dotenv";

dotenv.config();

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const categories = [
    {
      name: "Fruits & Vegetables",
      slug: "fruits-vegetables",
      description: "Farm-fresh seasonal produce, leafy greens, and herbs",
    },
    {
      name: "Dairy & Bakery",
      slug: "dairy-bakery",
      description: "Milk, paneer, yogurt, eggs, and artisan breads",
    },
    {
      name: "Grains & Staples",
      slug: "grains-staples",
      description: "Rice, atta, lentils, cooking oils, and spices",
    },
    {
      name: "Organic Produce",
      slug: "organic-produce",
      description: "Certified organic groceries and cold-pressed oils",
    },
    {
      name: "Snacks & Beverages",
      slug: "snacks-beverages",
      description: "Tea, coffee, healthy snacks, and fresh juices",
    },
    {
      name: "Meat & Seafood",
      slug: "meat-seafood",
      description: "Fresh cuts, poultry, and coastal seafood",
    },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, description: cat.description },
      create: cat,
    });
  }

  console.log("Seeded 6 grocery categories successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Marketplace seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
