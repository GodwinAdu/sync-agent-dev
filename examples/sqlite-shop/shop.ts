import { rmSync } from "node:fs";
import Database from "better-sqlite3";

/** Make a small SQLite database with two shops, always with the same data. */
export function createShop(file: string) {
  for (const suffix of ["", "-wal", "-shm"]) rmSync(file + suffix, { force: true });
  const db = new Database(file);
  db.exec(`
    CREATE TABLE products  (id INTEGER PRIMARY KEY, shop_id INTEGER NOT NULL, name TEXT NOT NULL, price REAL NOT NULL, stock INTEGER NOT NULL);
    CREATE TABLE customers (id INTEGER PRIMARY KEY, shop_id INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, city TEXT NOT NULL);
    CREATE TABLE orders    (id INTEGER PRIMARY KEY, shop_id INTEGER NOT NULL, customer_id INTEGER NOT NULL REFERENCES customers(id),
                            product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, total REAL NOT NULL,
                            status TEXT NOT NULL, created_at TEXT NOT NULL);
  `);
  const product = db.prepare("INSERT INTO products VALUES (?, ?, ?, ?, ?)");
  const customer = db.prepare("INSERT INTO customers VALUES (?, ?, ?, ?, ?)");
  const order = db.prepare("INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?)");

  const goods = [
    ["Coffee beans", 12.5], ["Tea box", 8], ["Mug", 9.5], ["Kettle", 39], ["Filter papers", 4.25], // shop 1
    ["Notebook", 6], ["Pen set", 11], ["Desk lamp", 28.5], ["Backpack", 54], ["Sticky notes", 3.5], // shop 2
  ] as const;
  const people = ["Abena", "Yaw", "Esi", "Kwame", "Akua", "Kojo", "Adwoa", "Nii", "Efua", "Fiifi"];
  const cities = ["Accra", "Kumasi", "Tamale", "Takoradi"];
  const statuses = ["delivered", "delivered", "shipped", "pending", "cancelled"];

  db.transaction(() => {
    goods.forEach(([name, price], i) => product.run(i + 1, i < 5 ? 1 : 2, name, price, (i * 37) % 60));
    people.forEach((name, i) => customer.run(i + 1, i < 5 ? 1 : 2, name, `${name.toLowerCase()}@example.com`, cities[i % 4]));
    for (let i = 0; i < 120; i++) {
      const shop = i % 3 === 0 ? 2 : 1;
      const item = (shop - 1) * 5 + ((i * 7) % 5);
      const quantity = 1 + (i % 4);
      const day = new Date(Date.now() - (i % 60) * 86_400_000).toISOString();
      order.run(i + 1, shop, (shop - 1) * 5 + ((i * 3) % 5) + 1, item + 1, quantity, goods[item][1] * quantity, statuses[i % 5], day);
    }
  })();
  db.close();
}
