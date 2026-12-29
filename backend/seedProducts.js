// 1. Import required Node.js modules, MySQL driver, and load environment variables
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2');
require('dotenv').config();

// 2. Configure and create the MySQL database connection
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'mkm-shop',
  port: process.env.DB_PORT || 3306
});

// 3. Locate the frontend products.js data file and verify it exists
const productsFilePath = path.join(
  __dirname,
  '..',
  'frontend',
  'src',
  'data',
  'products.js'
);

if (!fs.existsSync(productsFilePath)) {
  console.error('ERROR: Could not find products data file at:', productsFilePath);
  process.exit(1);
}

// 4. Read products.js and map imported image variables to their filenames
const content = fs.readFileSync(productsFilePath, 'utf8');

const importMap = {};
const importRegex = /import\s+(\w+)\s+from\s+["']([^"']+)["'];?/g;
let match;

while ((match = importRegex.exec(content)) !== null) {
  const varName = match[1];
  const assetPath = match[2];
  importMap[varName] = path.basename(assetPath);
}

// 5. Extract the products array literal (supports const products = [...] and export default)
const arrayMatch = content.match(
  /(?:const\s+products\s*=|export\s+default)\s*(\[[\s\S]*?\]);?\s*(?:export\s+default\s+products;?)?/
);

if (!arrayMatch) {
  console.error('ERROR: Could not parse products array from products.js');
  process.exit(1);
}

// 6. Replace image variable identifiers with stringified keys for safe evaluation
const arrayCode = arrayMatch[1].replace(
  /(\bimage\s*:\s*)([A-Za-z_$][\w$]*)/g,
  (_, prefix, varName) => `${prefix}${JSON.stringify(varName)}`
);

let rawProducts;
try {
  rawProducts = new Function(`return (${arrayCode});`)();
} catch (err) {
  console.error('ERROR: Failed to evaluate products array:', err.message);
  process.exit(1);
}

// 7. Normalize each product object to match the MySQL products table columns
const normalizedProducts = rawProducts.map((item) => {
  const imageKey = item.image;
  const fileName = importMap[imageKey] || imageKey || '';
  const imageUrl = fileName.startsWith('/assets/')
    ? fileName
    : `/assets/${fileName}`;

  return {
    title: item.title || item.name || 'Untitled Product',
    price: Number(item.price) || 0,
    category: item.category || 'General',
    image: imageUrl,
    description: item.description || ''
  };
});

// 8. Connect to MySQL, prevent duplicate seeding, and insert products
db.connect((err) => {
  if (err) {
    console.error('ERROR: Failed to connect to MySQL:', err.message);
    process.exit(1);
  }
  console.log('Connected to MySQL database.');

  // 9. Check if products table already contains records
  db.query('SELECT COUNT(*) AS count FROM products', (countErr, rows) => {
    if (countErr) {
      console.error('ERROR: Failed to check products table:', countErr.message);
      db.end();
      process.exit(1);
    }

    if (rows[0].count > 0) {
      console.log(`Products table already has ${rows[0].count} rows. Skipping seed.`);
      db.end();
      return;
    }

    // 10. Perform bulk insert of normalized products
    const insertSql = `
      INSERT INTO products (title, price, category, image, description)
      VALUES ?
    `;

    const values = normalizedProducts.map((p) => [
      p.title,
      p.price,
      p.category,
      p.image,
      p.description
    ]);

    db.query(insertSql, [values], (insertErr, result) => {
      if (insertErr) {
        console.error('ERROR: Failed to seed products:', insertErr.message);
      } else {
        console.log(`Successfully seeded ${result.affectedRows} products.`);
      }

      // 11. Close the database connection
      db.end();
    });
  });
});