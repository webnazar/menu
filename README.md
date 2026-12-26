# Hotel Menu (Node.js + PostgreSQL)

Lightweight, mobile-first online hotel menu with WhatsApp ordering and an Admin panel, ready to deploy on **Render** via **GitHub**.

## Features
- **User Menu (`/`)**:
  - Displays Hotel Name, Type (`Veg`, `Non-Veg`, `Both`), Address, and Contact No.
  - Category tabs, live search, and Veg/Non-Veg indicators.
  - Add/remove dish quantities with a sticky bottom cart bar.
  - Sends formatted order directly to the hotel's configured **WhatsApp** number.
- **Admin Panel (`/admin`)**:
  - Password-protected login (`ADMIN_PASSWORD`).
  - Manage Hotel Settings (Name, Type, Address, Contact No, WhatsApp No).
  - Add, edit, hide/show, and delete dishes with prices.

## Local Setup
1. Copy `.env.example` to `.env` and set your PostgreSQL `DATABASE_URL` and `ADMIN_PASSWORD`.
2. Install dependencies and start:
   ```bash
   npm install
   npm start
   ```
   Tables and sample data are created automatically on first run.

## Deploy on Render (via GitHub)
1. Push this repository to GitHub.
2. On [Render](https://render.com), create a **PostgreSQL** database and copy its **Internal Database URL**.
3. Create a **Web Service** connected to your GitHub repo:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment Variables**:
     - `DATABASE_URL`: *(paste your Render PostgreSQL Internal Database URL)*
     - `ADMIN_PASSWORD`: *(set a strong admin password)*
     - `NODE_ENV`: `production`
