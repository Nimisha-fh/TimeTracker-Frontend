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
 * Convert epoch milliseconds to time string with seconds (HH:MM:SS)
 * Regular activities show correct time, auto-started activities need +2h adjustment
 */
export const epochToBerlinTimeWithSeconds = (epochMs: number): string => {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "—";
  }
  
  try {
    const date = new Date(epochMs);
    
    // Check if this timestamp is from an auto-started activity (2 hours behind current time)
    const currentTime = Date.now();
    const timeDiff = currentTime - epochMs;
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    
    // If timestamp is more than 1 hour behind current time, it's likely an auto-started activity
    // Add 2 hours to correct the timezone offset
    let adjustedMs = epochMs;
    if (hoursDiff > 1 && hoursDiff < 3) {
      adjustedMs = epochMs + (2 * 60 * 60 * 1000);
      console.log('🔍 Auto-started activity timestamp detected, adding 2h:', {
        original: new Date(epochMs).toLocaleString(),
        adjusted: new Date(adjustedMs).toLocaleString(),
        hoursDiff: hoursDiff
      });
    }
    
    const timeString = new Date(adjustedMs).toLocaleTimeString('en-US', { 
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    
    return timeString;
  } catch (error) {
    console.error('Error converting epoch to time with seconds:', error);
    return "—";
  }
};

/**
 * Convert epoch milliseconds to datetime string (YYYY-MM-DD HH:MM:SS)
 * Regular activities show correct time, auto-started activities need +2h adjustment
 */
export const epochToBerlinDateTime = (epochMs: number): string => {
  if (!Number.isFinite(epochMs) || epochMs <= 0) {
    return "—";
  }
  
  try {
    // Check if this timestamp is from an auto-started activity (2 hours behind current time)
    const currentTime = Date.now();
    const timeDiff = currentTime - epochMs;
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    
    // If timestamp is more than 1 hour behind current time, it's likely an auto-started activity
    // Add 2 hours to correct the timezone offset
    let adjustedMs = epochMs;
    if (hoursDiff > 1 && hoursDiff < 3) {
      adjustedMs = epochMs + (2 * 60 * 60 * 1000);
    }
    
    const date = new Date(adjustedMs);
    const dateStr = date.toLocaleDateString('en-CA'); // YYYY-MM-DD
    const timeStr = date.toLocaleTimeString('en-US', { 
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    return `${dateStr} ${timeStr}`;
  } catch (error) {
    console.error('Error converting epoch to datetime:', error);
    return "—";
  }
};

/**
 * Format duration in seconds to HH:MM:SS or MM:SS
 * For durations under 1 minute, show seconds explicitly: "52s" instead of "00:52"
 */
export const formatDuration = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "00:00";
  }
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  // For durations under 1 minute, show seconds explicitly to avoid confusion
  if (hours === 0 && minutes === 0) {
    return `${secs}s`;
  }
  
  // For durations under 1 hour, show MM:SS
  if (hours === 0) {
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  
  // For durations 1 hour or more, show HH:MM:SS
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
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
 * Backend now sends start_ts as epoch milliseconds directly - no conversion needed!
 */
export const validateAndConvertTimestamp = (timestamp: any): number | null => {
  if (!timestamp) return null;
  
  let num: number;
  if (typeof timestamp === 'number') {
    // Backend now sends epoch milliseconds directly
    num = timestamp;
  } else if (typeof timestamp === 'string') {
    // Fallback for any remaining ISO strings (should be rare now)
    num = Date.parse(timestamp);
    
    if (isNaN(num)) {
      num = new Date(timestamp).getTime();
    }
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
