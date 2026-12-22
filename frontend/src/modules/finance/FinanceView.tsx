"use client";

import React, { useState, useMemo } from "react";
import { useApp } from "@/lib/store";
import {
  Plus,
  Utensils,
  Car,
  Home,
  Tv,
  ShoppingBag,
  HeartPulse,
  Briefcase,
  Wallet,
  Trash2,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  formatCurrency,
  formatDatePretty,
  getTodayDateString,
} from "@/lib/utils";
import { TransactionItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ModuleContainer } from "@/components/layout/ModuleContainer";
import { MoreMenu } from "@/components/layout/MoreMenu";
import { PageToolbar, ToolbarButton, TOOLBAR_CONTROL } from "@/components/layout/PageToolbar";
import { FinanceSummaryModal } from "./FinanceSummaryModal";
import { MoneyPlanCard } from "./MoneyPlanCard";
import { RecurringMoneyCard, SpendingReportCard } from "./FinanceProCards";
import { CustomSelect } from "@/components/ui/select";
import { CustomDatePicker } from "@/components/ui/date-picker";
import { Modal } from "@/components/ui/modal";
import { ChipChoice } from "@/components/ui/chip-choice";
import { PAYMENT_METHODS, TX_CATEGORIES } from "./financeOptions";
import { AmountInput, TypeToggle } from "./AmountInput";
import { FinanceSideCard } from "./FinanceSideCard";
import { MonkCard } from "./MonkCard";
import { useUserStore } from "@/stores/userStore";
import { Input } from "@/components/ui/input";

type TimeframeMode = "daily" | "monthly" | "yearly" | "all";

export function FinanceView() {
  const { transactions, addTransaction, deleteTransaction } = useApp();

  const todayStr = getTodayDateString();
  const [showSummary, setShowSummary] = useState(false);
  const isPro = useUserStore((s) => s.user.planTier) !== "free";
  const userName = useUserStore((s) => s.user.name);
  const [timeframe, setTimeframe] = useState<TimeframeMode>("monthly");

  // Selected date pointers
  const [selectedDate, setSelectedDate] = useState<string>(todayStr); // YYYY-MM-DD for daily
  const [selectedMonth, setSelectedMonth] = useState<string>(
    todayStr.slice(0, 7),
  ); // YYYY-MM for monthly
  const [selectedYear, setSelectedYear] = useState<number>(
    parseInt(todayStr.slice(0, 4), 10),
  ); // YYYY for yearly

  const [activeTab, setActiveTab] = useState<"all" | "expense" | "income">(
    "all",
  );
  const [showAddModal, setShowAddModal] = useState(false);

  // New Transaction Form State
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState<TransactionItem["category"]>("Food");
  const [paymentMethod, setPaymentMethod] =
    useState<TransactionItem["paymentMethod"]>("UPI");
  const [txDate, setTxDate] = useState(getTodayDateString());

  // Date Navigation Handlers
  const handlePrevDate = () => {
    if (timeframe === "daily") {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() - 1);
      setSelectedDate(d.toISOString().slice(0, 10));
    } else if (timeframe === "monthly") {
      const [y, m] = selectedMonth.split("-").map(Number);
      const prev = new Date(y, m - 2, 1);
      setSelectedMonth(
        `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`,
      );
    } else if (timeframe === "yearly") {
      setSelectedYear((prev) => prev - 1);
    }
  };

  const handleNextDate = () => {
    if (timeframe === "daily") {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() + 1);
      setSelectedDate(d.toISOString().slice(0, 10));
    } else if (timeframe === "monthly") {
      const [y, m] = selectedMonth.split("-").map(Number);
      const next = new Date(y, m, 1);
      setSelectedMonth(
        `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`,
      );
    } else if (timeframe === "yearly") {
      setSelectedYear((prev) => prev + 1);
    }
  };

  // Month Display Name Helper (e.g., "August 2026")
  const getMonthDisplayName = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    const date = new Date(y, m - 1, 1);
    return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  };

  // Filtered Transactions according to Timeframe & Category Tab
  const timeframeTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (timeframe === "daily") {
        return t.date === selectedDate;
      } else if (timeframe === "monthly") {
        return t.date.startsWith(selectedMonth);
      } else if (timeframe === "yearly") {
        return t.date.startsWith(String(selectedYear));
      }
      return true; // 'all'
    });
  }, [transactions, timeframe, selectedDate, selectedMonth, selectedYear]);

  // Tab Filtering (Expense vs Income)
  const displayTransactions = useMemo(() => {
    return timeframeTransactions.filter((t) => {
      if (activeTab !== "all" && t.type !== activeTab) return false;
      return true;
    });
  }, [timeframeTransactions, activeTab]);

  // Dynamic Calculations for Current Timeframe
  const timeframeIncome = useMemo(() => {
    return timeframeTransactions
      .filter((t) => t.type === "income")
      .reduce((acc, curr) => acc + curr.amount, 0);
  }, [timeframeTransactions]);

  const timeframeExpense = useMemo(() => {
    return timeframeTransactions
      .filter((t) => t.type === "expense")
      .reduce((acc, curr) => acc + curr.amount, 0);
  }, [timeframeTransactions]);


  const handleCreateTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;

    addTransaction({
      title: title.trim(),
      amount: parseFloat(amount) || 0,
      type,
      category,
      paymentMethod,
      date: txDate,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });

    setTitle("");
    setAmount("");
    setTxDate(getTodayDateString());
    setShowAddModal(false);
  };

  const getCategoryIcon = (cat: TransactionItem["category"]) => {
    switch (cat) {
      case "Salary":
        return <Briefcase className="w-4 h-4 text-emerald-500" />;
      case "Food":
        return <Utensils className="w-4 h-4 text-amber-500" />;
      case "Transport":
        return <Car className="w-4 h-4 text-blue-500" />;
      case "Tech & Subscriptions":
        return <Tv className="w-4 h-4 text-purple-500" />;
      case "Rent":
        return <Home className="w-4 h-4 text-sky-500" />;
      case "Health":
        return <HeartPulse className="w-4 h-4 text-rose-500" />;
      case "Other":
        return <Wallet className="w-4 h-4 text-zinc-500" />;
      case "Shopping":
      default:
        return <ShoppingBag className="w-4 h-4 text-pink-500" />;
    }
  };

  return (
    <ModuleContainer>
      {/* Period, date stepper and actions in one row */}
      <PageToolbar
        title="Finance"
        subtitle="Where your money comes and goes."
        left={
          <>
            <CustomSelect
              className={`${TOOLBAR_CONTROL} w-24 sm:w-32 shrink-0`}
              value={timeframe}
              onChange={(v) => setTimeframe(v as TimeframeMode)}
              options={[
                { value: "daily", label: "Daily" },
                { value: "monthly", label: "Monthly" },
                { value: "yearly", label: "Yearly" },
                { value: "all", label: "All time" },
              ]}
            />
            {timeframe !== "all" && (
              <div className="h-9 min-w-0 flex items-center rounded-xl border border-border bg-card">
                <button type="button" onClick={handlePrevDate} aria-label="Previous period" className="h-full px-1 sm:px-2 text-muted-foreground hover:text-foreground cursor-pointer">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="sm:px-1 text-xs font-semibold text-card-foreground truncate">
                  {timeframe === "daily"
                    ? formatDatePretty(selectedDate)
                    : timeframe === "monthly"
                      ? getMonthDisplayName(selectedMonth)
                      : selectedYear}
                </span>
                <button type="button" onClick={handleNextDate} aria-label="Next period" className="h-full px-1 sm:px-2 text-muted-foreground hover:text-foreground cursor-pointer">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        }
      >
        <MoreMenu items={[{ label: "AI summary", icon: <Sparkles className="w-4 h-4 text-primary" />, onSelect: () => setShowSummary(true) }]} />
        <ToolbarButton icon={<Plus className="w-3.5 h-3.5" />} label="Add transaction" onClick={() => setShowAddModal(true)} />
      </PageToolbar>
      <FinanceSummaryModal isOpen={showSummary} onClose={() => setShowSummary(false)} />

      {/* Balance (3/4) with the Pro / AI card beside it (1/4) */}
      <div className="grid lg:grid-cols-4 gap-4">
      <div className="lg:col-span-3 ios-card rounded-3xl p-5 sm:p-6">
        <MonkCard
          periodLabel={
            timeframe === "daily"
              ? formatDatePretty(selectedDate)
              : timeframe === "monthly"
                ? getMonthDisplayName(selectedMonth)
                : timeframe === "yearly"
                  ? String(selectedYear)
                  : "All time"
          }
          periodShort={
            timeframe === "daily"
              ? `${selectedDate.slice(8, 10)}/${selectedDate.slice(5, 7)}`
              : timeframe === "monthly"
                ? `${selectedMonth.slice(5, 7)}/${selectedMonth.slice(2, 4)}`
                : timeframe === "yearly"
                  ? String(selectedYear)
                  : "∞"
          }
          income={timeframeIncome}
          expense={timeframeExpense}
          transactions={timeframeTransactions.length}
          holder={userName}
          isPro={isPro}
        />
      </div>

        <FinanceSideCard isPro={isPro} onSummary={() => setShowSummary(true)} />
      </div>

      {/* Pro tools. Free users only see the short card above, not three big locked ones. */}
      {isPro && (
        <>
          <MoneyPlanCard refreshKey={transactions.length} />
          <div className="grid lg:grid-cols-2 gap-4">
            <RecurringMoneyCard />
            <SpendingReportCard refreshKey={transactions.length} />
          </div>
        </>
      )}

      {/* Filterable Transactions List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">
            Transactions ({displayTransactions.length})
          </h3>
          <div className="flex p-1 ios-card rounded-2xl bg-card border border-border">
            {(["all", "expense", "income"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                  activeTab === tab
                    ? "bg-primary text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {displayTransactions.length === 0 ? (
          <div className="p-12 text-center rounded-3xl ios-card border border-border space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto shadow-sm">
              <CreditCard className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-foreground">
                No Transactions for this Period
              </h4>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                No recorded income or expenses in this timeframe. Click below to
                add a transaction.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => {
                setTxDate(
                  timeframe === "daily" ? selectedDate : getTodayDateString(),
                );
                setShowAddModal(true);
              }}
              className="bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-xl px-4 py-2 shadow-sm cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Transaction</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {displayTransactions.map((tx) => (
              <div
                key={tx.id}
                className="p-3.5 rounded-2xl ios-card transition flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-muted">
                    {getCategoryIcon(tx.category)}
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-semibold text-card-foreground">
                      {tx.title}
                    </h4>
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <span>{formatDatePretty(tx.date)}</span>
                      <span>•</span>
                      <span>{tx.paymentMethod}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs sm:text-sm font-bold font-mono ${
                      tx.type === "income"
                        ? "text-[#22C55E]"
                        : "text-card-foreground"
                    }`}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatCurrency(tx.amount)}
                  </span>

                  <button
                    onClick={() => deleteTransaction(tx.id)}
                    className="p-1.5 text-muted-foreground hover:text-rose-500 rounded-lg transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Transaction Modal with Date Picker */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={type === "expense" ? "Add expense" : "Add income"}
        topAccentColor={type === "expense" ? "#FF5C39" : "#22C55E"}
        maxWidth="md"
      >
        <form onSubmit={handleCreateTransaction} className="space-y-4 pt-1">
          <TypeToggle
            value={type}
            onChange={(t) => {
              setType(t);
              setCategory(TX_CATEGORIES[t][0]);
            }}
          />

          <AmountInput key={type} value={amount} onChange={setAmount} tone={type} />

          <div className="space-y-4">
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <Input
                type="text"
                required
                maxLength={255}
                placeholder={type === "expense" ? "What for? e.g. Lunch, Uber" : "From? e.g. Salary, freelance"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <CustomDatePicker value={txDate} onChange={setTxDate} className="w-36" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Category</label>
              <ChipChoice value={category} onChange={setCategory} options={TX_CATEGORIES[type]} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5">
                {type === "expense" ? "Paid with" : "Received via"}
              </label>
              <ChipChoice value={paymentMethod} onChange={setPaymentMethod} options={PAYMENT_METHODS} />
            </div>
          </div>

          <Button
            type="submit"
            disabled={!(Number(amount) > 0) || !title.trim()}
            style={{ backgroundColor: type === "expense" ? "#FF5C39" : "#22C55E" }}
            className="w-full h-12 rounded-2xl text-white text-sm font-bold shadow-md transition active:scale-[0.98] hover:brightness-105 cursor-pointer disabled:opacity-50"
          >
            {Number(amount) > 0
              ? `${type === "expense" ? "Add expense" : "Add income"} · ${formatCurrency(Number(amount))}`
              : type === "expense"
                ? "Add expense"
                : "Add income"}
          </Button>
        </form>
      </Modal>
    </ModuleContainer>
  );
}
