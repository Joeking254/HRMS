# Nyeri County HRMS - Project TODO

## Phase 1: Schema & Design System
- [x] Create comprehensive database schema (employees, departments, positions, attendance, leave, payroll, payments, receipts, performance)
- [x] Apply elegant design system (colors, fonts, global CSS)
- [x] Run database migrations

## Phase 2: Backend APIs - Core HR
- [x] Employee CRUD procedures (list, get, create, update, deactivate)
- [x] Department management procedures
- [x] Position management procedures
- [x] Employment history procedures
- [x] Attendance clock-in/clock-out procedures
- [x] Attendance logs and monthly summary procedures

## Phase 3: Backend APIs - Leave, Payroll, Performance
- [x] Leave application and approval workflow procedures
- [x] Leave balance tracking procedures
- [x] Payroll processing procedures (salary, deductions, allowances)
- [x] Payment processing procedures (bank transfer, cash)
- [x] Receipt generation procedures
- [x] Performance review procedures (create, rate, history)
- [x] Reporting and analytics procedures

## Phase 4: Core Layout & Auth
- [x] Elegant DashboardLayout with sidebar navigation
- [x] Role-based routing (hr_admin, dept_manager, employee, finance)
- [x] Role assignment system (extend user table)
- [x] Protected route guards per role
- [x] Global theme and index.css design tokens

## Phase 5: Employee & Department UI
- [x] Employee list page with search and filters
- [x] Employee detail/profile page
- [x] Add/Edit employee form
- [x] Employment history timeline
- [x] Department management page
- [x] Position management page

## Phase 6: Attendance & Leave UI
- [x] Attendance clock-in/clock-out widget
- [x] Daily attendance log view
- [x] Monthly attendance summary
- [x] Leave application form
- [x] Leave approval workflow (manager view)
- [x] Leave balance tracker per employee

## Phase 7: Payroll & Payments UI
- [x] Payroll processing page (generate payslips)
- [x] Salary breakdown view (gross, deductions, net)
- [x] Payment processing form (bank/cash)
- [x] Transaction records table
- [x] Receipt generation and print/PDF export

## Phase 8: Performance & Analytics UI
- [x] Performance review form with rating scales
- [x] Review history per employee
- [x] HR analytics dashboard (headcount, charts, stats)
- [x] Payroll summary reports with charts
- [x] Leave utilization reports
- [x] CSV export for employees, payroll, payments

## Phase 9: Testing & Polish
- [x] Write vitest unit tests for key procedures (23 tests, all passing)
- [x] UI polish and responsiveness checks
- [x] Settings page with leave types, payroll config, notifications
- [x] Save final checkpoint

## Payslip Email Automation
- [ ] SMTP/email service integration (Nodemailer)
- [ ] Professional HTML payslip email template
- [ ] Backend email sending service with payslip data
- [ ] Auto-send payslips after processPayroll mutation
- [ ] Manual "Send Payslips" button in Payroll UI
- [ ] Email delivery status tracking per payroll record
- [ ] Test email sending logic
