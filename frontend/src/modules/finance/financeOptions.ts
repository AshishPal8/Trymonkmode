import type { TransactionItem } from "@/lib/types";

/** How the user paid. Used by the Finance form and Quick add. */
export const PAYMENT_METHODS: TransactionItem["paymentMethod"][] = ["UPI", "Online", "Cash", "Credit Card"];

/** Categories offered for each kind of transaction; "Other" catches the rest. */
export const TX_CATEGORIES: Record<TransactionItem["type"], TransactionItem["category"][]> = {
  expense: ["Food", "Transport", "Shopping", "Rent", "Health", "Tech & Subscriptions", "Other"],
  income: ["Salary", "Other"],
};
