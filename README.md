# 📡 DropRadar

> **Never overpay again.**

DropRadar is a full-stack price comparison and price-drop alert platform for Indian online shoppers. Paste a product link or search by name, compare prices across stores, view price history, and get notified when the price falls.

## ✨ Features

- 🔍 **Smart Search**: search by product URL or keywords
- 🏪 **Multi-store Comparison**: Amazon.in, Flipkart, Myntra, Ajio, Croma, Reliance Digital, Nykaa, Tata CLiQ
- 📈 **Price History**: interactive chart with 7D / 30D / 90D / 1Y / All views
- 🧠 **Buy Verdict**: "Great Deal / Fair Price / Wait / Overpriced" with a plain-language reason
- 🔔 **Price Drop Alerts**: email and web push notifications
- 🚩 **Fake Discount Detector**: spots inflated "original prices"
- 🔥 **Deals Feed**: trending drops and lowest-price-ever deals
- ❤️ **Wishlist & Collections**: save and share product lists
- ⚖️ **Compare Table**: side-by-side specs for up to 4 products
- 🧩 **Browser Extension**: Chrome/Edge overlay on product pages
- 🛠️ **Admin Panel**: manage stores, coupons and job health
- 🌗 **Dark / Light mode** and an installable **PWA**

## 🧱 Tech Stack

| Layer | Tools |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind CSS, Framer Motion, Recharts, React Query |
| Backend | Node.js, Express, TypeScript, JWT, Google OAuth |
| Database | PostgreSQL, Prisma, Redis |
| Jobs | BullMQ |
| Notifications | Nodemailer / Resend, Web Push |
| DevOps | Docker Compose, Vercel, Railway / Render |

## 📁 Project Structure

```
dropradar/
├── apps/
│   ├── web/          # React frontend
│   ├── api/          # Express backend
│   └── extension/    # Chrome/Edge extension (MV3)
├── packages/
│   └── shared/       # Shared types & utilities
├── docker-compose.yml
└── .env.example
```

## 🚀 Getting Started

```bash
# Clone the repo
git clone https://github.com/<your-username>/dropradar.git
cd dropradar

# Copy environment variables
cp .env.example .env

# Start database and Redis
docker compose up -d

# Install dependencies
npm install

# Set up the database and seed sample data
npx prisma migrate dev
npm run seed

# Run the app
npm run dev
```

Web: http://localhost:5173  
API: http://localhost:4000

## 🔌 Data Sources

DropRadar uses a pluggable **Store Adapter** system. It supports official affiliate/product-feed APIs and ships with a mock adapter and seed data so it runs out of the box. It respects each store's terms of service and robots.txt.

## 🗺️ Roadmap

- [x] Project setup, auth, seed data
- [x] Home and product page with price chart
- [ ] Alerts and notifications
- [ ] Deals feed and coupons
- [ ] Browser extension
- [ ] Admin panel
- [ ] Referral and rewards

## 🤝 Contributing

Pull requests are welcome. Please open an issue first to discuss major changes.

## 📄 License

MIT © 2026 DropRadar
