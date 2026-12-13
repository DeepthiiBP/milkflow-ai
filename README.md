# MilkFlow AI 🥛
### Smart Dairy Delivery and Billing Management System

**Live Application:** https://mysuru-milk-round.lovable.app  
**GitHub Repository:** https://github.com/DeepthiiBP/milkflow-ai

## 1. About the Project

MilkFlow AI is a web-based dairy delivery management application designed for small dairy businesses. It helps dairy owners manage household subscriptions, delivery staff, daily milk deliveries, customer requests, and monthly billing in one place.

The application digitizes manual dairy operations and improves transparency between customers, delivery staff, and the dairy owner.

## 2. Problem Statement

Traditional dairy businesses often depend on notebooks and manual communication to manage daily deliveries. This can lead to:
- Missed milk pause and resume requests.
- Errors in delivery records.
- Time-consuming monthly bill calculations.
- Customer disputes regarding bills.
- Difficulty monitoring delivery staff activities.

## 3. Key Features

### Customer
- View household subscription details.
- Pause and resume milk delivery.
- View the current month's bill.
- Track daily delivery history.
- View the milk price per litre.

### Delivery Staff
- View assigned households.
- Record daily milk deliveries.
- Enter delivered quantities.
- Update delivery status.

### Dairy Owner
- View all registered households.
- Monitor active and paused subscriptions.
- Assign customers to households.
- Assign delivery staff to households.
- Pause and resume household subscriptions.
- View monthly household bills and delivery records.
- Monitor monthly delivery quantities and revenue.

## 4. Technology Stack

- **Frontend:** React, TypeScript, Vite
- **UI:** Tailwind CSS and component-based UI
- **Routing:** TanStack Router
- **Backend and Database:** Lovable Cloud
- **Authentication:** User authentication with role-based access
- **Development Platform:** Lovable
- **Version Control:** GitHub

## 5. Billing Logic

The application uses a milk price of **₹56 per litre**.

Monthly bill calculation:

`Monthly Bill = Total Delivered Litres × ₹56`

Only recorded successful deliveries are included in the bill. Paused or undelivered days are not charged.

**Example:**

If a household receives 13 litres during the month:

13 × ₹56 = **₹728**

## 6. Sample Data

The application includes eight sample households with different daily milk requirements and subscription statuses to demonstrate the system.

## 7. Application Workflow

1. Users sign in to the application.
2. The system identifies their role: Customer, Staff, or Owner.
3. Customers manage their subscriptions and view bills.
4. Delivery staff record daily deliveries.
5. The owner monitors households, staff assignments, delivery records, and monthly billing.

## 8. Running the Project

The application was developed using Lovable and connected to Lovable Cloud.

To run the project locally:

```bash
git clone https://github.com/DeepthiiBP/milkflow-ai.git
cd milkflow-ai
npm install
npm run dev
```

Configure the required environment variables and backend connection using the project's Lovable Cloud configuration before running locally.

## 9. Expected Benefits

- Reduces manual record keeping.
- Makes delivery tracking easier.
- Improves billing transparency.
- Helps avoid missed pause and resume requests.
- Provides centralized monitoring for dairy owners.
- Improves coordination between customers and delivery staff.

## 10. Future Enhancements

- Automated WhatsApp delivery notifications.
- Digital payment integration.
- AI-based delivery demand forecasting.
- Advanced business analytics.
- Automated monthly bill notifications.

## 11. Live Demo

Visit: https://mysuru-milk-round.lovable.app

---

**Project Name:** MilkFlow AI  
**Track:** AI App Building  
**Developed for:** Gokula Fresh Dairy – Competition Brief 2
