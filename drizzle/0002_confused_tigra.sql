-- Normalize blank references so the unique key only applies to meaningful values.
UPDATE `payments`
SET `referenceNumber` = NULL
WHERE `referenceNumber` IS NOT NULL AND TRIM(`referenceNumber`) = '';
--> statement-breakpoint

-- If duplicate references exist, keep one and rewrite the others to preserve history.
UPDATE `payments` p
JOIN (
  SELECT `referenceNumber`, MAX(`id`) AS `keep_id`
  FROM `payments`
  WHERE `referenceNumber` IS NOT NULL
  GROUP BY `referenceNumber`
  HAVING COUNT(*) > 1
) dup ON dup.`referenceNumber` = p.`referenceNumber`
SET p.`referenceNumber` = CONCAT(p.`referenceNumber`, '-DUP-', p.`id`)
WHERE p.`id` <> dup.`keep_id`;
--> statement-breakpoint

-- Keep a single linked payment per payroll record (prefer completed, otherwise latest).
UPDATE `payments` p
JOIN (
  SELECT
    `payrollRecordId`,
    MAX(CASE WHEN `status` = 'completed' THEN `id` ELSE NULL END) AS `keep_completed_id`,
    MAX(`id`) AS `keep_latest_id`
  FROM `payments`
  WHERE `payrollRecordId` IS NOT NULL
  GROUP BY `payrollRecordId`
  HAVING COUNT(*) > 1
) dup ON dup.`payrollRecordId` = p.`payrollRecordId`
SET p.`payrollRecordId` = NULL
WHERE p.`id` <> COALESCE(dup.`keep_completed_id`, dup.`keep_latest_id`);
--> statement-breakpoint

-- Ensure one receipt per payment by deleting duplicate receipts for the same payment.
DELETE r
FROM `receipts` r
JOIN (
  SELECT `paymentId`, MAX(`id`) AS `keep_id`
  FROM `receipts`
  GROUP BY `paymentId`
  HAVING COUNT(*) > 1
) dup ON dup.`paymentId` = r.`paymentId`
WHERE r.`id` <> dup.`keep_id`;
--> statement-breakpoint

ALTER TABLE `payments` ADD CONSTRAINT `payments_payrollRecordId_unique` UNIQUE(`payrollRecordId`);
--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_referenceNumber_unique` UNIQUE(`referenceNumber`);
--> statement-breakpoint
ALTER TABLE `receipts` ADD CONSTRAINT `receipts_paymentId_unique` UNIQUE(`paymentId`);
