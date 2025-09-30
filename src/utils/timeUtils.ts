// 🔥 NEW: Time utilities for Berlin timezone formatting
// All arithmetic done in epoch ms (UTC), display only in Europe/Berlin

/**
 * Convert epoch milliseconds to Berlin date string (YYYY-MM-DD)
 */
export const epochToBerlinDate = (epochMs: number): string => {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "—";
  }
  
  try {
    const date = new Date(epochMs);
    return date.toLocaleDateString('en-CA', { 
      timeZone: 'Europe/Berlin' 
    }); // Returns YYYY-MM-DD format
  } catch (error) {
    console.error('Error converting epoch to Berlin date:', error);
    return "—";
  }
};

/**
 * Convert epoch milliseconds to Berlin time string (HH:MM)
 */
export const epochToBerlinTime = (epochMs: number): string => {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "—";
  }
  
  try {
    const date = new Date(epochMs);
    return date.toLocaleTimeString('en-US', { 
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  } catch (error) {
    console.error('Error converting epoch to Berlin time:', error);
    return "—";
  }
};

/**
 * Convert epoch milliseconds to Berlin time string with seconds (HH:MM:SS)
 */
export const epochToBerlinTimeWithSeconds = (epochMs: number): string => {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "—";
  }
  
  try {
    const date = new Date(epochMs);
    return date.toLocaleTimeString('en-US', { 
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  } catch (error) {
    console.error('Error converting epoch to Berlin time with seconds:', error);
    return "—";
  }
};

/**
 * Convert epoch milliseconds to Berlin datetime string (YYYY-MM-DD HH:MM:SS)
 */
export const epochToBerlinDateTime = (epochMs: number): string => {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "—";
  }
  
  try {
    const date = new Date(epochMs);
    const dateStr = date.toLocaleDateString('en-CA', { timeZone: 'Europe/Berlin' }); // YYYY-MM-DD
    const timeStr = date.toLocaleTimeString('en-US', { 
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    return `${dateStr} ${timeStr}`;
  } catch (error) {
    console.error('Error converting epoch to Berlin datetime:', error);
    return "—";
  }
};

/**
 * Format duration in seconds to HH:MM:SS or MM:SS
 */
export const formatDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "00:00";
  }
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

/**
 * Get today's date in Berlin timezone (YYYY-MM-DD)
 */
export const getTodayBerlinDate = (): string => {
  try {
    const now = new Date();
    return now.toLocaleDateString('en-CA', { 
      timeZone: 'Europe/Berlin' 
    });
  } catch (error) {
    console.error('Error getting today Berlin date:', error);
    return new Date().toISOString().split('T')[0]; // Fallback to UTC
  }
};

/**
 * Convert Berlin date string to epoch milliseconds (start of day in Berlin)
 */
export const berlinDateToEpoch = (dateString: string): number => {
  if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return 0;
  }
  
  try {
    // Create date in Berlin timezone
    const date = new Date(`${dateString}T00:00:00`);
    const berlinOffset = date.getTimezoneOffset() * 60 * 1000; // Convert to ms
    return date.getTime() + berlinOffset;
  } catch (error) {
    console.error('Error converting Berlin date to epoch:', error);
    return 0;
  }
};

/**
 * Validate and convert timestamp to epoch milliseconds
 * Properly handles ISO 8601 format with timezone offset (e.g., "2025-09-27T05:37:30+02:00")
 */
export const validateAndConvertTimestamp = (timestamp: any): number | null => {
  if (!timestamp) return null;
  
  let num: number;
  if (typeof timestamp === 'string') {
    // For ISO 8601 strings with timezone offset, Date.parse() handles them correctly
    // Examples: "2025-09-27T05:37:30+02:00", "2025-09-27T05:37:30.961900+02:00"
    num = Date.parse(timestamp);
    
    // If Date.parse() fails (returns NaN), try with new Date()
    if (isNaN(num)) {
      num = new Date(timestamp).getTime();
    }
  } else if (typeof timestamp === 'number') {
    num = timestamp;
  } else {
    return null;
  }
  
  return Number.isFinite(num) && num > 0 ? num : null;
};

/**
 * Convert epoch milliseconds to Berlin date with day name
 */
export const epochToBerlinDateWithDay = (epochMs: number): string => {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "—";
  }
  
  try {
    const date = new Date(epochMs);
    return date.toLocaleDateString('en-US', { 
      timeZone: 'Europe/Berlin',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch (error) {
    console.error('Error converting epoch to Berlin date with day:', error);
    return "—";
  }
};
