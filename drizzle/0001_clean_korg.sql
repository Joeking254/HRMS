CREATE TABLE `announcements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`content` text NOT NULL,
	`targetRole` varchar(50),
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `announcements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `attendance` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`attendanceDate` date NOT NULL,
	`clockIn` timestamp,
	`clockOut` timestamp,
	`hoursWorked` decimal(5,2),
	`status` enum('present','absent','late','half_day','on_leave','holiday','weekend') NOT NULL DEFAULT 'present',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `attendance_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `departments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`code` varchar(50) NOT NULL,
	`description` text,
	`headEmployeeId` int,
	`parentDepartmentId` int,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `departments_id` PRIMARY KEY(`id`),
	CONSTRAINT `departments_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`employeeNumber` varchar(50) NOT NULL,
	`firstName` varchar(100) NOT NULL,
	`lastName` varchar(100) NOT NULL,
	`middleName` varchar(100),
	`email` varchar(320) NOT NULL,
	`phone` varchar(20),
	`nationalId` varchar(50),
	`dateOfBirth` date,
	`gender` enum('male','female','other'),
	`maritalStatus` enum('single','married','divorced','widowed'),
	`nationality` varchar(100) DEFAULT 'Kenyan',
	`address` text,
	`county` varchar(100),
	`departmentId` int,
	`positionId` int,
	`managerId` int,
	`employmentType` enum('permanent','contract','casual','intern') NOT NULL DEFAULT 'permanent',
	`employmentStatus` enum('active','on_leave','suspended','terminated','retired') NOT NULL DEFAULT 'active',
	`hireDate` date NOT NULL,
	`terminationDate` date,
	`basicSalary` decimal(15,2) NOT NULL DEFAULT '0.00',
	`bankName` varchar(255),
	`bankAccountNumber` varchar(100),
	`bankBranch` varchar(255),
	`nhifNumber` varchar(50),
	`nssfNumber` varchar(50),
	`kraPin` varchar(50),
	`emergencyContactName` varchar(255),
	`emergencyContactPhone` varchar(20),
	`emergencyContactRelation` varchar(100),
	`profilePhoto` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employees_id` PRIMARY KEY(`id`),
	CONSTRAINT `employees_employeeNumber_unique` UNIQUE(`employeeNumber`)
);
--> statement-breakpoint
CREATE TABLE `employment_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`departmentId` int,
	`positionId` int,
	`salary` decimal(15,2),
	`changeType` enum('hire','promotion','transfer','demotion','salary_change','termination') NOT NULL,
	`changeDate` date NOT NULL,
	`reason` text,
	`approvedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employment_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leave_applications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`leaveTypeId` int NOT NULL,
	`startDate` date NOT NULL,
	`endDate` date NOT NULL,
	`daysRequested` decimal(5,1) NOT NULL,
	`reason` text,
	`status` enum('pending','approved','rejected','cancelled') NOT NULL DEFAULT 'pending',
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`reviewNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `leave_applications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leave_balances` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`leaveTypeId` int NOT NULL,
	`year` int NOT NULL,
	`allocated` decimal(5,1) NOT NULL DEFAULT '0.0',
	`used` decimal(5,1) NOT NULL DEFAULT '0.0',
	`pending` decimal(5,1) NOT NULL DEFAULT '0.0',
	`remaining` decimal(5,1) NOT NULL DEFAULT '0.0',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `leave_balances_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `leave_types` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`code` varchar(50) NOT NULL,
	`daysAllowed` int NOT NULL,
	`isPaid` boolean NOT NULL DEFAULT true,
	`description` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `leave_types_id` PRIMARY KEY(`id`),
	CONSTRAINT `leave_types_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`payrollRecordId` int,
	`employeeId` int NOT NULL,
	`payrollPeriodId` int,
	`amount` decimal(15,2) NOT NULL,
	`paymentMethod` enum('bank_transfer','cash','mobile_money','cheque') NOT NULL,
	`paymentDate` date NOT NULL,
	`referenceNumber` varchar(100),
	`bankName` varchar(255),
	`accountNumber` varchar(100),
	`status` enum('pending','completed','failed','reversed') NOT NULL DEFAULT 'pending',
	`description` text,
	`processedBy` int,
	`receiptGenerated` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payroll_periods` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`month` int NOT NULL,
	`year` int NOT NULL,
	`startDate` date NOT NULL,
	`endDate` date NOT NULL,
	`paymentDate` date,
	`status` enum('draft','processing','approved','paid','cancelled') NOT NULL DEFAULT 'draft',
	`processedBy` int,
	`approvedBy` int,
	`totalGross` decimal(15,2) DEFAULT '0.00',
	`totalDeductions` decimal(15,2) DEFAULT '0.00',
	`totalNet` decimal(15,2) DEFAULT '0.00',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payroll_periods_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payroll_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`payrollPeriodId` int NOT NULL,
	`employeeId` int NOT NULL,
	`basicSalary` decimal(15,2) NOT NULL,
	`houseAllowance` decimal(15,2) DEFAULT '0.00',
	`transportAllowance` decimal(15,2) DEFAULT '0.00',
	`medicalAllowance` decimal(15,2) DEFAULT '0.00',
	`otherAllowances` decimal(15,2) DEFAULT '0.00',
	`grossSalary` decimal(15,2) NOT NULL,
	`payeTax` decimal(15,2) DEFAULT '0.00',
	`nhifDeduction` decimal(15,2) DEFAULT '0.00',
	`nssfDeduction` decimal(15,2) DEFAULT '0.00',
	`loanDeduction` decimal(15,2) DEFAULT '0.00',
	`otherDeductions` decimal(15,2) DEFAULT '0.00',
	`totalDeductions` decimal(15,2) NOT NULL,
	`netSalary` decimal(15,2) NOT NULL,
	`daysWorked` int,
	`paymentStatus` enum('pending','paid','failed') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payroll_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `performance_reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`reviewerId` int NOT NULL,
	`reviewPeriod` varchar(50) NOT NULL,
	`reviewYear` int NOT NULL,
	`reviewType` enum('annual','mid_year','probation','quarterly') NOT NULL DEFAULT 'annual',
	`overallRating` decimal(3,1),
	`workQualityRating` decimal(3,1),
	`productivityRating` decimal(3,1),
	`teamworkRating` decimal(3,1),
	`communicationRating` decimal(3,1),
	`initiativeRating` decimal(3,1),
	`attendanceRating` decimal(3,1),
	`strengths` text,
	`areasForImprovement` text,
	`goals` text,
	`reviewerComments` text,
	`employeeComments` text,
	`status` enum('draft','submitted','acknowledged','completed') NOT NULL DEFAULT 'draft',
	`submittedAt` timestamp,
	`acknowledgedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `performance_reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `positions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`title` varchar(255) NOT NULL,
	`code` varchar(50) NOT NULL,
	`departmentId` int NOT NULL,
	`gradeLevel` varchar(50),
	`minSalary` decimal(15,2),
	`maxSalary` decimal(15,2),
	`description` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `positions_id` PRIMARY KEY(`id`),
	CONSTRAINT `positions_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `receipts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`receiptNumber` varchar(100) NOT NULL,
	`paymentId` int NOT NULL,
	`employeeId` int NOT NULL,
	`payrollPeriodId` int,
	`amount` decimal(15,2) NOT NULL,
	`paymentMethod` varchar(50) NOT NULL,
	`paymentDate` date NOT NULL,
	`issuedAt` timestamp NOT NULL DEFAULT (now()),
	`issuedBy` int,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `receipts_id` PRIMARY KEY(`id`),
	CONSTRAINT `receipts_receiptNumber_unique` UNIQUE(`receiptNumber`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','hr_admin','dept_manager','employee','finance') NOT NULL DEFAULT 'employee';