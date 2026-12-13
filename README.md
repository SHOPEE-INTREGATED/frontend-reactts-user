<div align="center">
  <h1>📊 Gesi Fresh Shopee — Seller Dashboard &amp; Pricing Calculator UI</h1>
  <p><strong>Modern React + TypeScript Seller Operations Cockpit for Marketplace Margin &amp; Order Management</strong></p>

  <p>
    <img src="https://img.shields.io/badge/UI-React%2019-61DAFB?style=flat-square&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/Language-TypeScript-3178C6?style=flat-square&logo=typescript" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Styles-Tailwind%20CSS%204-38B2AC?style=flat-square&logo=tailwind-css" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/State-TanStack%20Query%20%26%20Table-FF4154?style=flat-square" alt="TanStack" />
    <img src="https://img.shields.io/badge/Charts-ECharts%206-AA344D?style=flat-square" alt="ECharts" />
  </p>
</div>

---

> **Project Status:** Pre-Production / R&amp;D Prototype connected to `SHOPEE-INTREGATED/backend-laravel`.

## 🖥️ Core Pages & Modules

- **Executive Dashboard (`DashboardPage`):** Sales summary, net margin performance, and key marketplace metrics visualized with **ECharts**.
- **HPP Pricing Calculator (`PricingCalculatorPage`):** Interactive pricing simulation accounting for product HPP, platform/admin fees, and desired profit margin.
- **Products & Orders (`ProductsPage`, `OrdersPage`):** Product variant synchronization, stock/price updates, order tracking, and shipping label workflows via **TanStack Table**.
- **Strategy Analytics & Expenses (`StrategyAnalyticsPage`, `ExpensesPage`):** Operational cost tracking, fee drift monitoring, and store configuration (`SettingsPage`).

---

## 🚀 Local Setup

```bash
npm install
cp .env.example .env
npm run dev
```
