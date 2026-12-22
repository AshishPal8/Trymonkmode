import { create } from "zustand";
import type { BillingConfig, MyBilling, PaidPlanId } from "@/lib/types";
import { apiErrorMessage, billingApi, UPGRADE_REQUIRED_EVENT } from "@/lib/api";
import { openRazorpayCheckout } from "@/lib/razorpayCheckout";
import { triggerCelebrationConfetti } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { useUserStore } from "./userStore";

export type UpgradeStep = "choose" | "paying" | "verifying" | "done";

export interface BillingStoreState {
  config: BillingConfig | null;
  billing: MyBilling | null;
  isUpgradeOpen: boolean;
  /** Why the dialog opened (e.g. a Free limit was hit). */
  upgradeReason: string | null;
  step: UpgradeStep;

  openUpgrade: (reason?: string) => void;
  closeUpgrade: () => void;
  /** Plan info (loaded once per session once payments are on). */
  loadConfig: () => Promise<void>;
  /** My plan and payments. */
  loadBilling: () => Promise<void>;
  /** Full flow: start subscription → Razorpay checkout → verify on our server. */
  upgrade: (planId: PaidPlanId) => Promise<void>;
  cancel: () => Promise<void>;
}

export const useBillingStore = create<BillingStoreState>()((set, get) => {
  /** After the plan changes: refresh billing and the profile (plan badge, Pro features). */
  const refreshAfterChange = (billing: MyBilling) => {
    set({ billing });
    useUserStore.getState().syncWithBackend();
  };

  return {
    config: null,
    billing: null,
    isUpgradeOpen: false,
    upgradeReason: null,
    step: "choose",

    openUpgrade: (reason) => {
      set({ isUpgradeOpen: true, step: "choose", upgradeReason: typeof reason === "string" ? reason : null });
      get().loadConfig();
    },
    closeUpgrade: () => {
      if (get().step === "verifying") return; // don't lose a payment mid-check
      set({ isUpgradeOpen: false });
    },

    loadConfig: async () => {
      // Kept once payments are on; if they were off, ask again (keys may have been added since).
      if (get().config?.enabled) return;
      try {
        const res = await billingApi.config();
        set({ config: res.data.data });
      } catch {
        // the modal shows "not available" without it
      }
    },

    loadBilling: async () => {
      try {
        const res = await billingApi.me();
        set({ billing: res.data.data });
      } catch {
        // keep what we have
      }
    },

    upgrade: async (planId) => {
      set({ step: "paying" });
      try {
        const session = (await billingApi.subscribe(planId)).data.data;
        const { name, email } = useUserStore.getState().user;
        const result = await openRazorpayCheckout(session, { name, email });

        if (result.status === "dismissed") return set({ step: "choose" });
        if (result.status === "failed") {
          toast.error(result.message);
          return set({ step: "choose" });
        }

        set({ step: "verifying" });
        const res = await billingApi.verify({
          paymentId: result.paymentId,
          subscriptionId: result.subscriptionId,
          signature: result.signature,
        });
        refreshAfterChange(res.data.data);
        set({ step: "done" });
        triggerCelebrationConfetti();
      } catch (err) {
        toast.error(apiErrorMessage(err, "Something went wrong. If money was deducted, email us and we'll sort it out."));
        set({ step: "choose" });
      }
    },

    cancel: async () => {
      try {
        const res = await billingApi.cancel();
        toast.success(res.data.message);
        refreshAfterChange(res.data.data);
      } catch (err) {
        toast.error(apiErrorMessage(err, "Couldn't cancel. Please email support."));
      }
    },
  };
});

// The API client fires this when the server says a Free limit was hit.
if (typeof window !== "undefined") {
  window.addEventListener(UPGRADE_REQUIRED_EVENT, (e) => {
    useBillingStore.getState().openUpgrade((e as CustomEvent<string>).detail);
  });
}
