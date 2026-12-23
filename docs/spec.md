# Spec: ND Printer 3D — Storefront & Unified Order Admin

## Objective
Build a complete, self-hosted web application for a 3D-printed products business so customers can browse ready-made 3D-printed products, inspect multiple sample photos, place orders online with payment slip upload, and track order progress — while the shop owner has a dedicated Admin Portal to manage products, pricing, sample images, and orders (both website orders and manual orders logged from Facebook, Instagram, and LINE) in one place.

## Tech Stack
- **Backend**: Python 3.11 + FastAPI + Uvicorn
- **Database**: SQLite (`data/nd_printer_3d.db`)
- **Image Processing**: Pillow (validate and optimize uploaded product/slip images)
- **Frontend**: Vanilla HTML5 + Modern CSS (custom design tokens, responsive layout) + Vanilla ES6 JavaScript (zero build step, zero Node.js dependency)

## Commands
- Install deps (already present on host): `pip install -r requirements.txt`
- Run dev/prod server: `uvicorn app.main:app --host 0.0.0.0 --port 8000`
- Run tests: `python -m unittest discover -s tests -v`

## Project Structure
- `app/main.py` — FastAPI app, routes for storefront/admin HTML, public APIs, admin APIs, static & uploads serving
- `app/database.py` — SQLite schema initialization, seed starter products, CRUD helpers
- `app/auth.py` — Signed session cookie auth for admin endpoints
- `app/schemas.py` — Pydantic request/response validation models
- `templates/index.html` — Customer storefront + product detail gallery + cart drawer + checkout + order tracking
- `templates/admin.html` — Admin dashboard (Products CRUD + multi-image upload, Unified Orders, Shop Settings)
- `static/css/styles.css` — Shared design tokens and responsive styles
- `static/js/storefront.js` — Customer storefront client logic
- `static/js/admin.js` — Admin dashboard client logic
- `uploads/` — Stored product sample images & customer payment slips
- `data/` — SQLite database directory
- `tests/` — API and end-to-end flow tests

## Success Criteria
1. Customer can view catalog, filter by category/search, inspect multiple sample photos and color options, add items to cart, submit an order with optional slip upload, and receive a tracking code (`ND-...`).
2. Customer can look up order status by tracking code or phone number.
3. Admin can log in, create/edit/delete products, set prices/materials/colors/stock status, upload multiple sample images from disk, set cover image, and delete images.
4. Admin can view website orders, log orders from FB/IG/LINE into the same queue, update order statuses + parcel tracking numbers, and configure shop settings (bank/PromptPay details, shipping fee, admin password).
5. Automated `unittest` suite passes covering product CRUD, image upload, order checkout, order tracking, and admin auth protection.
