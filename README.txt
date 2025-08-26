
# Restaurant Management System - Database Structure

This document describes the database structure used in the Restaurant Management System. The system supports customer management, employee tracking, product and supplier handling, booking, ordering, and payments.

## Tables Overview

### 1. Customer
- Stores customer information.
- **Key Fields**: ID, Username, Contact Info, Status, Gender, DOB, Audit fields.

### 2. Employee
- Manages employee details.
- **Key Fields**: ID, Username, Role, Position, Salary, Employment Date, Audit fields.

### 3. Product Type
- Categorizes products.
- **Key Fields**: ID, Title, Description.

### 4. Product
- Contains product listings.
- **Key Fields**: ID, Title, Price, Unit, Product Type, Status, Audit fields.

### 5. Table
- Refers to restaurant seating tables.
- **Key Fields**: ID, Title, Capacity, Location, Status.

### 6. Booking
- Tracks table bookings by customers.
- **Key Fields**: ID, Customer ID, Table ID, Booking Date & Time, Status, Employee ID.

### 7. Customer Order
- Orders made by customers.
- **Key Fields**: ID, Customer ID, Product ID, Quantity, Order Date, Status, Notes, Employee ID.

### 8. Restaurant Order
- Orders placed to suppliers.
- **Key Fields**: ID, Supplier ID, Employee ID, Product ID, Order & Receive Dates, Status.

### 9. Supplier
- Supplier information.
- **Key Fields**: ID, Username, Contact, Tax ID, Status, Audit fields.

### 10. Payment
- Payment information for customer orders.
- **Key Fields**: ID, Customer ID, Order ID, Amount, Payment Method, Payment Date, Status.

## Notes
- Most tables include `created_at`, `updated_at` for data audit purposes.
- Foreign keys are used to maintain relationships between tables (e.g., customer_id, employee_id, product_id).
- Status fields support system logic control (e.g., active/block, available/unavailable).

---
**Generated for documentation and development use.**
