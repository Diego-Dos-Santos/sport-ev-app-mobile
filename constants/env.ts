/**
 * Environment Configuration for Sport-Ev Mobile App
 * 
 * Expo automatically loads variables prefixed with EXPO_PUBLIC_
 * from .env files in the project root.
 * 
 * IMPORTANT:
 * - Variables MUST start with EXPO_PUBLIC_ to be accessible
 * - Do NOT use NEXT_PUBLIC_ prefix (that's for Next.js)
 * - Do NOT store secret keys in the mobile app
 */

// Get environment variables from Expo
const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key];
  
  // If value exists, use it
  if (value) {
    return value;
  }
  
  // If defaultValue is provided (even if empty string), use it
  if (defaultValue !== undefined) {
    return defaultValue;
  }
  
  // No value and no defaultValue - this is an error
  const error = `❌ Missing required environment variable: ${key}\n\n` +
    `Please create a .env file in apps/mobile/ with:\n` +
    `${key}=your_value_here\n\n` +
    `See .env.example for reference.`;
  
  if (__DEV__) {
    console.error(error);
    // In development, throw error to make it obvious
    throw new Error(error);
  } else {
    // In production, log warning but don't crash
    console.warn(`⚠️  ${error}`);
    return '';
  }
};

/**
 * Backend API URL
 * 
 * Development: Use your local machine IP address (NOT localhost)
 * To find your IP on macOS:
 *   System Settings -> Wi-Fi -> IP Address
 *   Or run: ifconfig | grep "inet " | grep -v 127.0.0.1
 * 
 * Example: http://192.168.1.100:3000
 * 
 * Production: https://api.sportev.app
 */
export const API_URL = getEnvVar('EXPO_PUBLIC_API_URL', 'http://localhost:3000');

/**
 * Web Admin URL (for serving images and static assets)
 * 
 * Development: Use your local machine IP address (NOT localhost)
 * The web admin typically runs on port 3005
 * 
 * Example: http://192.168.1.100:3005
 * Production: https://sportev.app
 */
export const WEB_URL = getEnvVar('EXPO_PUBLIC_WEB_URL', '');

/**
 * Stripe Publishable Key
 * Get this from: https://dashboard.stripe.com/apikeys
 */
export const STRIPE_PUBLISHABLE_KEY = getEnvVar('EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY', '');

/**
 * App Environment
 * Options: 'development' | 'production'
 */
export const APP_ENV = getEnvVar('EXPO_PUBLIC_APP_ENV', 'development') as 'development' | 'production';

/**
 * Check if running in development mode
 */
export const IS_DEV = APP_ENV === 'development' || __DEV__;

/**
 * Check if running in production mode
 */
export const IS_PROD = APP_ENV === 'production' && !__DEV__;

/**
 * Resolve image URL - converts relative URLs to absolute URLs
 * 
 * If the URL is already absolute (starts with http:// or https://), returns it as-is.
 * If the URL is relative, prefixes it with WEB_URL.
 * 
 * @param url - Image URL (can be relative or absolute)
 * @returns Resolved absolute URL or undefined if url is falsy
 */
export function resolveImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  
  // If already absolute, check if it uses localhost and replace with WEB_URL
  if (url.startsWith('http://') || url.startsWith('https://')) {
    // Replace localhost/127.0.0.1 with actual IP for mobile devices
    if (WEB_URL && (url.includes('localhost') || url.includes('127.0.0.1'))) {
      // Extract the path from the URL
      const urlObj = new URL(url);
      const path = urlObj.pathname;
      // Replace with WEB_URL
      return `${WEB_URL}${path}`;
    }
    return url;
  }
  
  // If WEB_URL is configured, prefix the relative URL
  if (WEB_URL) {
    // Ensure URL starts with / if it doesn't already
    const path = url.startsWith('/') ? url : `/${url}`;
    return `${WEB_URL}${path}`;
  }
  
  // Fallback: return as-is (might not work, but better than crashing)
  return url;
}

// Validate critical environment variables on app start
if (__DEV__) {
  console.log('📱 Environment Configuration:');
  console.log(`   API_URL: ${API_URL}`);
  console.log(`   WEB_URL: ${WEB_URL || '⚠️  Not set (images may not load)'}`);
  console.log(`   APP_ENV: ${APP_ENV}`);
  console.log(`   STRIPE_KEY: ${STRIPE_PUBLISHABLE_KEY ? '✅ Set' : '⚠️  Not set'}`);
  
  // Warn if using localhost in development (won't work on physical devices)
  if (API_URL.includes('localhost') || API_URL.includes('127.0.0.1')) {
    console.warn('\n⚠️  WARNING: API_URL uses localhost/127.0.0.1');
    console.warn('   This will NOT work on physical devices or emulators.');
    console.warn('   Use your local IP address instead (e.g., http://192.168.1.100:3000)');
    console.warn('   Find your IP: System Settings -> Wi-Fi -> IP Address\n');
  }
  
  // Warn if WEB_URL is not set (images won't load)
  if (!WEB_URL) {
    console.warn('\n⚠️  WARNING: EXPO_PUBLIC_WEB_URL is not set');
    console.warn('   Images may not load correctly.');
    console.warn('   Set EXPO_PUBLIC_WEB_URL=http://YOUR_IP:3005 in your .env file\n');
  }
}

