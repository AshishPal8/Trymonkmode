// Opens Razorpay's checkout for a subscription. The script is loaded only when
// someone actually upgrades, so no page pays for it otherwise.

import type { CheckoutSession } from "./types";

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (response: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptLoad: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  scriptLoad ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoad = null;
      reject(new Error("Couldn't load the payment window. Check your connection."));
    };
    document.body.appendChild(script);
  });
  return scriptLoad;
}

export type CheckoutResult =
  | { status: "paid"; paymentId: string; subscriptionId: string; signature: string }
  | { status: "dismissed" }
  | { status: "failed"; message: string };

/** Opens checkout in our colours and resolves when the user pays, fails or closes it. */
export async function openRazorpayCheckout(
  session: CheckoutSession,
  prefill: { name?: string; email?: string },
): Promise<CheckoutResult> {
  await loadScript();
  if (!window.Razorpay) throw new Error("Payment window unavailable.");
  const Razorpay = window.Razorpay;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: CheckoutResult) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    const checkout = new Razorpay({
      key: session.keyId,
      subscription_id: session.subscriptionId,
      name: "TryMonkMode",
      description: session.name,
      image: "/icon.png",
      prefill,
      theme: { color: "#0052FF" },
      handler: (res: RazorpaySuccess) =>
        finish({
          status: "paid",
          paymentId: res.razorpay_payment_id,
          subscriptionId: res.razorpay_subscription_id,
          signature: res.razorpay_signature,
        }),
      modal: { ondismiss: () => finish({ status: "dismissed" }) },
    });
    checkout.on("payment.failed", (res) =>
      finish({ status: "failed", message: res.error?.description || "The payment didn't go through." }),
    );
    checkout.open();
  });
}
