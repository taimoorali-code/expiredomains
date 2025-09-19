import express from "express";
import { Pool } from "pg";
import fs from "fs";
import path from "path";

const app = express();
const PORT = 5000;

const pool = new Pool({
  host: "localhost",
  user: "postgres",
  password: "root",
  database: "domain_tracker",
  port: 5432,
});

console.log("✅ Connected to PostgreSQL Database!");

const folderPath = process.cwd();
let files = fs.readdirSync(folderPath).filter((f) => f.endsWith(".json"));

files.sort((a, b) => {
  const aNumMatch = a.match(/\d+/);
  const bNumMatch = b.match(/\d+/);
  const aNum = aNumMatch ? parseInt(aNumMatch[0]) : 0;
  const bNum = bNumMatch ? parseInt(bNumMatch[0]) : 0;
  return aNum - bNum;
});

const fileCategoryId = {
  "domains171.json": 6,
};

const importDomains = async () => {
  for (let fileIndex = 0; fileIndex < files.length; fileIndex++) {
    const file = files[fileIndex];
    const categoryId = fileCategoryId[file];

    if (!categoryId) {
      console.error(` No category_id defined for file: ${file}`);
      continue; 
    }

    const filePath = path.join(folderPath, file);
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));

    console.log(`📂 Processing file: ${file} (category_id: ${categoryId})`);

    for (let rowIndex = 0; rowIndex < data.length; rowIndex++) {
      const item = data[rowIndex];
      const normalizedItem = { ...item, category_id: categoryId };

      const keys = Object.keys(normalizedItem).join(", ");
      const placeholders = Object.keys(normalizedItem)
        .map((_, i) => `$${i + 1}`)
        .join(", ");
      const values = Object.values(normalizedItem);

      try {
        await pool.query(
          `INSERT INTO domains (${keys}) VALUES (${placeholders}) ON CONFLICT (domain) DO NOTHING`,
          values
        );

        console.log(`✅ Inserted or skipped ${normalizedItem.domain}`);
      } catch (err) {
        console.error(`❌ Error inserting ${normalizedItem.domain}:`, err.message);
        console.error("❌ Import stopped due to error.");
        process.exit(1);
      }
    }

    console.log("🎉 Finished file:", file);
  }

  console.log("🚀 All JSON files imported!");
};

importDomains().catch(console.error);

app.listen(PORT, () => {
  console.log("🚀 Server running on", `http://localhost:${PORT}`);
});
