# YoSHop Catalog Seeding System

This document provides a comprehensive guide for managing, executing, and resetting the **YoSHop** Ethiopian e-commerce marketplace product catalog.

---

## 1. Overview

YoSHop is an Ethiopian e-commerce marketplace modeled after Amazon, offering authentic local merchandise alongside global consumer brands. The seeding system populates:

- **10 Main Categories** and **32 Subcategories** structured hierarchically.
- **9 Core Product Attributes** (Brand, Color, Size, Shoe Size, Storage, RAM, Net Weight, Roast Level, Material) with 68 standardized values.
- **11 Merchandising Discovery Tags** (`featured`, `best-seller`, `new-arrival`, `on-sale`, `ethiopian-heritage`, `handcrafted`, `organic`, `fast-delivery`, `premium`, `limited-edition`, `educational`).
- **112 Realistic Products** across all categories with authentic Ethiopian Birr (ETB) pricing, specifications, and descriptions.
- **156 Product Variants** with unique SKUs, inventory counts, dimensions, weights, and scheduled discount windows.
- **22 Verified Customer Reviews** linked to demo customer accounts with authentic ratings and feedback.
- **Cloudinary CDN Integration** storing organized assets at `yoshop/categories/{slug}` and `yoshop/products/{category}/{slug}/`.

---

## 2. Prerequisites & Environment Variables

Ensure the following environment variables are set in your `.env` file (already configured for the project):

```env
# Cloudinary Configuration
CLOUDINARY_CLOUD_NAME=dheg0kjs0
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Database Configuration (Neon PostgreSQL with SSL)
DATABASE_URL=postgresql://neondb_owner:your_password@ep-example-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require
DB_CONN_MAX_AGE=60
```

---

## 3. Management Command Reference

The seeding engine is executed via Django's management interface:

```bash
# In Docker environment:
docker compose exec web python manage.py seed_catalog [OPTIONS]

# In local virtual environment:
python manage.py seed_catalog [OPTIONS]
```

### Supported CLI Flags

| Flag | Description | Safe for Production |
|---|---|:---:|
| `--dry-run` | Runs the entire seeding procedure inside an atomic transaction, validates all constraints and foreign keys, prints summary statistics, and safely rolls back all changes without persisting data. | **Yes** |
| `--skip-images` | Seeds all database records (categories, products, variants, tags, attributes, reviews) while skipping Cloudinary network uploads. Ideal for quick local testing and offline work. | **Yes** |
| `--update` | Updates existing records in the database (names, descriptions, prices, stocks, discount schedules) in place rather than skipping them. | **Yes** |
| `--reset` | Safely purges existing seeded catalog items (categories, products, variants, attributes, reviews, and `@yoshop.et` demo accounts). **Does not delete real non-seed user accounts or customer orders.** | **Development Only** |
| `-v {0,1,2,3}` | Verbosity level (0: silent, 1: normal, 2: detailed Cloudinary asset logs, 3: debug). | **Yes** |

---

## 4. Recommended Workflows

### A. Safe Simulation (Dry Run)
Test database constraints and view what will be seeded without writing to disk:
```bash
docker compose exec web python manage.py seed_catalog --dry-run --skip-images
```

### B. Fast Local Seeding (Offline / Fast Development)
Seed the complete catalog database without waiting for remote image network uploads:
```bash
docker compose exec web python manage.py seed_catalog --skip-images
```

### C. Full Production-Grade Seeding with Cloudinary Images
Seed all models and upload/verify Cloudinary assets in cloud `dheg0kjs0`:
```bash
docker compose exec web python manage.py seed_catalog
```

### D. Fresh Clean Reset & Re-Seed
Reset catalog data cleanly and re-populate:
```bash
docker compose exec web python manage.py seed_catalog --reset --skip-images
```

### E. In-Place Update (Refresh Existing Products & Pricing)
Apply updated prices, discounts, and inventory without duplicating items:
```bash
docker compose exec web python manage.py seed_catalog --update --skip-images
```

---

## 5. Catalog Verification & API Endpoints

Once seeded, test the catalog through the REST API:

### 1. Retrieve Category Tree
```bash
curl -s http://localhost:8000/api/products/categories/ | jq '.[] | {name, slug, children: (.children | length)}'
```

### 2. Search Products
```bash
curl -s "http://localhost:8000/api/products/products/?search=Kemis" | jq '.[0] | {name, slug, min_price, max_price}'
```

### 3. Filter by Active Promotional Discounts
```bash
curl -s "http://localhost:8000/api/products/products/?on_sale=true" | jq 'length'
```

### 4. Filter by Brand Attribute
```bash
curl -s "http://localhost:8000/api/products/products/?attribute=Anbessa" | jq '.[] | {name, slug}'
```

### 5. Inspect Single Product with Variants and Approved Reviews
```bash
curl -s "http://localhost:8000/api/products/products/royal-habesha-kemis-gold-tibeb/" | jq '{name, average_rating, total_reviews, variants: [.variants[] | {sku, current_price, is_on_discount}]}'
```

---

## 6. Dataset Structure & Customization

The dataset is partitioned into clean, modular Python files located at:
`backend/project_apps/products/management/commands/yoshop_data/`

- [`categories.py`](categories.py): Top-level categories and subcategories with descriptions and sort ordering.
- [`attributes.py`](attributes.py): 9 attribute definitions and standardized value choices.
- [`tags.py`](tags.py): Merchandising and promotional tags.
- [`products_part1.py`](products_part1.py): Flagship Ethiopian products (traditional wear, specialty coffees, electronics).
- [`products_part2.py`](products_part2.py): Extended catalog products (groceries, kitchenware, accessories, books).
- [`products.py`](products.py): Combined catalog dataset of 112 products.
- [`reviews.py`](reviews.py): Verified demo customer accounts and product reviews.
- [`image_engine.py`](image_engine.py): Idempotent Cloudinary asset downloader, PIL studio mockup generator, and uploader.
