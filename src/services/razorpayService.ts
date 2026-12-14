import { getStoredApiUrl, getSessionAuthToken } from './api';

/**
 * Razorpay Payment Gateway Integration Service
 * Social Shuffle Pune — Board Game Meetups
 */

export interface RazorpayConfig {
  keyId: string;
  currency: string;
  enabled: boolean;
  isLive: boolean;
  companyName: string;
  themeColor: string;
}

export interface RazorpayOrderRequest {
  amount: number; // in INR
  eventId: string;
  eventTitle: string;
  paxCount: number;
  participantName: string;
  participantEmail: string;
  participantPhone: string;
  notes?: string;
}

export interface RazorpayOrderResponse {
  success: boolean;
  orderId: string;
  amount: number; // in paise
  currency: string;
  keyId: string;
  message?: string;
}

export interface RazorpayPaymentSuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

declare global {
  interface Window {
    Razorpay?: any;
  }
}

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

/**
 * Dynamically loads the official Razorpay Checkout.js script
 */
export const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      return resolve(false);
    }

    if (window.Razorpay) {
      return resolve(true);
    }

    const existingScript = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
    if (existingScript) {
      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        if (window.Razorpay) {
          clearInterval(interval);
          resolve(true);
        } else if (attempts > 30) {
          clearInterval(interval);
          resolve(false);
        }
      }, 100);
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      resolve(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      console.warn('[Razorpay] Failed to load Razorpay checkout script from CDN');
      resolve(false);
    };
    document.head.appendChild(script);
  });
};

const resolvePaymentUrl = (endpoint: string): string => {
  const base = getStoredApiUrl().replace(/\/+$/, '');
  const clean = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  if (base.endsWith('/api') && clean.startsWith('/api/')) {
    return `${base.slice(0, -4)}${clean}`;
  }
  return `${base}${clean}`;
};

const buildPaymentHeaders = (includeJson = false): Record<string, string> => {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getSessionAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

/**
 * Retrieves the active Razorpay configuration
 */
export const fetchRazorpayConfig = async (): Promise<RazorpayConfig> => {
  try {
    const res = await fetch(resolvePaymentUrl('/payments/razorpay/config'), {
      mode: 'cors',
      credentials: 'include',
      headers: buildPaymentHeaders(false)
    });
    if (res.ok) {
      const data = await res.json();
      return {
        keyId: data.keyId || (import.meta.env.VITE_RAZORPAY_KEY_ID as string) || 'rzp_test_U18pffVsjSIFV1',
        currency: data.currency || 'INR',
        enabled: data.enabled !== false,
        isLive: Boolean(data.isLive),
        companyName: data.companyName || 'Social Shuffle Pune',
        themeColor: data.themeColor || '#FF751F'
      };
    }
  } catch (err) {
    console.warn('[Razorpay] Could not load backend config, using defaults:', err);
  }

  const envKey = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_RAZORPAY_KEY_ID) as string;
  return {
    keyId: envKey || 'rzp_test_U18pffVsjSIFV1',
    currency: 'INR',
    enabled: true,
    isLive: false,
    companyName: 'Social Shuffle Pune',
    themeColor: '#FF751F'
  };
};

/**
 * Creates an order with the backend
 */
export const createRazorpayOrder = async (
  req: RazorpayOrderRequest
): Promise<RazorpayOrderResponse> => {
  try {
    const res = await fetch(resolvePaymentUrl('/payments/razorpay/create-order'), {
      method: 'POST',
      mode: 'cors',
      credentials: 'include',
      headers: buildPaymentHeaders(true),
      body: JSON.stringify(req)
    });

    const parsed = await res.json().catch(() => null);
    if (res.ok && parsed?.orderId) {
      return parsed;
    }

    return {
      success: false,
      orderId: '',
      amount: Math.round(req.amount * 100),
      currency: 'INR',
      keyId: '',
      message: parsed?.message || parsed?.error || `Failed to create Razorpay order (HTTP ${res.status}).`
    };
  } catch (err: any) {
    console.warn('[Razorpay] Backend create-order failed:', err);
    return {
      success: false,
      orderId: '',
      amount: Math.round(req.amount * 100),
      currency: 'INR',
      keyId: '',
      message: err?.message || 'Unable to reach Razorpay order server.'
    };
  }
};

/**
 * Verifies payment confirmation with backend
 */
export const verifyRazorpayPayment = async (data: {
  razorpayPaymentId: string;
  razorpayOrderId?: string;
  razorpaySignature?: string;
  eventId: string;
  amount: number;
  participantId?: string;
  registrationId?: string;
}): Promise<{ success: boolean; message: string }> => {
  try {
    const res = await fetch(resolvePaymentUrl('/payments/razorpay/verify-payment'), {
      method: 'POST',
      mode: 'cors',
      credentials: 'include',
      headers: buildPaymentHeaders(true),
      body: JSON.stringify(data)
    });

    const parsed = await res.json().catch(() => null);
    if (res.ok) {
      return parsed || { success: true, message: 'Payment confirmed successfully via Razorpay!' };
    }
    return {
      success: false,
      message: parsed?.message || parsed?.error || `Payment verification failed (HTTP ${res.status}).`
    };
  } catch (err: any) {
    console.warn('[Razorpay] Verification endpoint warning:', err);
    return {
      success: false,
      message: err?.message || 'Unable to reach payment verification server. Please try again.'
    };
  }
};

/**
 * Launches the official native Razorpay Checkout popup
 */
export const openNativeRazorpayCheckout = async (params: {
  orderId: string;
  amount: number; // in INR
  eventTitle: string;
  paxCount: number;
  participantName: string;
  participantEmail: string;
  participantPhone: string;
  onSuccess: (paymentDetails: RazorpayPaymentSuccessResponse) => void;
  onDismiss?: () => void;
}): Promise<boolean> => {
  const isLoaded = await loadRazorpayScript();
  if (!isLoaded || !window.Razorpay) {
    return false;
  }

  const config = await fetchRazorpayConfig();

  try {
    const options = {
      key: config.keyId,
      amount: Math.round(params.amount * 100), // in paise
      currency: config.currency || 'INR',
      name: config.companyName || 'Social Shuffle Pune',
      description: `${params.eventTitle} (${params.paxCount} ${params.paxCount > 1 ? 'Shufflers' : 'Shuffler'})`,
      order_id: params.orderId,
      prefill: {
        name: params.participantName,
        email: params.participantEmail,
        contact: params.participantPhone
      },
      theme: {
        color: config.themeColor || '#FF751F'
      },
      modal: {
        ondismiss: () => {
          if (params.onDismiss) params.onDismiss();
        }
      },
      handler: (response: RazorpayPaymentSuccessResponse) => {
        params.onSuccess(response);
      }
    };

    const rzp = new window.Razorpay(options);
    rzp.open();
    return true;
  } catch (err) {
    console.error('[Razorpay] Error launching native checkout:', err);
    return false;
  }
};
