/**
 * Backend Configuration
 * Update this file to change the backend URL based on your needs
 */

export const BACKEND_CONFIG = {
  // OPTION 1: Local Network (Default - works when phone and computer on same WiFi without AP Isolation)
  LOCAL_IP: 'http://192.168.178.157:8000',
  
  // OPTION 2: Mobile Hotspot IP (Use this when connecting phone via laptop hotspot)
  // Update this to match your hotspot IP (check ipconfig when hotspot is on)
  HOTSPOT_IP: 'http://10.209.117.65:8000',
  
  // OPTION 3: Public Backend URL (if your backend is deployed to cloud)
  // Uncomment and update this if you have a public backend
  // PUBLIC_URL: 'https://your-backend.com',
  
  // OPTION 4: Ngrok Tunnel (for temporary public access)
  // Run: ngrok http 8000
  // Then paste the URL here (e.g., 'https://abc123.ngrok.io')
  NGROK_URL: 'https://beaconless-nonexhortative-reda.ngrok-free.dev',
  
  // OPTION 5: Use mock data (for testing without backend)
  USE_MOCK: false,
  
  // AUTO-DETECT: Set to true to automatically use HOTSPOT_IP when available
  AUTO_DETECT_HOTSPOT: true,
};

/**
 * Get the active backend URL based on configuration
 */
export const getActiveBackendUrl = (): string => {
  // Priority 1: Use ngrok if configured
  if (BACKEND_CONFIG.NGROK_URL) {
    console.log('🌐 Using ngrok tunnel:', BACKEND_CONFIG.NGROK_URL);
    return BACKEND_CONFIG.NGROK_URL;
  }
  
  // Priority 2: Use public URL if configured
  // if (BACKEND_CONFIG.PUBLIC_URL) {
  //   console.log('🌐 Using public backend:', BACKEND_CONFIG.PUBLIC_URL);
  //   return BACKEND_CONFIG.PUBLIC_URL;
  // }
  
  // Priority 3: Use hotspot IP if auto-detect is enabled
  if (BACKEND_CONFIG.AUTO_DETECT_HOTSPOT) {
    console.log('🌐 Using hotspot IP:', BACKEND_CONFIG.HOTSPOT_IP);
    return BACKEND_CONFIG.HOTSPOT_IP;
  }
  
  // Priority 4: Use local WiFi IP
  console.log('🌐 Using local IP:', BACKEND_CONFIG.LOCAL_IP);
  return BACKEND_CONFIG.LOCAL_IP;
};

