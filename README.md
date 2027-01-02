# MKM-SHOP — Full-Stack E-Commerce Web Application

A full-stack clothing e-commerce web application developed for **CSCI426: Advanced Web Programming (Project Phase 2)** at Lebanese International University. It features product browsing, cart checkout, user authentication, role-based admin management, MySQL persistence, and automated order confirmation emails.

## Live Links
- **Frontend (GitHub Pages):** https://mohammadqassem515-lab.github.io/MKM-SHOP/
- **Backend API (Render):** https://mkm-shop.onrender.com
- **Repository (GitHub):** https://github.com/mohammadqassem515-lab/MKM-SHOP

## Technologies Used
- **Frontend:** React, JavaScript (ES6+), HTML5, CSS3, Bootstrap / Tailwind CSS
- **Backend:** Node.js, Express.js, MySQL2, CORS, dotenv
- **Database:** MySQL (hosted on Filess.io)
- **Authentication & Security:** Password hashing/verification with `crypto.scryptSync` and `crypto.timingSafeEqual`, plus Role-Based Access Control (`requireAdmin` middleware)
- **Email Notifications:** Resend HTTPS API (migrated from SMTP/`nodemailer` due to Render outbound port restrictions)
- **Version Control & Hosting:** Git, GitHub, GitHub Pages, Render

## Database & Architecture Overview
- **Related Entities:** `users`, `products`, `orders`, `order_items`, and `contact_messages`
- **Transactional Checkout:** `POST /api/orders` uses MySQL transactions (`BEGIN`, `INSERT` into `orders` & `order_items`, `COMMIT` / `ROLLBACK`) before triggering the Resend confirmation email
- **Access Control:** Protected admin endpoints for product CRUD, order listing, order status updates, and contact messages

## Key Features
- Product catalog with search, category filtering, and shopping cart checkout
- User registration and login with order history (`/api/my-orders` and order item checks)
- Admin dashboard with RBAC for creating, updating, and deleting products and updating order statuses
- Contact form persisting inquiries to MySQL
- Automated HTML order confirmation emails via Resend API

## Setup Instructions (Local Development)

### 1. Clone the repository
bash```
git clone [https://github.com/mohammadqassem515-lab/MKM-SHOP.git](https://github.com/mohammadqassem515-lab/MKM-SHOP.git)
cd MKM-SHOP
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create a `.env` file inside `backend/` (do not commit `.env` to Git):
```env
PORT=5000
DB_HOST=your_mysql_host
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=mkm-shop
DB_PORT=3306
RESEND_API_KEY=your_resend_api_key
MAIL_FROM="MKM-SHOP <onboarding@resend.dev>"
```

Start the backend server:
```bash
node server.js
```

### 3. Frontend Setup
Open a new terminal in the frontend directory:
```bash
npm install
npm start
```

## Project Structure
```text
MKM-SHOP/
├── backend/
│   ├── server.js
│   └── package.json
├── src/ (or frontend files)
├── README.md
└── .gitignore
```

## Notes & Limitations
- Render's free tier may experience a cold start delay (~50 seconds) on the first request after inactivity[span_0](start_span)[span_0](end_span)[span_1](start_span)[span_1](end_span)[span_2](start_span)[span_2](end_span).
- With Resend's onboarding sender (`onboarding@resend.dev`) on a free unverified domain, test confirmation emails are delivered to the verified Resend account email; connecting a custom domain enables delivery to external customers.