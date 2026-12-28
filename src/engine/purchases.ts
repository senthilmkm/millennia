import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * RevenueCat Configuration for Millennia Lifetime Pro ($9.99 One-Time)
 *
 * Setup in RevenueCat Dashboard & App Store Connect:
 * 1. App Store Connect -> In-App Purchases -> Create Non-Consumable product:
 *    - Product ID: `millennia_lifetime_pro`
 *    - Price: $9.99 (Tier 10)
 * 2. RevenueCat Dashboard:
 *    - Entitlement ID: `pro`
 *    - Offering: `default` -> Package: `$rc_lifetime` (Lifetime) linked to `millennia_lifetime_pro`
 * 3. Paste your public iOS SDK key (`appl_...`) below OR set `EXPO_PUBLIC_REVENUECAT_IOS_KEY` in EAS Secrets / `.env`.
 */
export const REVENUECAT_IOS_API_KEY =
  process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || 'appl_riBqBegSqjFDnkjJpYVALjccIwd';

export const REVENUECAT_ANDROID_API_KEY =
  process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || 'YOUR_REVENUECAT_ANDROID_API_KEY';

export const PRO_ENTITLEMENT_ID = 'millennia_ios_pro';
export const LIFETIME_PRODUCT_ID = 'millennia_lifetime_pro';
export const DEFAULT_LIFETIME_PRICE = '$9.99';

const PRO_CACHE_KEY = 'millennia_pro_entitlement_v1';

export interface LifetimeOfferInfo {
  priceString: string;
  productTitle: string;
  rcPackage: any | null;
  isConfigured: boolean;
}

let configured = false;
let listenerRegistered = false;
let externalUpdateCb: ((isPro: boolean) => void) | null = null;

function isRunningInExpoGo(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Constants = require('expo-constants')?.default || require('expo-constants');
    return (
      Constants?.executionEnvironment === 'storeClient' ||
      Constants?.appOwnership === 'expo'
    );
  } catch {
    return false;
  }
}

function getNativePurchasesModule(): any | null {
  if (Platform.OS === 'web' || isRunningInExpoGo()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('react-native-purchases');
    return mod?.default || mod || null;
  } catch {
    return null;
  }
}

export function isRevenueCatConfigured(): boolean {
  const key = Platform.OS === 'ios' ? REVENUECAT_IOS_API_KEY : REVENUECAT_ANDROID_API_KEY;
  return Boolean(key && !key.startsWith('YOUR_REVENUECAT_'));
}

async function readCachedPro(): Promise<boolean> {
  // Never trust mutable browser localStorage for Pro unlock on Web
  if (Platform.OS === 'web') return false;
  try {
    const val = await AsyncStorage.getItem(PRO_CACHE_KEY);
    return val === 'true';
  } catch {
    return false;
  }
}

async function writeCachedPro(val: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await AsyncStorage.setItem(PRO_CACHE_KEY, val ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

function hasProEntitlement(customerInfo: any): boolean {
  return Boolean(customerInfo?.entitlements?.active?.[PRO_ENTITLEMENT_ID]);
}

/**
 * Initializes RevenueCat on native platforms, attaches a live StoreKit/RevenueCat
 * customerInfo listener (for real-time purchases, restores & Apple refund revocations),
 * and returns the current Pro status.
 */
export async function initPurchases(onStatusChange?: (isPro: boolean) => void): Promise<boolean> {
  if (onStatusChange) externalUpdateCb = onStatusChange;
  if (Platform.OS === 'web') return false;

  const cached = await readCachedPro();
  const Purchases = getNativePurchasesModule();
  if (!Purchases || !isRevenueCatConfigured()) {
    return false;
  }

  try {
    if (!configured) {
      const apiKey = Platform.OS === 'ios' ? REVENUECAT_IOS_API_KEY : REVENUECAT_ANDROID_API_KEY;
      await Purchases.configure({ apiKey });
      configured = true;
    }
    if (!listenerRegistered && typeof Purchases.addCustomerInfoUpdateListener === 'function') {
      Purchases.addCustomerInfoUpdateListener((info: any) => {
        const active = hasProEntitlement(info);
        writeCachedPro(active);
        externalUpdateCb?.(active);
      });
      listenerRegistered = true;
    }
    const info = await Purchases.getCustomerInfo();
    const active = hasProEntitlement(info);
    await writeCachedPro(active);
    return active;
  } catch {
    // Offline on airplane mode -> preserve previously verified native receipt entitlement
    return cached;
  }
}

/**
 * Fetches the live localized Lifetime ($9.99) package from RevenueCat Offerings.
 */
export async function fetchLifetimeOffering(): Promise<LifetimeOfferInfo> {
  const fallback: LifetimeOfferInfo = {
    priceString: DEFAULT_LIFETIME_PRICE,
    productTitle: 'Millennia Lifetime Pro',
    rcPackage: null,
    isConfigured: isRevenueCatConfigured(),
  };

  if (Platform.OS === 'web') return fallback;
  const Purchases = getNativePurchasesModule();
  if (!Purchases || !isRevenueCatConfigured()) return fallback;

  try {
    if (!configured) await initPurchases();
    const offerings = await Purchases.getOfferings();
    const current = offerings?.current;
    if (!current) return fallback;

    const lifetimePkg =
      current.lifetime ||
      current.availablePackages?.find(
        (p: any) =>
          p.packageType === 'LIFETIME' ||
          p.identifier === '$rc_lifetime' ||
          p.product?.identifier === LIFETIME_PRODUCT_ID
      ) ||
      current.availablePackages?.[0] ||
      null;

    if (!lifetimePkg) return fallback;

    return {
      priceString: lifetimePkg.product?.priceString || DEFAULT_LIFETIME_PRICE,
      productTitle: lifetimePkg.product?.title || 'Millennia Lifetime Pro',
      rcPackage: lifetimePkg,
      isConfigured: true,
    };
  } catch {
    return fallback;
  }
}

/**
 * Purchases the Lifetime ($9.99 one-time) package via Apple/Google StoreKit through RevenueCat.
 */
export async function purchaseLifetime(
  rcPackage?: any | null
): Promise<{ success: boolean; isPro: boolean; cancelled?: boolean; message: string }> {
  if (Platform.OS === 'web') {
    return {
      success: false,
      isPro: false,
      message: 'Lifetime Pro purchase is available in the iOS App Store app.',
    };
  }

  const Purchases = getNativePurchasesModule();
  if (!Purchases || !isRevenueCatConfigured()) {
    return {
      success: false,
      isPro: false,
      message: isRunningInExpoGo()
        ? 'In-App Purchases work in TestFlight & App Store builds (not inside Expo Go).'
        : 'In-App Purchases are not configured yet. Add your RevenueCat API key in src/engine/purchases.ts.',
    };
  }

  try {
    let pkg = rcPackage;
    if (!pkg) {
      const offer = await fetchLifetimeOffering();
      pkg = offer.rcPackage;
    }
    if (!pkg) {
      return {
        success: false,
        isPro: false,
        message: 'Lifetime plan is temporarily unavailable. Please check your connection and try again.',
      };
    }

    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const active = hasProEntitlement(customerInfo);
    if (active) {
      await writeCachedPro(true);
      return {
        success: true,
        isPro: true,
        message: '✦ Welcome to Millennia Lifetime Pro!',
      };
    }
    return {
      success: false,
      isPro: false,
      message: 'Purchase completed, verifying entitlement...',
    };
  } catch (err: any) {
    if (err?.userCancelled) {
      return { success: false, isPro: false, cancelled: true, message: 'Purchase cancelled' };
    }
    return {
      success: false,
      isPro: false,
      message: err?.message || 'Could not complete purchase. Please try again.',
    };
  }
}

/**
 * Restores prior Lifetime Pro purchases (required by Apple App Store Review Guidelines).
 */
export async function restoreLifetimePurchases(): Promise<{ isPro: boolean; message: string }> {
  if (Platform.OS === 'web') {
    return { isPro: false, message: 'Restore Purchases is available on iOS and Android.' };
  }

  const Purchases = getNativePurchasesModule();
  if (!Purchases || !isRevenueCatConfigured()) {
    return {
      isPro: false,
      message: isRunningInExpoGo()
        ? 'Restore Purchases works in TestFlight & App Store builds (not inside Expo Go).'
        : 'Store restore requires your RevenueCat API key in src/engine/purchases.ts.',
    };
  }

  try {
    if (!configured) await initPurchases();
    const customerInfo = await Purchases.restorePurchases();
    const active = hasProEntitlement(customerInfo);
    await writeCachedPro(active);
    externalUpdateCb?.(active);
    return active
      ? { isPro: true, message: '✓ Millennia Lifetime Pro restored!' }
      : { isPro: false, message: 'No previous Lifetime Pro purchase found for this Apple ID.' };
  } catch (err: any) {
    return {
      isPro: false,
      message: err?.message || 'Could not restore purchases. Please try again.',
    };
  }
}
