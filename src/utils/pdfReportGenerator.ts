/**
 * PDF Report Generator
 * Generates comprehensive activity analysis reports with charts and statistics
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform, Alert } from 'react-native';
import { DayLogsResponse } from '@/services/ActivityLogs';
import { formatDuration, epochToBerlinTimeWithSeconds, epochToBerlinDate } from './timeUtils';
import { getActiveBackendUrl } from '../../backend-config';
import { secureTokenStorage } from './secureStorage';
import {
  calculateBufferTime,
  calculateEnhancedBufferTime,
  calculateActivityStats,
  getActivityRankings,
  getTopActivities,
  calculateStatisticalAnalysis,
  generateInsights,
  BufferTimeAnalysis,
  ActivityStats,
  StatisticalAnalysis,
  TopActivities,
  EnhancedWorkdaySummary,
} from './analyticsUtils';
// Backend upload disabled - import removed
// import { reportsService, PDFUploadRequest } from '../services/Reports';

interface Media {
  id: string;
  url: string;
  thumbnailUrl?: string;
  mime?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  createdAt?: string;
}

interface Notice {
  id: string;
  text?: string;
  mediaIds?: string[];
  photoUrl?: string; // Legacy support
  attachments?: Media[]; // Backend returns this
  author?: {
    username: string;
    fullName?: string;
  };
  createdAt: string;
  activityId?: string; // Associated activity ID
  activityType?: string; // Associated activity type
  activityName?: string; // Activity display name
}

interface ReduxNotice {
  id?: string;
  type: 'camera' | 'comment';
  clickTime: number;
  activityName: string;
  createdAt?: string;
}

interface PDFReportOptions {
  dayLogs: DayLogsResponse;
  getActivityName: (type: string) => string;
  username?: string;
  customSavePath?: string; // Optional custom path for development/testing
  notices?: Notice[]; // User notices with photos and comments
  reduxNotices?: ReduxNotice[]; // Frontend notice data (activity name + click time)
  pickingAddresses?: number; // Number of picking addresses completed
  articlesPicked?: number; // Number of articles picked
  rfidPercentage?: number; // RFID percentage (0-100)
  isCaptain?: boolean; // Whether the user is a captain
  productivityLevel?: 'high' | 'low'; // Productivity level (for captains)
  meetingsCount?: number; // Number of meetings conducted (for captains)
  captainComments?: string; // Additional comments from captain
  captainPhotoUri?: string; // Photo of picking number (for captains)
  captainLqtPhotoUri?: string; // Photo of LQT (for captains)
  // Backend upload disabled
  // uploadToBackend?: boolean; // Whether to upload PDF to backend
  // userId?: string; // User ID for backend upload
}

// Configuration: Custom PDF save path (for development/testing)
// Set this to a path accessible from your platform
// For Android emulator: Use device path like '/storage/emulated/0/Download/'
// For iOS simulator: Use simulator path
// For web: Use relative path like './pdf/'
const CUSTOM_PDF_PATH = __DEV__ ? undefined : undefined; // Set to your desired path if needed

/**
 * ✅ FIX: Download image and convert to base64 for fast PDF generation
 * This eliminates network calls during PDF rendering
 */
const downloadAndConvertToBase64 = async (imageUrl: string): Promise<string | null> => {
  try {
    console.log('📥 Downloading image for PDF:', imageUrl);
    
    // Get auth token for authenticated requests
    const token = await secureTokenStorage.getAccessToken();
    
    // Create unique temp file name
    const tempFileName = `temp_pdf_image_${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;
    const tempFilePath = FileSystem.cacheDirectory + tempFileName;
    
    // Download the image with timeout
    const downloadResult = await Promise.race([
      FileSystem.downloadAsync(
        imageUrl,
        tempFilePath,
        {
          headers: token ? {
            'Authorization': `Bearer ${token}`
          } : {}
        }
      ),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Download timeout')), 10000) // 10 second timeout
      )
    ]) as FileSystem.FileSystemDownloadResult;
    
    if (downloadResult.status !== 200) {
      console.warn(`❌ Failed to download image (status ${downloadResult.status}):`, imageUrl);
      return null;
    }
    
    // Read as base64
    const base64 = await FileSystem.readAsStringAsync(downloadResult.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    
    // Clean up temp file
    try {
      await FileSystem.deleteAsync(downloadResult.uri, { idempotent: true });
    } catch (cleanupError) {
      console.warn('⚠️ Could not delete temp file:', cleanupError);
    }
    
    console.log(`✅ Image converted to base64 (${base64.length} chars)`);
    return `data:image/jpeg;base64,${base64}`;
  } catch (error: any) {
    console.warn(`⚠️ Could not convert image to base64 (will use URL instead):`, error.message);
    return null; // Return null, will fall back to URL
  }
};

/**
 * ✅ FIX: Pre-download and convert all photos to base64
 * Parallel download for maximum speed!
 * Handles both notice photos and activity photos
 */
const preprocessAllPhotos = async (
  notices: Notice[], 
  activities: any[]
): Promise<Map<string, string>> => {
  const photoMap = new Map<string, string>();
  
  // Collect all unique photo URLs from notices
  const noticePhotoUrls = notices
    .map(notice => notice.photoUrl || (notice.attachments && notice.attachments.length > 0 ? notice.attachments[0].url : null))
    .filter(url => url !== null) as string[];
  
  // Collect all unique photo URLs from activities
  const activityPhotoUrls = activities
    .flatMap(activity => activity.photos || [])
    .filter(url => url !== null && url !== undefined) as string[];
  
  // Combine and deduplicate
  const allPhotoUrls = [...noticePhotoUrls, ...activityPhotoUrls];
  const uniqueUrls = [...new Set(allPhotoUrls)];
  
  if (uniqueUrls.length === 0) {
    console.log('📷 No photos to download for PDF');
    return photoMap;
  }
  
  console.log(`📷 Downloading ${uniqueUrls.length} unique photos for PDF (parallel)...`);
  const startTime = Date.now();
  
  // Download all photos in parallel for maximum speed!
  // Use Promise.allSettled to continue even if some downloads fail
  const downloadPromises = uniqueUrls.map(async (url) => {
    try {
      const base64 = await downloadAndConvertToBase64(url);
      if (base64) {
        photoMap.set(url, base64);
        return { success: true, url };
      }
      return { success: false, url, reason: 'Conversion returned null' };
    } catch (error: any) {
      console.warn(`⚠️ Failed to process image ${url}:`, error.message);
      return { success: false, url, reason: error.message };
    }
  });
  
  const results = await Promise.allSettled(downloadPromises);
  
  const duration = Date.now() - startTime;
  const successCount = photoMap.size;
  const failCount = uniqueUrls.length - successCount;
  
  console.log(`📷 Photo conversion complete in ${duration}ms:`);
  console.log(`  ✅ Converted to base64: ${successCount}/${uniqueUrls.length}`);
  if (failCount > 0) {
    console.log(`  ⚠️ Using URLs (fallback): ${failCount}/${uniqueUrls.length}`);
  }
  
  return photoMap;
};

/**
 * Generate SVG Pie Chart with enhanced styling
 */
const generatePieChart = (stats: ActivityStats[], size: number): string => {
  const total = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
  if (total === 0) return '<p>No data available</p>';
  
  // SEMANTIC COLORS: Sort activities by time spent and assign colors from green (most) to red (least)
  const sortedStats = [...stats].sort((a, b) => b.totalSeconds - a.totalSeconds);
  
  // Generate color gradient: Green → Yellow → Orange → Red
  const getSemanticColor = (index: number, totalCount: number): string => {
    if (totalCount === 1) return '#4CAF50'; // Single activity = green (good performance)
    
    const ratio = index / (totalCount - 1); // 0 = first (best), 1 = last (worst)
    
    if (ratio < 0.33) {
      // Top 33%: Green shades
      const greenIntensity = 1 - (ratio / 0.33) * 0.3;
      return `rgb(${Math.floor(76 * greenIntensity)}, ${Math.floor(175 * (0.7 + greenIntensity * 0.3))}, ${Math.floor(80 * greenIntensity)})`;
    } else if (ratio < 0.66) {
      // Middle 33%: Yellow/Orange shades
      const yellowRatio = (ratio - 0.33) / 0.33;
      return `rgb(${Math.floor(255)}, ${Math.floor(193 - yellowRatio * 86)}, ${Math.floor(7 + yellowRatio * 40)})`;
    } else {
      // Bottom 33%: Orange/Red shades
      const redRatio = (ratio - 0.66) / 0.34;
      return `rgb(${Math.floor(255)}, ${Math.floor(107 - redRatio * 40)}, ${Math.floor(53 - redRatio * 53)})`;
    }
  };
  
  // Create a color map based on sorted order
  const colorMap = new Map<string, string>();
  sortedStats.forEach((stat, idx) => {
    colorMap.set(stat.name, getSemanticColor(idx, sortedStats.length));
  });
  
  let currentAngle = 0;
  const center = size / 2;
  const radius = size / 2 - 30;
  
  const segments = stats.map((stat, idx) => {
    const percentage = (stat.totalSeconds / total) * 100;
    const angle = (stat.totalSeconds / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    
    // ✅ FIX: Handle 100% case (full circle) - SVG arc can't draw 360° properly
    let path;
    if (percentage >= 99.9) {
      // Draw a full circle instead of an arc for 100% case
      path = `M ${center} ${center} m -${radius}, 0 a ${radius},${radius} 0 1,0 ${radius * 2},0 a ${radius},${radius} 0 1,0 -${radius * 2},0`;
    } else {
      // Normal arc path for partial segments
      const startX = center + radius * Math.cos((startAngle - 90) * Math.PI / 180);
      const startY = center + radius * Math.sin((startAngle - 90) * Math.PI / 180);
      const endX = center + radius * Math.cos((endAngle - 90) * Math.PI / 180);
      const endY = center + radius * Math.sin((endAngle - 90) * Math.PI / 180);
      const largeArc = angle > 180 ? 1 : 0;
      
      path = `M ${center} ${center} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
    }
    
    currentAngle += angle;
    
    return {
      path,
      color: colorMap.get(stat.name) || '#4CAF50', // Use semantic color
      name: stat.name,
      percentage: percentage.toFixed(1),
      totalSeconds: stat.totalSeconds,
      rank: sortedStats.findIndex(s => s.name === stat.name) + 1, // Add rank for legend
      isFull: percentage >= 99.9, // Flag for styling
    };
  });
  
  // Generate enhanced legend with more details and ranking
  const legendItems = segments
    .sort((a, b) => b.totalSeconds - a.totalSeconds) // Sort by time (most to least)
    .map((seg, idx) => `
    <div style="display: inline-block; margin: 8px 20px; vertical-align: top; background: #f8f9fa; padding: 8px; border-radius: 5px; border-left: 4px solid ${seg.color};">
      <div style="display: flex; align-items: center; margin-bottom: 4px;">
        <div style="width: 24px; height: 24px; background: ${seg.color}; border-radius: 50%; margin-right: 8px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 10pt;">
          ${idx + 1}
        </div>
        <span style="font-size: 11pt; font-weight: bold;">${seg.name}</span>
      </div>
      <div style="font-size: 9pt; color: #666;">
        ${seg.percentage}% • ${formatDuration(seg.totalSeconds)}
      </div>
      <div style="font-size: 8pt; color: #999; margin-top: 2px;">
        ${idx === 0 ? '🏆 Most time spent' : idx === segments.length - 1 ? '⏱️ Least time spent' : `Rank #${idx + 1}`}
      </div>
    </div>
  `).join('');
  
  return `
    <div style="text-align: center;">
      <svg width="${size}" height="${size}" style="max-width: 100%;">
        ${segments.map(seg => `
          <path d="${seg.path}" fill="${seg.color}" stroke="#fff" stroke-width="3"/>
        `).join('')}
        <!-- Center text (outside map for single display) -->
        ${segments.length === 1 ? `
          <text x="${center}" y="${center - 5}" text-anchor="middle" font-size="14pt" font-weight="bold" fill="#fff">
            ${segments[0].name}
          </text>
          <text x="${center}" y="${center + 15}" text-anchor="middle" font-size="12pt" font-weight="bold" fill="#fff">
            ${segments[0].percentage}%
          </text>
        ` : ''}
      </svg>
      <div style="margin-top: 20px; text-align: left; display: inline-block;">
        ${legendItems}
      </div>
    </div>
  `;
};

/**
 * Generate enhanced SVG Bar Chart with better styling
 */
const generateBarChart = (stats: ActivityStats[], type: 'frequency' | 'duration', width: number, height: number): string => {
  const topStats = stats.slice(0, 8).sort((a, b) => 
    type === 'frequency' ? b.count - a.count : b.totalSeconds - a.totalSeconds
  );
  
  if (topStats.length === 0) return '<p>No data available</p>';
  
  const maxValue = type === 'frequency' 
    ? Math.max(...topStats.map(s => s.count))
    : Math.max(...topStats.map(s => s.totalSeconds));
  
  const barWidth = width / (topStats.length + 1);
  const chartHeight = height - 80;
  const colors = ['#FF6B35', '#FFA500', '#FFD700', '#4CAF50', '#2196F3', '#9C27B0', '#E91E63', '#00BCD4'];
  
  const bars = topStats.map((stat, idx) => {
    const value = type === 'frequency' ? stat.count : stat.totalSeconds;
    const barHeight = (value / maxValue) * chartHeight;
    const x = idx * barWidth + barWidth / 2;
    const y = height - 60 - barHeight;
    const displayValue = type === 'frequency' ? value : formatDuration(value);
    
    return {
      x,
      y,
      width: barWidth * 0.7,
      height: barHeight,
      color: colors[idx % colors.length],
      name: stat.name.length > 15 ? stat.name.substring(0, 12) + '...' : stat.name,
      value: displayValue,
      labelY: y - 8,
      percentage: type === 'frequency' ? ((value / maxValue) * 100).toFixed(1) : ((stat.totalSeconds / stats.reduce((sum, s) => sum + s.totalSeconds, 0)) * 100).toFixed(1),
    };
  });
  
  return `
    <svg width="${width}" height="${height}" style="max-width: 100%;">
      <!-- Grid lines -->
      ${Array.from({length: 5}, (_, i) => {
        const y = 20 + (i * chartHeight / 4);
        return `<line x1="40" y1="${y}" x2="${width - 20}" y2="${y}" stroke="#e0e0e0" stroke-width="1" stroke-dasharray="2,2"/>`;
      }).join('')}
      
      <!-- Bars with gradients -->
      ${bars.map(bar => `
        <defs>
          <linearGradient id="grad${type}${bars.indexOf(bar)}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style="stop-color:${bar.color};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${bar.color};stop-opacity:0.7" />
          </linearGradient>
        </defs>
        <rect x="${bar.x - bar.width / 2}" y="${bar.y}" width="${bar.width}" height="${bar.height}" fill="url(#grad${type}${bars.indexOf(bar)})" rx="4" stroke="#fff" stroke-width="1"/>
        <text x="${bar.x}" y="${bar.labelY}" text-anchor="middle" font-size="9pt" font-weight="bold" fill="#333">${bar.value}</text>
        <text x="${bar.x}" y="${bar.labelY - 15}" text-anchor="middle" font-size="8pt" fill="#666">${bar.percentage}%</text>
        <text x="${bar.x}" y="${height - 20}" text-anchor="middle" font-size="8pt" fill="#666">${bar.name}</text>
      `).join('')}
      
      <!-- Y-axis label -->
      <text x="15" y="${height / 2}" text-anchor="middle" font-size="10pt" fill="#666" transform="rotate(-90 15 ${height / 2})">
        ${type === 'frequency' ? 'Frequency' : 'Duration (Hours)'}
      </text>
      
      <!-- X-axis label -->
      <text x="${width / 2}" y="${height - 5}" text-anchor="middle" font-size="10pt" fill="#666">
        Activities
      </text>
    </svg>
  `;
};

/**
 * Generate Timeline with Table + Visual Bars (Option 4)
 */
const generateTimelineChart = (activities: any[], width: number): string => {
  if (!activities || activities.length === 0) return '<p>No activity data available</p>';
  
  const sortedActivities = [...activities]
    .filter(a => a.start_ts && a.end_ts)
    .sort((a, b) => a.start_ts - b.start_ts);
  
  if (sortedActivities.length === 0) return '<p>No complete activities available</p>';
  
  const colors = ['#FF6B35', '#FFA500', '#FFD700', '#4CAF50', '#2196F3', '#9C27B0', '#E91E63', '#00BCD4'];
  const maxDuration = Math.max(...sortedActivities.map(a => (a.end_ts - a.start_ts) / 1000));
  
  return `
    <div style="font-family: Arial, sans-serif;">
      <h4 style="margin: 0 0 15px 0; color: #333; font-size: 11pt;">Activity Timeline - ${sortedActivities.length} activities</h4>
      ${sortedActivities.map((activity, idx) => {
        const duration = Math.floor((activity.end_ts - activity.start_ts) / 1000);
        const percentage = (duration / maxDuration) * 100;
        const color = colors[idx % colors.length];
        
        return `
          <div style="margin-bottom: 15px; padding: 12px; background: #f8f9fa; border-radius: 8px; border-left: 4px solid ${color};">
            <div style="display: flex; align-items: center; margin-bottom: 8px;">
              <div style="width: 28px; height: 28px; background: #333; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 10pt; margin-right: 10px;">
                ${idx + 1}
              </div>
              <div style="font-weight: bold; font-size: 11pt; color: #333; flex: 1;">
                ${activity.name || activity.type}
              </div>
            </div>
            <div style="display: grid; grid-template-columns: auto auto auto; gap: 10px; margin-bottom: 8px; font-size: 9pt; color: #666;">
              <div><strong>Start:</strong> ${epochToBerlinTimeWithSeconds(activity.start_ts)}</div>
              <div><strong>End:</strong> ${epochToBerlinTimeWithSeconds(activity.end_ts)}</div>
              <div><strong>Duration:</strong> ${formatDuration(duration)}</div>
            </div>
            <div style="background: #e0e0e0; height: 24px; border-radius: 12px; overflow: hidden; position: relative;">
              <div style="background: ${color}; height: 100%; width: ${percentage}%; border-radius: 12px; transition: width 0.3s;"></div>
              <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; color: ${percentage > 50 ? 'white' : '#333'}; font-weight: bold; font-size: 8pt;">
                ${percentage.toFixed(0)}% of longest activity
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
};

/**
 * Generate Efficiency Heatmap
 */
const generateEfficiencyHeatmap = (stats: ActivityStats[], width: number, height: number): string => {
  if (stats.length === 0) return '<p>No data available</p>';
  
  const maxEfficiency = Math.max(...stats.map(s => s.consistency));
  const minEfficiency = Math.min(...stats.map(s => s.consistency));
  const efficiencyRange = maxEfficiency - minEfficiency;
  
  const cellSize = Math.min(60, (width - 100) / stats.length);
  const rows = Math.ceil(stats.length / Math.floor((width - 100) / cellSize));
  
  const cells = stats.map((stat, idx) => {
    const row = Math.floor(idx / Math.floor((width - 100) / cellSize));
    const col = idx % Math.floor((width - 100) / cellSize);
    const x = 50 + col * cellSize;
    const y = 30 + row * cellSize;
    
    // Color based on consistency (lower consistency = higher efficiency = GREEN)
    const normalizedEfficiency = efficiencyRange > 0 ? (stat.consistency - minEfficiency) / efficiencyRange : 0;
    // Fixed: Lower consistency should be GREEN (high efficiency), higher consistency should be RED (low efficiency)
    const green = Math.floor(255 * (1 - normalizedEfficiency)); // GREEN increases as consistency decreases
    const red = Math.floor(255 * normalizedEfficiency); // RED increases as consistency increases
    const blue = 0;
    
    return {
      x,
      y,
      size: cellSize - 2,
      color: `rgb(${red}, ${green}, ${blue})`,
      name: stat.name,
      efficiency: ((1 - stat.consistency) * 100).toFixed(1),
      consistency: stat.consistency.toFixed(2),
    };
  });
  
  return `
    <svg width="${width}" height="${height}" style="max-width: 100%;">
      <!-- Title -->
      <text x="${width/2}" y="20" text-anchor="middle" font-size="12pt" font-weight="bold" fill="#333">
        Activity Efficiency Heatmap
      </text>
      
      <!-- Heatmap cells -->
      ${cells.map(cell => `
        <rect x="${cell.x}" y="${cell.y}" width="${cell.size}" height="${cell.size}" 
              fill="${cell.color}" stroke="#fff" stroke-width="1" rx="2"/>
        <text x="${cell.x + cell.size/2}" y="${cell.y + cell.size/2 - 5}" 
              text-anchor="middle" font-size="6pt" fill="#fff" font-weight="bold">
          ${cell.efficiency}%
        </text>
        <text x="${cell.x + cell.size/2}" y="${cell.y + cell.size/2 + 8}" 
              text-anchor="middle" font-size="5pt" fill="#fff">
          ${cell.name.length > 8 ? cell.name.substring(0, 6) + '...' : cell.name}
        </text>
      `).join('')}
      
      <!-- Color scale -->
      <text x="50" y="${height - 40}" font-size="9pt" fill="#666">Efficiency Scale:</text>
      <rect x="50" y="${height - 35}" width="20" height="15" fill="rgb(0, 255, 0)"/>
      <text x="75" y="${height - 25}" font-size="8pt" fill="#666">High (100%)</text>
      <rect x="150" y="${height - 35}" width="20" height="15" fill="rgb(255, 255, 0)"/>
      <text x="175" y="${height - 25}" font-size="8pt" fill="#666">Medium (50%)</text>
      <rect x="250" y="${height - 35}" width="20" height="15" fill="rgb(255, 0, 0)"/>
      <text x="275" y="${height - 25}" font-size="8pt" fill="#666">Low (0%)</text>
    </svg>
  `;
};

/**
 * Generate Gantt Chart for Activities
 */
const generateGanttChart = (activities: any[], width: number): string => {
  if (!activities || activities.length === 0) return '<p>No activity data available</p>';
  
  const sortedActivities = [...activities]
    .filter(a => a.start_ts && a.end_ts)
    .sort((a, b) => a.start_ts - b.start_ts);
  
  if (sortedActivities.length === 0) return '<p>No complete activities available</p>';
  
  // Calculate time range
  const minTime = sortedActivities[0].start_ts;
  const maxTime = sortedActivities[sortedActivities.length - 1].end_ts;
  const timeRange = maxTime - minTime;
  
  const colors = ['#FF6B35', '#FFA500', '#FFD700', '#4CAF50', '#2196F3', '#9C27B0', '#E91E63', '#00BCD4'];
  const rowHeight = 50;
  const chartHeight = sortedActivities.length * rowHeight + 80;
  const leftMargin = 120;
  const chartWidth = width - leftMargin - 40;
  
  // Generate time axis labels (every 15 minutes or appropriate interval)
  const intervalMs = Math.ceil(timeRange / 8); // ~8 labels
  const timeLabels = [];
  for (let i = 0; i <= 8; i++) {
    const timestamp = minTime + (i * intervalMs);
    const x = leftMargin + (i * chartWidth / 8);
    timeLabels.push({ x, label: epochToBerlinTimeWithSeconds(timestamp) });
  }
  
  return `
    <div style="font-family: Arial, sans-serif;">
      <svg width="${width}" height="${chartHeight}" style="max-width: 100%;">
        <!-- Title -->
        <text x="${width/2}" y="25" text-anchor="middle" font-size="13pt" font-weight="bold" fill="#333">
          Activity Gantt Chart
        </text>
        
        <!-- Time axis labels -->
        ${timeLabels.map(label => `
          <text x="${label.x}" y="50" text-anchor="middle" font-size="8pt" fill="#666">
            ${label.label}
          </text>
          <line x1="${label.x}" y1="55" x2="${label.x}" y2="${chartHeight - 20}" 
                stroke="#e0e0e0" stroke-width="1" stroke-dasharray="2,2"/>
        `).join('')}
        
        <!-- Activity bars -->
        ${sortedActivities.map((activity, idx) => {
          const startX = leftMargin + ((activity.start_ts - minTime) / timeRange) * chartWidth;
          const duration = activity.end_ts - activity.start_ts;
          const barWidth = (duration / timeRange) * chartWidth;
          const y = 65 + (idx * rowHeight);
          const color = colors[idx % colors.length];
          const durationSeconds = Math.floor(duration / 1000);
          
          return `
            <!-- Activity label -->
            <text x="10" y="${y + 25}" font-size="9pt" fill="#333" font-weight="600">
              ${(activity.name || activity.type).length > 12 ? (activity.name || activity.type).substring(0, 10) + '...' : (activity.name || activity.type)}
            </text>
            
            <!-- Activity bar -->
            <rect x="${startX}" y="${y}" width="${barWidth}" height="40" 
                  fill="${color}" stroke="#fff" stroke-width="2" rx="4"
                  opacity="0.9"/>
            
            <!-- Duration label on bar -->
            <text x="${startX + barWidth / 2}" y="${y + 23}" 
                  text-anchor="middle" font-size="8pt" fill="#fff" font-weight="bold">
              ${formatDuration(durationSeconds)}
            </text>
            
            <!-- Start time marker -->
            <circle cx="${startX}" cy="${y + 20}" r="4" fill="#2E7D32"/>
            
            <!-- End time marker -->
            <circle cx="${startX + barWidth}" cy="${y + 20}" r="4" fill="#C62828"/>
          `;
        }).join('')}
        
        <!-- Legend -->
        <g transform="translate(${leftMargin}, ${chartHeight - 15})">
          <circle cx="0" cy="0" r="4" fill="#2E7D32"/>
          <text x="8" y="4" font-size="8pt" fill="#666">Start</text>
          
          <circle cx="70" cy="0" r="4" fill="#C62828"/>
          <text x="78" y="4" font-size="8pt" fill="#666">End</text>
        </g>
      </svg>
    </div>
  `;
};

/**
 * Generate Productivity Trend Chart
 */
const generateProductivityTrendChart = (activities: any[], width: number, height: number): string => {
  if (!activities || activities.length === 0) return '<p>No activity data available</p>';
  
  const sortedActivities = [...activities]
    .filter(a => a.start_ts && a.end_ts)
    .sort((a, b) => a.start_ts - b.start_ts);
  
  if (sortedActivities.length < 2) return '<p>Insufficient data for trend analysis</p>';
  
  // Calculate productivity score for each hour
  const startTime = sortedActivities[0].start_ts;
  const endTime = sortedActivities[sortedActivities.length - 1].end_ts;
  const totalDuration = endTime - startTime;
  const hours = Math.ceil(totalDuration / (1000 * 60 * 60));
  
  const hourlyData = Array.from({length: hours}, (_, i) => {
    const hourStart = startTime + (i * 60 * 60 * 1000);
    const hourEnd = hourStart + (60 * 60 * 1000);
    
    const activitiesInHour = sortedActivities.filter(a => 
      a.start_ts < hourEnd && a.end_ts > hourStart
    );
    
    const totalActivityTime = activitiesInHour.reduce((sum, a) => {
      const activityStart = Math.max(a.start_ts, hourStart);
      const activityEnd = Math.min(a.end_ts, hourEnd);
      return sum + (activityEnd - activityStart);
    }, 0);
    
    const productivityScore = (totalActivityTime / (60 * 60 * 1000)) * 100;
    
    return {
      hour: i,
      score: Math.min(100, productivityScore),
      x: 50 + (i * (width - 100) / hours),
    };
  });
  
  const maxScore = Math.max(...hourlyData.map(d => d.score));
  const minScore = Math.min(...hourlyData.map(d => d.score));
  
  return `
    <svg width="${width}" height="${height}" style="max-width: 100%;">
      <!-- Title -->
      <text x="${width/2}" y="20" text-anchor="middle" font-size="12pt" font-weight="bold" fill="#333">
        Hourly Productivity Trend
      </text>
      
      <!-- Grid lines -->
      ${Array.from({length: 6}, (_, i) => {
        const y = 40 + (i * (height - 80) / 5);
        const value = maxScore - (i * (maxScore - minScore) / 5);
        return `
          <line x1="50" y1="${y}" x2="${width - 50}" y2="${y}" stroke="#e0e0e0" stroke-width="1" stroke-dasharray="2,2"/>
          <text x="45" y="${y + 4}" text-anchor="end" font-size="8pt" fill="#666">${value.toFixed(0)}%</text>
        `;
      }).join('')}
      
      <!-- Trend line -->
      <polyline points="${hourlyData.map(d => `${d.x},${40 + ((maxScore - d.score) / (maxScore - minScore)) * (height - 80)}`).join(' ')}" 
                fill="none" stroke="#FF6B35" stroke-width="3"/>
      
      <!-- Data points -->
      ${hourlyData.map(d => {
        const y = 40 + ((maxScore - d.score) / (maxScore - minScore)) * (height - 80);
        return `
          <circle cx="${d.x}" cy="${y}" r="4" fill="#FF6B35" stroke="#fff" stroke-width="2"/>
          <text x="${d.x}" y="${y - 8}" text-anchor="middle" font-size="7pt" fill="#333" font-weight="bold">
            ${d.score.toFixed(0)}%
          </text>
        `;
      }).join('')}
      
      <!-- X-axis labels -->
      ${hourlyData.map((d, i) => {
        const hour = new Date(startTime + (i * 60 * 60 * 1000));
        return `
          <text x="${d.x}" y="${height - 20}" text-anchor="middle" font-size="8pt" fill="#666">
            ${hour.toLocaleTimeString([], {hour: '2-digit'})}
          </text>
        `;
      }).join('')}
      
      <!-- Y-axis label -->
      <text x="15" y="${height / 2}" text-anchor="middle" font-size="10pt" fill="#666" transform="rotate(-90 15 ${height / 2})">
        Productivity %
      </text>
    </svg>
  `;
};

/**
 * Generate detailed work/idle timeline - Table + Vertical Format (Options 1 & 2)
 */
const generateDetailedTimeline = (
  dayLogs: DayLogsResponse,
  bufferAnalysis: BufferTimeAnalysis | null,
  getActivityName: (type: string) => string
): string => {
  if (!dayLogs.workday || !dayLogs.activities || dayLogs.activities.length === 0) {
    return '<p>No timeline data available</p>';
  }

  const workdayStart = dayLogs.workday.start_ts;
  const workdayEnd = dayLogs.workday.end_ts || Date.now();
  const totalDuration = workdayEnd - workdayStart;

  // Sort activities by start time
  const sortedActivities = [...dayLogs.activities]
    .filter(a => a.start_ts && a.end_ts)
    .sort((a, b) => a.start_ts - b.start_ts);

  if (sortedActivities.length === 0) {
    return '<p>No complete activities available</p>';
  }

  // Build timeline segments
  const segments: Array<{
    type: 'work' | 'idle';
    start: number;
    end: number;
    duration: number;
    label: string;
    activity?: any;
  }> = [];

  // Pre-activity idle (before first activity starts)
  const firstActivity = sortedActivities[0];
  if (firstActivity.start_ts > workdayStart) {
    const preIdle = Math.floor((firstActivity.start_ts - workdayStart) / 1000);
    if (preIdle > 0) {
      segments.push({
        type: 'idle',
        start: workdayStart,
        end: firstActivity.start_ts,
        duration: preIdle,
        label: '⏸️ Pre-Activity Buffer (Before Work Started)',
      });
    }
  }

  // Activities and gaps between them
  sortedActivities.forEach((activity, idx) => {
    // Add activity segment (WORK time)
    const activityDuration = activity.duration_seconds || Math.floor((activity.end_ts - activity.start_ts) / 1000);
    segments.push({
      type: 'work',
      start: activity.start_ts,
      end: activity.end_ts,
      duration: activityDuration,
      label: `✅ ${activity.name || getActivityName(activity.type)}`,
      activity,
    });

    // Add gap/buffer between this activity and the next one
    if (idx < sortedActivities.length - 1) {
      const nextActivity = sortedActivities[idx + 1];
      if (nextActivity.start_ts > activity.end_ts) {
        const gapDuration = Math.floor((nextActivity.start_ts - activity.end_ts) / 1000);
        if (gapDuration > 0) {
          const currentActivityName = activity.name || getActivityName(activity.type);
          const nextActivityName = nextActivity.name || getActivityName(nextActivity.type);
          segments.push({
            type: 'idle',
            start: activity.end_ts,
            end: nextActivity.start_ts,
            duration: gapDuration,
            label: `⏸️ Between Activities Buffer (${currentActivityName} → ${nextActivityName})`,
          });
        }
      }
    }
  });

  // Post-activity idle (after last activity ends)
  const lastActivity = sortedActivities[sortedActivities.length - 1];
  if (lastActivity.end_ts && workdayEnd > lastActivity.end_ts) {
    const postIdle = Math.floor((workdayEnd - lastActivity.end_ts) / 1000);
    if (postIdle > 0) {
      const lastActivityName = lastActivity.name || getActivityName(lastActivity.type);
      segments.push({
        type: 'idle',
        start: lastActivity.end_ts,
        end: workdayEnd,
        duration: postIdle,
        label: `⏸️ Post-Activity Buffer (After ${lastActivityName})`,
      });
    }
  }

  // Vertical Timeline Format + Table
  return `
    <div style="font-family: Arial, sans-serif;">
      <h4 style="margin: 0 0 15px 0; color: #333; font-size: 11pt;">Work/Idle Timeline - ${segments.length} segments</h4>
      
      <!-- Table Format -->
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 9pt;">
        <thead>
          <tr style="background: #FF6B35; color: white;">
            <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">Type</th>
            <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">Activity/Buffer</th>
            <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">Start Time</th>
            <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">End Time</th>
            <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">Duration</th>
            <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">Visual</th>
          </tr>
        </thead>
        <tbody>
          ${segments.map((segment, idx) => {
            const isWork = segment.type === 'work';
            const bgColor = idx % 2 === 0 ? '#f8f9fa' : '#ffffff';
            const typeColor = isWork ? '#4CAF50' : '#F44336';
            const typeLabel = isWork ? '✅ Work' : '⏸️ Buffer';
            const startStr = epochToBerlinTimeWithSeconds(segment.start);
            const endStr = epochToBerlinTimeWithSeconds(segment.end);
            const maxSegmentDuration = Math.max(...segments.map(s => s.duration));
            const barWidth = (segment.duration / maxSegmentDuration) * 100;
            
            return `
              <tr style="background: ${bgColor};">
                <td style="padding: 8px; border: 1px solid #ddd;">
                  <span style="display: inline-block; padding: 3px 8px; background: ${typeColor}; color: white; border-radius: 4px; font-size: 8pt; font-weight: bold;">
                    ${typeLabel}
                  </span>
                </td>
                <td style="padding: 8px; border: 1px solid #ddd; font-weight: 600;">
                  ${segment.label.replace(/⏸️|✅/g, '').trim()}
                </td>
                <td style="padding: 8px; border: 1px solid #ddd; text-align: center; font-family: monospace;">
                  ${startStr}
                </td>
                <td style="padding: 8px; border: 1px solid #ddd; text-align: center; font-family: monospace;">
                  ${endStr}
                </td>
                <td style="padding: 8px; border: 1px solid #ddd; text-align: center; font-weight: bold;">
                  ${formatDuration(segment.duration)}
                </td>
                <td style="padding: 8px; border: 1px solid #ddd;">
                  <div style="background: #e0e0e0; height: 18px; border-radius: 4px; overflow: hidden;">
                    <div style="background: ${typeColor}; height: 100%; width: ${barWidth}%; border-radius: 4px;"></div>
                  </div>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      
      <!-- Summary -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 15px;">
        <div style="padding: 10px; background: #E8F5E9; border-left: 4px solid #4CAF50; border-radius: 4px;">
          <div style="font-size: 8pt; color: #666; margin-bottom: 3px;">Total Work Time</div>
          <div style="font-size: 12pt; font-weight: bold; color: #2E7D32;">
            ${formatDuration(segments.filter(s => s.type === 'work').reduce((sum, s) => sum + s.duration, 0))}
          </div>
        </div>
        <div style="padding: 10px; background: #FFEBEE; border-left: 4px solid #F44336; border-radius: 4px;">
          <div style="font-size: 8pt; color: #666; margin-bottom: 3px;">Total Buffer Time</div>
          <div style="font-size: 12pt; font-weight: bold; color: #C62828;">
            ${formatDuration(segments.filter(s => s.type === 'idle').reduce((sum, s) => sum + s.duration, 0))}
          </div>
        </div>
      </div>
    </div>
  `;
};

/**
 * Generate work/idle percentage pie chart
 */
const generateWorkIdlePieChart = (
  totalWorkSeconds: number,
  totalIdleSeconds: number,
  size: number
): string => {
  const total = totalWorkSeconds + totalIdleSeconds;
  if (total === 0) return '<p>No data available</p>';

  const workPercentage = (totalWorkSeconds / total) * 100;
  const idlePercentage = (totalIdleSeconds / total) * 100;

  const workAngle = (totalWorkSeconds / total) * 360;
  const idleAngle = (totalIdleSeconds / total) * 360;

  const center = size / 2;
  const radius = size / 2 - 30;

  // Calculate work segment
  const workStartX = center + radius * Math.cos((-90) * Math.PI / 180);
  const workStartY = center + radius * Math.sin((-90) * Math.PI / 180);
  const workEndX = center + radius * Math.cos((-90 + workAngle) * Math.PI / 180);
  const workEndY = center + radius * Math.sin((-90 + workAngle) * Math.PI / 180);
  const workLargeArc = workAngle > 180 ? 1 : 0;
  const workPath = `M ${center} ${center} L ${workStartX} ${workStartY} A ${radius} ${radius} 0 ${workLargeArc} 1 ${workEndX} ${workEndY} Z`;

  // Calculate idle segment
  const idleStartX = workEndX;
  const idleStartY = workEndY;
  const idleEndX = center + radius * Math.cos((-90 + workAngle + idleAngle) * Math.PI / 180);
  const idleEndY = center + radius * Math.sin((-90 + workAngle + idleAngle) * Math.PI / 180);
  const idleLargeArc = idleAngle > 180 ? 1 : 0;
  const idlePath = `M ${center} ${center} L ${idleStartX} ${idleStartY} A ${radius} ${radius} 0 ${idleLargeArc} 1 ${idleEndX} ${idleEndY} Z`;

  return `
    <div style="text-align: center;">
      <svg width="${size}" height="${size}" style="max-width: 100%;">
        <path d="${workPath}" fill="#4CAF50" stroke="#fff" stroke-width="3"/>
        <path d="${idlePath}" fill="#F44336" stroke="#fff" stroke-width="3"/>
        <text x="${center}" y="${center - 10}" text-anchor="middle" font-size="16pt" font-weight="bold" fill="#333">
          ${workPercentage.toFixed(1)}%
        </text>
        <text x="${center}" y="${center + 10}" text-anchor="middle" font-size="12pt" fill="#666">
          Working
        </text>
      </svg>
      <div style="margin-top: 20px; text-align: center;">
        <div style="display: inline-block; margin: 10px 30px; background: #f8f9fa; padding: 15px; border-radius: 8px; border-left: 4px solid #4CAF50;">
          <div style="font-size: 11pt; font-weight: bold; color: #2E7D32; margin-bottom: 5px;">
            🟢 Work Time (Counted)
          </div>
          <div style="font-size: 14pt; font-weight: bold; color: #333;">
            ${formatDuration(totalWorkSeconds)}
          </div>
          <div style="font-size: 10pt; color: #666; margin-top: 5px;">
            ${workPercentage.toFixed(2)}% of total time
          </div>
        </div>
        <div style="display: inline-block; margin: 10px 30px; background: #f8f9fa; padding: 15px; border-radius: 8px; border-left: 4px solid #F44336;">
          <div style="font-size: 11pt; font-weight: bold; color: #C62828; margin-bottom: 5px;">
            🔴 Idle Time (Not Counted)
          </div>
          <div style="font-size: 14pt; font-weight: bold; color: #333;">
            ${formatDuration(totalIdleSeconds)}
          </div>
          <div style="font-size: 10pt; color: #666; margin-top: 5px;">
            ${idlePercentage.toFixed(2)}% of total time
          </div>
        </div>
      </div>
    </div>
  `;
};

/**
 * Generate detailed buffer breakdown pie chart
 */
const generateBufferBreakdownPieChart = (
  bufferAnalysis: BufferTimeAnalysis,
  size: number
): string => {
  const totalBuffer = bufferAnalysis.totalBufferSeconds;
  if (totalBuffer === 0) return '<p>No buffer time available</p>';

  const preWorkPercent = (bufferAnalysis.preWorkIdleSeconds / totalBuffer) * 100;
  const interPercent = (bufferAnalysis.interActivityIdleSeconds / totalBuffer) * 100;
  const postWorkPercent = (bufferAnalysis.postWorkIdleSeconds / totalBuffer) * 100;

  const colors = ['#FF9800', '#FF5722', '#F44336'];
  
  let currentAngle = -90;
  const center = size / 2;
  const radius = size / 2 - 30;

  const segments = [
    {
      label: 'Pre-work Idle',
      seconds: bufferAnalysis.preWorkIdleSeconds,
      percent: preWorkPercent,
      angle: (bufferAnalysis.preWorkIdleSeconds / totalBuffer) * 360,
      color: '#FF9800'
    },
    {
      label: 'Between Activities',
      seconds: bufferAnalysis.interActivityIdleSeconds,
      percent: interPercent,
      angle: (bufferAnalysis.interActivityIdleSeconds / totalBuffer) * 360,
      color: '#FF5722'
    },
    {
      label: 'Post-work Idle',
      seconds: bufferAnalysis.postWorkIdleSeconds,
      percent: postWorkPercent,
      angle: (bufferAnalysis.postWorkIdleSeconds / totalBuffer) * 360,
      color: '#F44336'
    }
  ].filter(s => s.seconds > 0);

  const paths = segments.map((seg, idx) => {
    const startAngle = currentAngle;
    const endAngle = currentAngle + seg.angle;
    
    const startX = center + radius * Math.cos(startAngle * Math.PI / 180);
    const startY = center + radius * Math.sin(startAngle * Math.PI / 180);
    const endX = center + radius * Math.cos(endAngle * Math.PI / 180);
    const endY = center + radius * Math.sin(endAngle * Math.PI / 180);
    const largeArc = seg.angle > 180 ? 1 : 0;
    
    const path = `M ${center} ${center} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY} Z`;
    
    currentAngle += seg.angle;
    
    return { path, ...seg };
  });

  return `
    <div style="text-align: center;">
      <svg width="${size}" height="${size}" style="max-width: 100%;">
        ${paths.map(path => `<path d="${path.path}" fill="${path.color}" stroke="#fff" stroke-width="3"/>`).join('')}
        <text x="${center}" y="${center}" text-anchor="middle" font-size="12pt" font-weight="bold" fill="#333">
          Buffer Breakdown
        </text>
      </svg>
      <div style="margin-top: 20px; text-align: left; display: inline-block;">
        ${segments.map((seg, idx) => `
          <div style="margin: 8px 0; padding: 10px; background: #f8f9fa; border-left: 4px solid ${seg.color}; border-radius: 5px;">
            <div style="display: flex; align-items: center;">
              <div style="width: 16px; height: 16px; background: ${seg.color}; border-radius: 50%; margin-right: 10px;"></div>
              <span style="font-size: 11pt; font-weight: bold;">${seg.label}</span>
            </div>
            <div style="font-size: 10pt; color: #666; margin-left: 26px; margin-top: 5px;">
              ${formatDuration(seg.seconds)} • ${seg.percent.toFixed(2)}% of buffer time
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
};

/**
 * Calculate logistics-focused KPIs and economic metrics
 */
const calculateLogisticsKPIs = (
  dayLogs: DayLogsResponse,
  bufferAnalysis: BufferTimeAnalysis | null,
  stats: ActivityStats[],
  statisticalAnalysis: StatisticalAnalysis | null
) => {
  const workdayTotalSeconds = dayLogs.workday?.end_ts && dayLogs.workday?.start_ts
    ? Math.floor((dayLogs.workday.end_ts - dayLogs.workday.start_ts) / 1000)
    : 0;

  const totalActivitySeconds = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
  const totalActivities = dayLogs.activities?.length || 0;
  
  // Efficiency Metrics
  const activityEfficiency = workdayTotalSeconds > 0 ? (totalActivitySeconds / workdayTotalSeconds) * 100 : 0;
  const bufferEfficiency = bufferAnalysis ? 100 - bufferAnalysis.bufferPercentage : 0;
  const throughputRate = totalActivities > 0 ? totalActivities / (workdayTotalSeconds / 3600) : 0; // activities per hour
  
  // Cost Analysis (assuming average hourly rate of $25 for logistics work)
  const hourlyRate = 25;
  const totalCost = (workdayTotalSeconds / 3600) * hourlyRate;
  const productiveCost = (totalActivitySeconds / 3600) * hourlyRate;
  const wasteCost = totalCost - productiveCost;
  const costPerActivity = totalActivities > 0 ? productiveCost / totalActivities : 0;
  
  // Resource Utilization
  const resourceUtilization = activityEfficiency;
  const idleTimeCost = wasteCost;
  const productivityIndex = (activityEfficiency / 100) * (throughputRate / 10) * 100; // Normalized productivity score
  
  // Quality Metrics
  const consistencyScore = stats.length > 0 
    ? stats.reduce((sum, s) => sum + (1 - s.consistency), 0) / stats.length * 100 
    : 0;
  const variabilityIndex = statisticalAnalysis ? (1 - (statisticalAnalysis.standardDeviation / statisticalAnalysis.mean)) * 100 : 0;
  
  // ROI Analysis
  const estimatedValue = totalActivities * 50; // Assume each activity generates $50 value
  const roi = totalCost > 0 ? ((estimatedValue - totalCost) / totalCost) * 100 : 0;
  const costBenefitRatio = totalCost > 0 ? estimatedValue / totalCost : 0;
  
  // Performance Benchmarks
  const industryBenchmarks = {
    efficiency: 85, // Industry standard efficiency
    throughput: 8, // Activities per hour
    consistency: 80, // Consistency score
    utilization: 90 // Resource utilization
  };
  
  const performanceGaps = {
    efficiency: activityEfficiency - industryBenchmarks.efficiency,
    throughput: throughputRate - industryBenchmarks.throughput,
    consistency: consistencyScore - industryBenchmarks.consistency,
    utilization: resourceUtilization - industryBenchmarks.utilization
  };
  
  return {
    efficiency: {
      activityEfficiency: activityEfficiency,
      bufferEfficiency: bufferEfficiency,
      resourceUtilization: resourceUtilization,
      productivityIndex: productivityIndex
    },
    cost: {
      totalCost: totalCost,
      productiveCost: productiveCost,
      wasteCost: wasteCost,
      costPerActivity: costPerActivity,
      hourlyRate: hourlyRate
    },
    quality: {
      consistencyScore: consistencyScore,
      variabilityIndex: variabilityIndex,
      throughputRate: throughputRate
    },
    roi: {
      estimatedValue: estimatedValue,
      roi: roi,
      costBenefitRatio: costBenefitRatio
    },
    benchmarks: {
      industry: industryBenchmarks,
      gaps: performanceGaps
    }
  };
};

/**
 * Generate comprehensive logistics analysis section
 */
const generateLogisticsAnalysisHTML = (kpis: any): string => {
  const { efficiency, cost, quality, roi, benchmarks } = kpis;
  
  return `
    <div class="section">
      <div class="section-title">🚛 Logistics Performance Analysis</div>
      <div class="section-subtitle">Comprehensive KPIs and economic metrics for operational excellence</div>
      
      <!-- Key Performance Indicators -->
      <h3 style="margin-top: 10px; margin-bottom: 8px; font-size: 13pt; color: #FF6B35;">📊 Key Performance Indicators</h3>
      <div class="info-grid">
        <div class="info-card">
          <div class="label">Activity Efficiency</div>
          <div class="value">${efficiency.activityEfficiency.toFixed(1)}%</div>
          <div style="font-size: 9pt; color: ${efficiency.activityEfficiency >= 85 ? '#4CAF50' : efficiency.activityEfficiency >= 70 ? '#FFA500' : '#F44336'}; margin-top: 5px;">
            ${efficiency.activityEfficiency >= 85 ? '✅ Excellent' : efficiency.activityEfficiency >= 70 ? '🟡 Good' : '⚠️ Needs Improvement'}
          </div>
        </div>
        <div class="info-card">
          <div class="label">Resource Utilization</div>
          <div class="value">${efficiency.resourceUtilization.toFixed(1)}%</div>
          <div style="font-size: 9pt; color: ${efficiency.resourceUtilization >= 90 ? '#4CAF50' : efficiency.resourceUtilization >= 75 ? '#FFA500' : '#F44336'}; margin-top: 5px;">
            ${efficiency.resourceUtilization >= 90 ? '✅ Optimal' : efficiency.resourceUtilization >= 75 ? '🟡 Good' : '⚠️ Underutilized'}
          </div>
        </div>
        <div class="info-card">
          <div class="label">Throughput Rate</div>
          <div class="value">${quality.throughputRate.toFixed(1)} act/hr</div>
          <div style="font-size: 9pt; color: ${quality.throughputRate >= 8 ? '#4CAF50' : quality.throughputRate >= 6 ? '#FFA500' : '#F44336'}; margin-top: 5px;">
            ${quality.throughputRate >= 8 ? '✅ High' : quality.throughputRate >= 6 ? '🟡 Medium' : '⚠️ Low'}
          </div>
        </div>
        <div class="info-card">
          <div class="label">Consistency Score</div>
          <div class="value">${quality.consistencyScore.toFixed(1)}%</div>
          <div style="font-size: 9pt; color: ${quality.consistencyScore >= 80 ? '#4CAF50' : quality.consistencyScore >= 60 ? '#FFA500' : '#F44336'}; margin-top: 5px;">
            ${quality.consistencyScore >= 80 ? '✅ Consistent' : quality.consistencyScore >= 60 ? '🟡 Variable' : '⚠️ Inconsistent'}
          </div>
        </div>
      </div>
      
      <!-- Cost Analysis -->
      <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">💰 Cost Analysis</h3>
      <div class="info-grid">
        <div class="info-card">
          <div class="label">Total Operational Cost</div>
          <div class="value">$${cost.totalCost.toFixed(2)}</div>
          <div style="font-size: 9pt; color: #666; margin-top: 5px;">Based on $${cost.hourlyRate}/hour</div>
        </div>
        <div class="info-card">
          <div class="label">Productive Cost</div>
          <div class="value">$${cost.productiveCost.toFixed(2)}</div>
          <div style="font-size: 9pt; color: #4CAF50; margin-top: 5px;">Value-generating activities</div>
        </div>
        <div class="info-card">
          <div class="label">Waste Cost</div>
          <div class="value">$${cost.wasteCost.toFixed(2)}</div>
          <div style="font-size: 9pt; color: #F44336; margin-top: 5px;">Idle/buffer time cost</div>
        </div>
        <div class="info-card">
          <div class="label">Cost per Activity</div>
          <div class="value">$${cost.costPerActivity.toFixed(2)}</div>
          <div style="font-size: 9pt; color: #666; margin-top: 5px;">Average cost per task</div>
        </div>
      </div>
      
      <!-- ROI Analysis -->
      <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📈 Return on Investment</h3>
      <div class="info-grid">
        <div class="info-card">
          <div class="label">Estimated Value Generated</div>
          <div class="value">$${roi.estimatedValue.toFixed(2)}</div>
          <div style="font-size: 9pt; color: #666; margin-top: 5px;">Based on $50 per activity</div>
        </div>
        <div class="info-card">
          <div class="label">ROI Percentage</div>
          <div class="value">${roi.roi.toFixed(1)}%</div>
          <div style="font-size: 9pt; color: ${roi.roi >= 100 ? '#4CAF50' : roi.roi >= 50 ? '#FFA500' : '#F44336'}; margin-top: 5px;">
            ${roi.roi >= 100 ? '✅ Profitable' : roi.roi >= 50 ? '🟡 Break-even' : '⚠️ Loss'}
          </div>
        </div>
        <div class="info-card">
          <div class="label">Cost-Benefit Ratio</div>
          <div class="value">${roi.costBenefitRatio.toFixed(2)}:1</div>
          <div style="font-size: 9pt; color: ${roi.costBenefitRatio >= 2 ? '#4CAF50' : roi.costBenefitRatio >= 1 ? '#FFA500' : '#F44336'}; margin-top: 5px;">
            ${roi.costBenefitRatio >= 2 ? '✅ Excellent' : roi.costBenefitRatio >= 1 ? '🟡 Positive' : '⚠️ Negative'}
          </div>
        </div>
        <div class="info-card">
          <div class="label">Productivity Index</div>
          <div class="value">${efficiency.productivityIndex.toFixed(1)}</div>
          <div style="font-size: 9pt; color: ${efficiency.productivityIndex >= 80 ? '#4CAF50' : efficiency.productivityIndex >= 60 ? '#FFA500' : '#F44336'}; margin-top: 5px;">
            ${efficiency.productivityIndex >= 80 ? '✅ High' : efficiency.productivityIndex >= 60 ? '🟡 Medium' : '⚠️ Low'}
          </div>
        </div>
      </div>
      
      <!-- Performance Benchmarking -->
      <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📊 Industry Benchmarking</h3>
      <table class="stats-table">
        <tr>
          <th>Metric</th>
          <th>Your Performance</th>
          <th>Industry Standard</th>
          <th>Gap</th>
          <th>Status</th>
        </tr>
        <tr>
          <td><strong>Activity Efficiency</strong></td>
          <td>${efficiency.activityEfficiency.toFixed(1)}%</td>
          <td>${benchmarks.industry.efficiency}%</td>
          <td style="color: ${benchmarks.gaps.efficiency >= 0 ? '#4CAF50' : '#F44336'}">
            ${benchmarks.gaps.efficiency >= 0 ? '+' : ''}${benchmarks.gaps.efficiency.toFixed(1)}%
          </td>
          <td>${benchmarks.gaps.efficiency >= 0 ? '✅ Above' : '⚠️ Below'}</td>
        </tr>
        <tr>
          <td><strong>Throughput Rate</strong></td>
          <td>${quality.throughputRate.toFixed(1)} act/hr</td>
          <td>${benchmarks.industry.throughput} act/hr</td>
          <td style="color: ${benchmarks.gaps.throughput >= 0 ? '#4CAF50' : '#F44336'}">
            ${benchmarks.gaps.throughput >= 0 ? '+' : ''}${benchmarks.gaps.throughput.toFixed(1)}
          </td>
          <td>${benchmarks.gaps.throughput >= 0 ? '✅ Above' : '⚠️ Below'}</td>
        </tr>
        <tr>
          <td><strong>Consistency Score</strong></td>
          <td>${quality.consistencyScore.toFixed(1)}%</td>
          <td>${benchmarks.industry.consistency}%</td>
          <td style="color: ${benchmarks.gaps.consistency >= 0 ? '#4CAF50' : '#F44336'}">
            ${benchmarks.gaps.consistency >= 0 ? '+' : ''}${benchmarks.gaps.consistency.toFixed(1)}%
          </td>
          <td>${benchmarks.gaps.consistency >= 0 ? '✅ Above' : '⚠️ Below'}</td>
        </tr>
        <tr>
          <td><strong>Resource Utilization</strong></td>
          <td>${efficiency.resourceUtilization.toFixed(1)}%</td>
          <td>${benchmarks.industry.utilization}%</td>
          <td style="color: ${benchmarks.gaps.utilization >= 0 ? '#4CAF50' : '#F44336'}">
            ${benchmarks.gaps.utilization >= 0 ? '+' : ''}${benchmarks.gaps.utilization.toFixed(1)}%
          </td>
          <td>${benchmarks.gaps.utilization >= 0 ? '✅ Above' : '⚠️ Below'}</td>
        </tr>
      </table>
    </div>
  `;
};

/**
 * Generate HTML for the PDF report
 */
const generateReportHTML = (
  dayLogs: DayLogsResponse,
  bufferAnalysis: BufferTimeAnalysis | null,
  stats: ActivityStats[],
  topActivities: TopActivities | null,
  statisticalAnalysis: StatisticalAnalysis | null,
  insights: string[],
  getActivityName: (type: string) => string,
  username?: string,
  logisticsKPIs?: any,
  notices?: Notice[],
  reduxNotices?: ReduxNotice[],
  photoMap?: Map<string, string>, // ✅ FIX: Base64 photo map for fast rendering
  pickingAddresses?: number,
  articlesPicked?: number,
  rfidPercentage?: number,
  isCaptain?: boolean,
  productivityLevel?: 'high' | 'low',
  meetingsCount?: number,
  captainComments?: string,
  captainPhotoBase64?: string,
  captainLqtPhotoBase64?: string
): string => {
  const date = dayLogs.date;
  const workday = dayLogs.workday;
  
  const workdayTotalSeconds = workday?.end_ts && workday?.start_ts
    ? Math.floor((workday.end_ts - workday.start_ts) / 1000)
    : 0;

  const totalActivitySeconds = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
  
  // Notices are already filtered by Analytics screen (using Redux), so just use them directly
  const filteredNotices = notices || [];
  
  console.log(`📊 [PDF] Using ${filteredNotices.length} notices (pre-filtered by Analytics from Redux)`);
  
  // Count total notices (photos + comments)
  const totalNoticeCount = filteredNotices.length;
  
  // Calculate productivity score (0-100)
  const productivityScore = bufferAnalysis
    ? Math.min(100, Math.max(0, bufferAnalysis.activePercentage))
    : 0;

  const rankings = getActivityRankings(stats);
  
  // Use provided logistics KPIs or calculate if not provided
  const kpis = logisticsKPIs || calculateLogisticsKPIs(dayLogs, bufferAnalysis, stats, statisticalAnalysis);

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Work Activity Analysis Report - ${date}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: 'Helvetica Neue', Arial, sans-serif;
      font-size: 10pt;
      line-height: 1.3;
      color: #333;
      padding: 10px;
      background: #fff;
    }
    
    @page {
      size: A4;
      margin: 10mm;
    }
    
    @media print {
      body {
        orphans: 3;
        widows: 3;
      }
    }
    
    h3 {
      margin-top: 10px !important;
      margin-bottom: 8px !important;
      font-size: 13pt !important;
    }
    
    .header {
      text-align: center;
      padding: 15px 0;
      border-bottom: 3px solid #FF6B35;
      margin-bottom: 15px;
    }
    
    .header h1 {
      font-size: 28pt;
      color: #FF6B35;
      margin-bottom: 10px;
      font-weight: bold;
    }
    
    .header .subtitle {
      font-size: 14pt;
      color: #666;
      margin-bottom: 5px;
    }
    
    .header .date {
      font-size: 12pt;
      color: #999;
    }
    
    .section {
      margin-bottom: 10px;
      page-break-inside: avoid;
      page-break-after: auto;
    }
    
    .section-title {
      font-size: 16pt;
      font-weight: bold;
      color: #FF6B35;
      border-bottom: 2px solid #FF6B35;
      padding-bottom: 5px;
      margin-bottom: 10px;
    }
    
    .section-subtitle {
      font-size: 12pt;
      color: #666;
      margin-bottom: 15px;
    }
    
    .executive-summary {
      background: linear-gradient(135deg, #FF6B35 0%, #FFA500 100%);
      color: white;
      padding: 12px;
      border-radius: 8px;
      margin-bottom: 12px;
    }
    
    .executive-summary h2 {
      font-size: 16pt;
      margin-bottom: 8px;
    }
    
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-top: 10px;
    }
    
    .summary-card {
      background: rgba(255, 255, 255, 0.2);
      padding: 10px;
      border-radius: 6px;
      text-align: center;
    }
    
    .summary-card .value {
      font-size: 24pt;
      font-weight: bold;
      display: block;
      margin-bottom: 5px;
    }
    
    .summary-card .label {
      font-size: 10pt;
      opacity: 0.9;
    }
    
    .info-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      margin-bottom: 10px;
    }
    
    .info-card {
      background: #f8f9fa;
      border-left: 4px solid #FF6B35;
      padding: 8px;
      border-radius: 5px;
    }
    
    .info-card .label {
      font-size: 10pt;
      color: #666;
      margin-bottom: 5px;
    }
    
    .info-card .value {
      font-size: 16pt;
      font-weight: bold;
      color: #333;
    }
    
    .stats-table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
    }
    
    .stats-table th {
      background: #FF6B35;
      color: white;
      padding: 12px;
      text-align: left;
      font-weight: bold;
      font-size: 11pt;
    }
    
    .stats-table td {
      padding: 10px 12px;
      border-bottom: 1px solid #e0e0e0;
    }
    
    .stats-table tr:nth-child(even) {
      background: #f8f9fa;
    }
    
    .rank {
      background: #FFD700;
      color: #333;
      padding: 3px 8px;
      border-radius: 3px;
      font-weight: bold;
      font-size: 10pt;
    }
    
    .rank.first {
      background: #FFD700;
    }
    
    .rank.second {
      background: #C0C0C0;
    }
    
    .rank.third {
      background: #CD7F32;
    }
    
    .progress-bar {
      background: #e0e0e0;
      height: 20px;
      border-radius: 10px;
      overflow: hidden;
      margin: 5px 0;
    }
    
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #FF6B35, #FFA500);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 9pt;
      font-weight: bold;
    }
    
    .insight-box {
      background: #FFF3E0;
      border-left: 4px solid #FFA500;
      padding: 15px;
      margin: 10px 0;
      border-radius: 5px;
    }
    
    .insight-box.success {
      background: #E8F5E9;
      border-left-color: #4CAF50;
    }
    
    .insight-box.warning {
      background: #FFF3E0;
      border-left-color: #FFA500;
    }
    
    .gap-item {
      background: white;
      border: 1px solid #e0e0e0;
      padding: 12px;
      margin: 8px 0;
      border-radius: 5px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    
    .gap-duration {
      font-weight: bold;
      color: #FF6B35;
      font-size: 12pt;
    }
    
    .gap-description {
      color: #666;
      font-size: 10pt;
    }
    
    .activity-item {
      background: white;
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      padding: 8px;
      margin: 5px 0;
      page-break-inside: avoid;
    }
    
    .activity-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    
    .activity-name {
      font-size: 14pt;
      font-weight: bold;
      color: #FF6B35;
    }
    
    .activity-duration {
      font-size: 12pt;
      font-weight: bold;
      color: #4CAF50;
    }
    
    .activity-details {
      font-size: 10pt;
      color: #666;
      margin: 5px 0;
    }
    
    .activity-reason {
      background: #f8f9fa;
      padding: 8px;
      border-radius: 5px;
      margin-top: 8px;
      font-style: italic;
    }
    
    .photo-count {
      background: #E3F2FD;
      color: #1976D2;
      padding: 5px 10px;
      border-radius: 5px;
      font-size: 10pt;
      display: inline-block;
      margin-top: 8px;
    }
    
    .activity-photos {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 15px;
      padding-top: 15px;
      border-top: 1px solid #e0e0e0;
    }
    
    .activity-photo {
      width: 150px;
      height: 150px;
      border: 2px solid #FF6B35;
      border-radius: 5px;
      overflow: hidden;
      position: relative;
    }
    
    .activity-photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    
    .activity-photo-label {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      background: rgba(0,0,0,0.7);
      color: white;
      padding: 5px;
      font-size: 8pt;
      text-align: center;
    }
    
    .footer {
      text-align: center;
      padding: 20px 0;
      margin-top: 40px;
      border-top: 2px solid #e0e0e0;
      color: #999;
      font-size: 9pt;
    }
    
    .page-break {
      page-break-after: always;
    }
  </style>
</head>
<body>
  <!-- Header -->
  <div class="header">
    <h1>📊 Work Activity Analysis Report</h1>
    <div class="subtitle">${username ? `User: ${username}` : 'TimeTracker'}</div>
    <div class="date">${epochToBerlinDate(workday?.start_ts || Date.now())} • Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</div>
  </div>

  <!-- Executive Summary -->
  <div class="executive-summary">
    <h2>📈 Executive Summary</h2>
    <div class="summary-grid">
      <div class="summary-card">
        <span class="value">${formatDuration(workdayTotalSeconds)}</span>
        <span class="label">Total Work Hours</span>
      </div>
      <div class="summary-card">
        <span class="value">${dayLogs.activities?.length || 0}</span>
        <span class="label">Total Activities</span>
      </div>
      <div class="summary-card">
        <span class="value">${totalNoticeCount}</span>
        <span class="label">Notices</span>
      </div>
      <div class="summary-card">
        <span class="value">${productivityScore.toFixed(0)}%</span>
        <span class="label">Activity Coverage</span>
      </div>
    </div>
  </div>

  <!-- Workday Overview -->
  <div class="section">
    <div class="section-title">⏰ Workday Overview</div>
    <div class="info-grid">
      <div class="info-card">
        <div class="label">Day Started</div>
        <div class="value">${workday ? epochToBerlinTimeWithSeconds(workday.start_ts) : '—'}</div>
      </div>
      <div class="info-card">
        <div class="label">Day Ended</div>
        <div class="value">${workday?.end_ts ? epochToBerlinTimeWithSeconds(workday.end_ts) : '—'}</div>
      </div>
      <div class="info-card">
        <div class="label">Total Workday Duration</div>
        <div class="value">${formatDuration(workdayTotalSeconds)}</div>
      </div>
      <div class="info-card">
        <div class="label">Active Time</div>
        <div class="value">${formatDuration(totalActivitySeconds)} (${bufferAnalysis?.activePercentage.toFixed(1)}%)</div>
      </div>
    </div>
  </div>

  <!-- Logistics Details -->
  ${(pickingAddresses !== undefined || articlesPicked !== undefined || rfidPercentage !== undefined) ? `
  <div class="section">
    <div class="section-title">📦 Logistics Details</div>
    <div class="info-grid">
      ${pickingAddresses !== undefined ? `
      <div class="info-card">
        <div class="label">Picking Addresses</div>
        <div class="value">${pickingAddresses}</div>
      </div>
      ` : ''}
      ${articlesPicked !== undefined ? `
      <div class="info-card">
        <div class="label">Articles Picked</div>
        <div class="value">${articlesPicked}</div>
      </div>
      ` : ''}
      ${rfidPercentage !== undefined ? `
      <div class="info-card">
        <div class="label">RFID Percentage</div>
        <div class="value">${rfidPercentage.toFixed(2)}%</div>
      </div>
      ` : ''}
    </div>
  </div>
  ` : ''}

  <!-- Captain Details -->
  ${isCaptain ? `
  <div class="section">
    <div class="section-title">👔 Captain Report Details</div>
    <div class="info-grid">
      <div class="info-card">
        <div class="label">Role</div>
        <div class="value">Captain</div>
      </div>
      ${productivityLevel ? `
      <div class="info-card">
        <div class="label">Productivity Level</div>
        <div class="value" style="color: ${productivityLevel === 'high' ? '#4CAF50' : '#F44336'};">
          ${productivityLevel === 'high' ? '✅ High' : '⚠️ Low'}
        </div>
      </div>
      ` : ''}
      ${meetingsCount !== undefined ? `
      <div class="info-card">
        <div class="label">Meetings Conducted</div>
        <div class="value">${meetingsCount}</div>
      </div>
      ` : ''}
    </div>
    ${captainComments ? `
    <div style="margin-top: 15px; padding: 12px; background: #f8f9fa; border-left: 4px solid #FF6B35; border-radius: 5px;">
      <div style="font-weight: bold; margin-bottom: 8px; color: #333;">Additional Comments:</div>
      <div style="color: #666; line-height: 1.6;">${captainComments}</div>
    </div>
    ` : ''}
    ${captainPhotoBase64 ? `
    <div style="margin-top: 20px;">
      <div style="font-weight: bold; font-size: 16pt; margin-bottom: 12px; color: #333; border-bottom: 2px solid #FF6B35; padding-bottom: 5px;">📸 Picture of Picking Number</div>
      <img src="${captainPhotoBase64}" style="max-width: 100%; border-radius: 8px; border: 2px solid #e0e0e0;" alt="Captain verification photo" />
      <div style="font-size: 10pt; color: #666; margin-top: 5px;">This photo will be used to match with worker numbers</div>
    </div>
    ` : ''}
    ${captainLqtPhotoBase64 ? `
    <div style="margin-top: 20px;">
      <div style="font-weight: bold; font-size: 16pt; margin-bottom: 12px; color: #333; border-bottom: 2px solid #FF6B35; padding-bottom: 5px;">📸 Picture of LQT</div>
      <img src="${captainLqtPhotoBase64}" style="max-width: 100%; border-radius: 8px; border: 2px solid #e0e0e0;" alt="Captain LQT photo" />
    </div>
    ` : ''}
  </div>
  ` : ''}

  <!-- Buffer Time Analysis -->
  ${bufferAnalysis ? `
  <div class="section">
    <div class="section-title">🕐 Buffer Time Analysis</div>
    <div class="section-subtitle">Time gaps and idle periods throughout the workday</div>
    
    <div class="info-grid">
      <div class="info-card">
        <div class="label">Total Buffer/Idle Time</div>
        <div class="value">${formatDuration(bufferAnalysis.totalBufferSeconds)} (${bufferAnalysis.bufferPercentage.toFixed(1)}%)</div>
      </div>
      <div class="info-card">
        <div class="label">Post-Activity Idle Time</div>
        <div class="value">${formatDuration(bufferAnalysis.postWorkIdleSeconds)}</div>
      </div>
      <div class="info-card">
        <div class="label">Pre-Work Idle</div>
        <div class="value">${formatDuration(bufferAnalysis.preWorkIdleSeconds)}</div>
      </div>
      <div class="info-card">
        <div class="label">Inter-Activity Idle</div>
        <div class="value">${formatDuration(bufferAnalysis.interActivityIdleSeconds)}</div>
      </div>
    </div>
    
    ${bufferAnalysis.gaps.length > 0 ? `
    <h3 style="margin-top: 20px; margin-bottom: 10px; font-size: 14pt; color: #FF6B35;">Activity Gaps Breakdown</h3>
    ${bufferAnalysis.gaps.map((gap, idx) => `
      <div class="gap-item">
        <div>
          <div class="gap-duration">${formatDuration(gap.durationSeconds)} gap</div>
          <div class="gap-description">After "${gap.afterActivity}" → Before "${gap.beforeActivity}"</div>
        </div>
        <div style="color: #999;">Gap #${idx + 1}</div>
      </div>
    `).join('')}
    ` : ''}
  </div>
  ` : ''}

  <!-- Detailed Work/Idle Timeline with Exact Timestamps -->
  <div class="section">
    <div class="section-title">⏱️ Detailed Work/Idle Timeline</div>
    <div class="section-subtitle">Exact timeline showing when person was working vs idle, with precise timestamps</div>
    
    <!-- Detailed Timeline Chart -->
    <h3 style="margin-top: 20px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">🕐 Complete Timeline Breakdown</h3>
    <div style="margin: 20px 0; background: #f8f9fa; padding: 20px; border-radius: 8px; overflow-x: auto;">
      ${generateDetailedTimeline(dayLogs, bufferAnalysis, getActivityName)}
    </div>
    
    <!-- Work vs Idle Percentage Pie Chart -->
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📊 Overall Work/Idle Percentage Breakdown</h3>
    <div style="margin: 20px 0; background: #f8f9fa; padding: 30px; border-radius: 8px;">
      ${generateWorkIdlePieChart(totalActivitySeconds, bufferAnalysis?.totalBufferSeconds || 0, 500)}
    </div>
    
    <!-- Buffer Breakdown Pie Chart -->
    ${bufferAnalysis && bufferAnalysis.totalBufferSeconds > 0 ? `
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">🍰 Idle Time Breakdown by Type</h3>
    <div style="margin: 20px 0; background: #f8f9fa; padding: 30px; border-radius: 8px;">
      ${generateBufferBreakdownPieChart(bufferAnalysis, 400)}
    </div>
    ` : ''}
    
    <!-- Exact Seconds Breakdown Table -->
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📋 Exact Seconds Breakdown</h3>
    <table class="stats-table">
      <tr>
        <th>Time Category</th>
        <th>Exact Seconds</th>
        <th>Formatted Duration</th>
        <th>Percentage</th>
        <th>Counted/Not Counted</th>
      </tr>
      <tr style="background: #E8F5E9;">
        <td><strong>🟢 Work Time (Active Activities)</strong></td>
        <td><strong>${totalActivitySeconds}</strong></td>
        <td><strong>${formatDuration(totalActivitySeconds)}</strong></td>
        <td><strong>${workdayTotalSeconds > 0 ? ((totalActivitySeconds / workdayTotalSeconds) * 100).toFixed(2) : '0.00'}%</strong></td>
        <td><strong style="color: #4CAF50;">✅ COUNTED</strong></td>
      </tr>
      ${bufferAnalysis ? `
      <tr style="background: #FFF3E0;">
        <td>🟡 Pre-Work Idle Time</td>
        <td>${bufferAnalysis.preWorkIdleSeconds}</td>
        <td>${formatDuration(bufferAnalysis.preWorkIdleSeconds)}</td>
        <td>${workdayTotalSeconds > 0 ? ((bufferAnalysis.preWorkIdleSeconds / workdayTotalSeconds) * 100).toFixed(2) : '0.00'}%</td>
        <td style="color: #F44336;">❌ NOT COUNTED</td>
      </tr>
      <tr style="background: #FFF3E0;">
        <td>🟡 Inter-Activity Idle Time</td>
        <td>${bufferAnalysis.interActivityIdleSeconds}</td>
        <td>${formatDuration(bufferAnalysis.interActivityIdleSeconds)}</td>
        <td>${workdayTotalSeconds > 0 ? ((bufferAnalysis.interActivityIdleSeconds / workdayTotalSeconds) * 100).toFixed(2) : '0.00'}%</td>
        <td style="color: #F44336;">❌ NOT COUNTED</td>
      </tr>
      <tr style="background: #FFF3E0;">
        <td>🟡 Post-Work Idle Time</td>
        <td>${bufferAnalysis.postWorkIdleSeconds}</td>
        <td>${formatDuration(bufferAnalysis.postWorkIdleSeconds)}</td>
        <td>${workdayTotalSeconds > 0 ? ((bufferAnalysis.postWorkIdleSeconds / workdayTotalSeconds) * 100).toFixed(2) : '0.00'}%</td>
        <td style="color: #F44336;">❌ NOT COUNTED</td>
      </tr>
      <tr style="background: #FFEBEE;">
        <td><strong>🔴 Total Idle/Buffer Time</strong></td>
        <td><strong>${bufferAnalysis.totalBufferSeconds}</strong></td>
        <td><strong>${formatDuration(bufferAnalysis.totalBufferSeconds)}</strong></td>
        <td><strong>${bufferAnalysis.bufferPercentage.toFixed(2)}%</strong></td>
        <td><strong style="color: #F44336;">❌ NOT COUNTED</strong></td>
      </tr>
      ` : ''}
      <tr style="background: #E3F2FD; font-weight: bold;">
        <td><strong>📊 Total Workday Time</strong></td>
        <td><strong>${workdayTotalSeconds}</strong></td>
        <td><strong>${formatDuration(workdayTotalSeconds)}</strong></td>
        <td><strong>100.00%</strong></td>
        <td><strong>—</strong></td>
      </tr>
    </table>
    
    <!-- Summary Box -->
    <div style="background: linear-gradient(135deg, #4CAF50 0%, #66BB6A 100%); color: white; padding: 20px; border-radius: 10px; margin-top: 25px;">
      <h4 style="font-size: 16pt; margin-bottom: 15px;">📊 Summary</h4>
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px;">
        <div>
          <div style="font-size: 12pt; opacity: 0.9; margin-bottom: 5px;">Working Time</div>
          <div style="font-size: 20pt; font-weight: bold;">${formatDuration(totalActivitySeconds)}</div>
          <div style="font-size: 11pt; opacity: 0.9; margin-top: 5px;">${workdayTotalSeconds > 0 ? ((totalActivitySeconds / workdayTotalSeconds) * 100).toFixed(2) : '0.00'}% of total</div>
        </div>
        <div>
          <div style="font-size: 12pt; opacity: 0.9; margin-bottom: 5px;">Idle Time</div>
          <div style="font-size: 20pt; font-weight: bold;">${formatDuration(bufferAnalysis?.totalBufferSeconds || 0)}</div>
          <div style="font-size: 11pt; opacity: 0.9; margin-top: 5px;">${bufferAnalysis?.bufferPercentage.toFixed(2) || '0.00'}% of total</div>
        </div>
      </div>
    </div>
  </div>

  ${statisticalAnalysis && statisticalAnalysis.totalActivities > 0 ? `
  <div class="page-break"></div>

  <!-- Statistical Analysis -->
  <div class="section">
    <div class="section-title">📊 Statistical Analysis</div>
    <div class="section-subtitle">Mathematical insights into activity patterns</div>
    
    <!-- Always show content - no conditional rendering -->
    <div style="margin: 20px 0;">
      ${statisticalAnalysis && statisticalAnalysis.totalActivities > 0 ? `
        <table class="stats-table">
          <tr>
            <th>Metric</th>
            <th>Value</th>
            <th>Description</th>
          </tr>
          <tr>
            <td><strong>Mean Duration</strong></td>
            <td>${formatDuration(Math.round(statisticalAnalysis.mean))}</td>
            <td>Average time per activity</td>
          </tr>
          <tr>
            <td><strong>Median Duration</strong></td>
            <td>${formatDuration(Math.round(statisticalAnalysis.median))}</td>
            <td>Middle value when sorted</td>
          </tr>
          <tr>
            <td><strong>Mode (Most Common)</strong></td>
            <td>${statisticalAnalysis.mode}</td>
            <td>Most frequently performed activity</td>
          </tr>
          <tr>
            <td><strong>Standard Deviation</strong></td>
            <td>${formatDuration(Math.round(statisticalAnalysis.standardDeviation))}</td>
            <td>Consistency measure (lower = more consistent)</td>
          </tr>
          <tr>
            <td><strong>Range</strong></td>
            <td>${formatDuration(statisticalAnalysis.range.min)} - ${formatDuration(statisticalAnalysis.range.max)}</td>
            <td>Shortest to longest activity</td>
          </tr>
          <tr>
            <td><strong>Total Activities</strong></td>
            <td>${statisticalAnalysis.totalActivities}</td>
            <td>Number of distinct activities performed</td>
          </tr>
          ${statisticalAnalysis.covariance !== undefined ? `
          <tr>
            <td><strong>Covariance</strong></td>
            <td>${statisticalAnalysis.covariance.toFixed(2)}</td>
            <td>Relationship between activity frequency and duration</td>
          </tr>
          ` : ''}
          ${statisticalAnalysis.correlation !== undefined ? `
          <tr>
            <td><strong>Correlation Coefficient</strong></td>
            <td>${statisticalAnalysis.correlation.toFixed(3)}</td>
            <td>Strength of relationship (-1 to 1): ${statisticalAnalysis.correlation > 0.7 ? 'Strong positive' : statisticalAnalysis.correlation > 0.3 ? 'Moderate positive' : statisticalAnalysis.correlation > -0.3 ? 'Weak' : statisticalAnalysis.correlation > -0.7 ? 'Moderate negative' : 'Strong negative'}</td>
          </tr>
          ` : ''}
        </table>
      ` : `
        <div style="background: #FFF3E0; border-left: 4px solid #FF9800; padding: 20px; border-radius: 5px; margin: 20px 0;">
          <h4 style="color: #E65100; margin-bottom: 10px;">⚠️ Statistical Analysis Unavailable</h4>
          <p style="color: #333; margin: 0;">Insufficient activity data available for statistical analysis. This section requires at least 2 completed activities to calculate meaningful statistics.</p>
        </div>
      `}
    </div>
    
    <!-- Individual Activity Statistical Analysis -->
    ${stats && stats.length > 0 ? `
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📊 Individual Activity Statistics</h3>
    <div style="margin: 20px 0;">
      ${stats.map((activityStat, idx) => {
        const colors = ['#FF6B35', '#FFA500', '#4CAF50', '#2196F3', '#9C27B0', '#E91E63', '#00BCD4', '#FF5722'];
        const color = colors[idx % colors.length];
        
        return `
        <div style="margin-bottom: 25px; padding: 20px; background: linear-gradient(to right, ${color} 4px, #f8f9fa 4px); border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <h4 style="margin: 0 0 15px 0; color: ${color}; font-size: 13pt; display: flex; align-items: center;">
            <span style="background: ${color}; color: white; width: 30px; height: 30px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; margin-right: 10px; font-weight: bold; font-size: 11pt;">
              ${idx + 1}
            </span>
            ${activityStat.name}
          </h4>
          
          <table style="width: 100%; border-collapse: collapse; font-size: 9pt; background: white; border-radius: 6px; overflow: hidden;">
            <thead>
              <tr style="background: ${color}; color: white;">
                <th style="padding: 10px; text-align: left; border: 1px solid rgba(255,255,255,0.2);">Metric</th>
                <th style="padding: 10px; text-align: center; border: 1px solid rgba(255,255,255,0.2);">Value</th>
                <th style="padding: 10px; text-align: left; border: 1px solid rgba(255,255,255,0.2);">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr style="background: #ffffff;">
                <td style="padding: 10px; border: 1px solid #e0e0e0; font-weight: 600;">Occurrences</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0; text-align: center; font-weight: bold; color: ${color};">${activityStat.count}</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0;">Number of times this activity was performed</td>
              </tr>
              <tr style="background: #f8f9fa;">
                <td style="padding: 10px; border: 1px solid #e0e0e0; font-weight: 600;">Total Time</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0; text-align: center; font-weight: bold; color: ${color};">${formatDuration(activityStat.totalSeconds)}</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0;">Cumulative time spent on this activity</td>
              </tr>
              <tr style="background: #ffffff;">
                <td style="padding: 10px; border: 1px solid #e0e0e0; font-weight: 600;">Average Duration</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0; text-align: center; font-weight: bold; color: ${color};">${formatDuration(Math.round(activityStat.avgSeconds))}</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0;">Mean time per occurrence</td>
              </tr>
              <tr style="background: #f8f9fa;">
                <td style="padding: 10px; border: 1px solid #e0e0e0; font-weight: 600;">Duration Range</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0; text-align: center; font-weight: bold; color: ${color};">${formatDuration(activityStat.minSeconds)} - ${formatDuration(activityStat.maxSeconds)}</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0;">Shortest to longest occurrence</td>
              </tr>
              <tr style="background: #ffffff;">
                <td style="padding: 10px; border: 1px solid #e0e0e0; font-weight: 600;">Consistency Score</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0; text-align: center; font-weight: bold; color: ${color};">${((1 - activityStat.consistency) * 100).toFixed(1)}%</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0;">How consistent the durations are (100% = perfectly consistent)</td>
              </tr>
              <tr style="background: #f8f9fa;">
                <td style="padding: 10px; border: 1px solid #e0e0e0; font-weight: 600;">Coefficient of Variation</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0; text-align: center; font-weight: bold; color: ${color};">${activityStat.consistency.toFixed(3)}</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0;">Statistical measure of variability (lower = more stable)</td>
              </tr>
              <tr style="background: #ffffff;">
                <td style="padding: 10px; border: 1px solid #e0e0e0; font-weight: 600;">Time Share</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0; text-align: center; font-weight: bold; color: ${color};">${activityStat.percentage.toFixed(1)}%</td>
                <td style="padding: 10px; border: 1px solid #e0e0e0;">Percentage of total work time</td>
              </tr>
            </tbody>
          </table>
          
          <!-- Visual Progress Bar for Time Share -->
          <div style="margin-top: 15px;">
            <div style="font-size: 8pt; color: #666; margin-bottom: 5px;">Time Share Visualization:</div>
            <div style="background: #e0e0e0; height: 20px; border-radius: 10px; overflow: hidden; position: relative;">
              <div style="background: ${color}; height: 100%; width: ${activityStat.percentage.toFixed(1)}%; border-radius: 10px; transition: width 0.3s;"></div>
              <div style="position: absolute; top: 0; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; color: ${activityStat.percentage > 50 ? 'white' : '#333'}; font-weight: bold; font-size: 9pt;">
                ${activityStat.percentage.toFixed(1)}% of total time
              </div>
            </div>
          </div>
          
          <!-- Performance Badge -->
          <div style="margin-top: 15px; display: inline-block; padding: 8px 15px; background: ${
            activityStat.consistency < 0.2 ? '#E8F5E9' : activityStat.consistency < 0.5 ? '#FFF3E0' : '#FFEBEE'
          }; border-left: 4px solid ${
            activityStat.consistency < 0.2 ? '#4CAF50' : activityStat.consistency < 0.5 ? '#FF9800' : '#F44336'
          }; border-radius: 4px;">
            <span style="font-weight: bold; color: ${
              activityStat.consistency < 0.2 ? '#2E7D32' : activityStat.consistency < 0.5 ? '#E65100' : '#C62828'
            }; font-size: 9pt;">
              ${
                activityStat.consistency < 0.2 ? '🌟 Excellent Consistency' : 
                activityStat.consistency < 0.5 ? '⚡ Good Consistency' : 
                '⚠️ Variable Performance'
              }
            </span>
          </div>
        </div>
        `;
      }).join('')}
    </div>
    ` : ''}
    
    <!-- Always show basic metrics -->
    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📈 Activity Summary</h3>
    <div class="info-grid">
      <div class="info-card">
        <div class="label">Total Activities</div>
        <div class="value">${dayLogs.activities?.length || 0}</div>
      </div>
      <div class="info-card">
        <div class="label">Completed Activities</div>
        <div class="value">${dayLogs.activities?.filter(a => a.end_ts).length || 0}</div>
      </div>
      <div class="info-card">
        <div class="label">Total Work Time</div>
        <div class="value">${formatDuration(totalActivitySeconds)}</div>
      </div>
      <div class="info-card">
        <div class="label">Average per Activity</div>
        <div class="value">${dayLogs.activities?.length > 0 ? formatDuration(Math.round(totalActivitySeconds / dayLogs.activities.length)) : '0:00'}</div>
      </div>
    </div>
    
    <!-- Performance Metrics -->
    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📊 Performance Metrics</h3>
    <div class="info-grid">
      <div class="info-card">
        <div class="label">Workday Duration</div>
        <div class="value">${formatDuration(workdayTotalSeconds)}</div>
      </div>
      <div class="info-card">
        <div class="label">Activity Efficiency</div>
        <div class="value">${workdayTotalSeconds > 0 ? ((totalActivitySeconds / workdayTotalSeconds) * 100).toFixed(1) : '0.0'}%</div>
      </div>
      <div class="info-card">
        <div class="label">Activities per Hour</div>
        <div class="value">${workdayTotalSeconds > 0 ? ((dayLogs.activities?.length || 0) / (workdayTotalSeconds / 3600)).toFixed(1) : '0.0'}</div>
      </div>
      <div class="info-card">
        <div class="label">Buffer Time</div>
        <div class="value">${formatDuration(bufferAnalysis?.totalBufferSeconds || 0)}</div>
      </div>
    </div>
    
    <!-- Activity Breakdown -->
    ${dayLogs.activities && dayLogs.activities.length > 0 ? `
    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📋 Activity Breakdown</h3>
    <table class="stats-table">
      <tr>
        <th>Activity</th>
        <th>Duration</th>
        <th>Status</th>
        <th>Start Time</th>
        <th>End Time</th>
      </tr>
      ${dayLogs.activities.map((activity, idx) => {
        const duration = activity.duration_seconds || (activity.end_ts ? Math.floor((activity.end_ts - activity.start_ts) / 1000) : 0);
        const isCompleted = !!activity.end_ts;
        const startTime = new Date(activity.start_ts).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'});
        const endTime = activity.end_ts ? new Date(activity.end_ts).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'}) : 'Ongoing';
        
        return `
          <tr>
            <td><strong>${activity.name || getActivityName(activity.type)}</strong></td>
            <td>${formatDuration(duration)}</td>
            <td style="color: ${isCompleted ? '#4CAF50' : '#FF9800'}">${isCompleted ? '✅ Completed' : '⏳ Ongoing'}</td>
            <td>${startTime}</td>
            <td>${endTime}</td>
          </tr>
        `;
      }).join('')}
    </table>
    ` : `
    <div style="background: #E8F5E9; border-left: 4px solid #4CAF50; padding: 20px; border-radius: 5px; margin: 20px 0;">
      <h4 style="color: #2E7D32; margin-bottom: 10px;">ℹ️ No Activities Recorded</h4>
      <p style="color: #333; margin: 0;">No activities were recorded for this workday. Start tracking activities to see detailed analysis.</p>
    </div>
    `}
  </div>
  ` : ''}

  <!-- Logistics Performance Analysis -->
  ${generateLogisticsAnalysisHTML(kpis)}

  <div class="page-break"></div>

  <!-- Enhanced Visual Analytics -->
  ${stats.length > 0 ? `
  <div class="section">
    <div class="section-title">📈 Advanced Visual Analytics</div>
    <div class="section-subtitle">Comprehensive charts and graphs for deep analysis</div>
    
    <!-- Activity Timeline -->
    <h3 style="margin-top: 20px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">🕐 Activity Timeline</h3>
    <div style="margin: 15px 0;">
      ${generateTimelineChart(dayLogs.activities || [], 850)}
    </div>
    
    <!-- Pie Chart: Activity Distribution by Time -->
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📊 Distribution by Time Spent</h3>
    <div style="text-align: center; margin: 20px 0; background: #f8f9fa; padding: 20px; border-radius: 8px;">
      ${generatePieChart(stats, 500)}
    </div>
    
    <!-- Bar Charts Row -->
    <div style="display: flex; gap: 20px; margin: 30px 0;">
      <div style="flex: 1; background: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h3 style="margin-bottom: 15px; font-size: 12pt; color: #FF6B35;">Activity Frequency</h3>
        ${generateBarChart(stats, 'frequency', 300, 250)}
      </div>
      <div style="flex: 1; background: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h3 style="margin-bottom: 15px; font-size: 12pt; color: #FF6B35;">Duration by Activity</h3>
        ${generateBarChart(stats, 'duration', 300, 250)}
      </div>
    </div>
    
    <!-- Efficiency Heatmap -->
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">🔥 Activity Efficiency Heatmap</h3>
    <div style="margin: 20px 0; background: #f8f9fa; padding: 20px; border-radius: 8px;">
      ${generateEfficiencyHeatmap(stats, 700, 300)}
    </div>
    
    <!-- Gantt Chart -->
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📊 Activity Gantt Chart</h3>
    <div style="margin: 20px 0; background: #f8f9fa; padding: 20px; border-radius: 8px;">
      ${generateGanttChart(dayLogs.activities || [], 700)}
    </div>
    
    <!-- Productivity Trend -->
    <h3 style="margin-top: 30px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📈 Hourly Productivity Trend</h3>
    <div style="margin: 20px 0; background: #f8f9fa; padding: 20px; border-radius: 8px;">
      ${generateProductivityTrendChart(dayLogs.activities || [], 700, 300)}
    </div>
  </div>
  ` : ''}

  <!-- Activity Performance Analysis -->
  ${topActivities ? `
  <div class="section">
    <div class="section-title">🏆 Activity Performance Analysis</div>
    
    <h3 style="margin-top: 20px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">Top Performers</h3>
    <div class="info-grid">
      <div class="info-card">
        <div class="label">🥇 Most Frequent Activity</div>
        <div class="value">${topActivities.mostFrequent.name}</div>
        <div style="font-size: 10pt; color: #666; margin-top: 5px;">${topActivities.mostFrequent.count} times performed</div>
      </div>
      <div class="info-card">
        <div class="label">⏱️ Most Time-Consuming</div>
        <div class="value">${topActivities.mostTimeConsuming.name}</div>
        <div style="font-size: 10pt; color: #666; margin-top: 5px;">${formatDuration(topActivities.mostTimeConsuming.totalSeconds)} (${topActivities.mostTimeConsuming.percentage.toFixed(1)}%)</div>
      </div>
      <div class="info-card">
        <div class="label">✅ Most Consistent</div>
        <div class="value">${topActivities.mostConsistent.name}</div>
        <div style="font-size: 10pt; color: #666; margin-top: 5px;">Low variance in duration</div>
      </div>
      <div class="info-card">
        <div class="label">📉 Least Frequent</div>
        <div class="value">${topActivities.leastFrequent.name}</div>
        <div style="font-size: 10pt; color: #666; margin-top: 5px;">${topActivities.leastFrequent.count} times performed</div>
      </div>
    </div>

    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">⏱️ Ranking by Duration</h3>
    <table class="stats-table">
      <tr>
        <th>Rank</th>
        <th>Activity</th>
        <th>Total Time</th>
        <th>Count</th>
        <th>Avg Duration</th>
        <th>% of Total</th>
      </tr>
      ${rankings.byDuration.slice(0, 10).map((activity, idx) => `
        <tr>
          <td><span class="rank ${idx === 0 ? 'first' : idx === 1 ? 'second' : idx === 2 ? 'third' : ''}">#${idx + 1}</span></td>
          <td><strong>${activity.name}</strong></td>
          <td>${formatDuration(activity.totalSeconds)}</td>
          <td>${activity.count}</td>
          <td>${formatDuration(Math.round(activity.avgSeconds))}</td>
          <td>
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${activity.percentage}%">${activity.percentage.toFixed(1)}%</div>
            </div>
          </td>
        </tr>
      `).join('')}
    </table>

    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">🔢 Ranking by Frequency</h3>
    <table class="stats-table">
      <tr>
        <th>Rank</th>
        <th>Activity</th>
        <th>Count</th>
        <th>Total Time</th>
        <th>Avg Duration</th>
        <th>Consistency</th>
      </tr>
      ${rankings.byFrequency.slice(0, 10).map((activity, idx) => `
        <tr>
          <td><span class="rank ${idx === 0 ? 'first' : idx === 1 ? 'second' : idx === 2 ? 'third' : ''}">#${idx + 1}</span></td>
          <td><strong>${activity.name}</strong></td>
          <td>${activity.count} times</td>
          <td>${formatDuration(activity.totalSeconds)}</td>
          <td>${formatDuration(Math.round(activity.avgSeconds))}</td>
          <td>${activity.consistency < 0.3 ? '✅ High' : activity.consistency < 0.6 ? '🟡 Medium' : '⚠️ Low'}</td>
        </tr>
      `).join('')}
    </table>
  </div>
  ` : ''}

  <div class="page-break"></div>

  <!-- Complete Session Timeline (Activities + Notices Chronologically) -->
  <div class="section">
    <div class="section-title">📝 Complete Session Timeline</div>
    <div class="section-subtitle">Activities and notices in the exact order they occurred</div>
    
    ${(() => {
      // Build chronological timeline of ALL events (activities + notices)
      const timeline = [];
      
      // Add activities to timeline
      if (dayLogs.activities && dayLogs.activities.length > 0) {
        dayLogs.activities.forEach((activity, idx) => {
          const duration = activity.end_ts ? Math.floor((activity.end_ts - activity.start_ts) / 1000) : 0;
          timeline.push({
            type: 'activity_start',
            timestamp: activity.start_ts,
            activity: activity,
            idx: idx,
            duration: duration,
          });
          if (activity.end_ts) {
            timeline.push({
              type: 'activity_end',
              timestamp: activity.end_ts,
              activity: activity,
              idx: idx,
              duration: duration,
            });
          }
        });
      }
      
      // Add filtered notices to timeline (already filtered at function start)
      if (filteredNotices && filteredNotices.length > 0) {
        filteredNotices.forEach((notice) => {
          const reduxNotice = reduxNotices?.find(n => n.id === notice.id);
          const noticeTimestamp = reduxNotice 
            ? reduxNotice.clickTime 
            : new Date(notice.createdAt).getTime();
          
          timeline.push({
            type: 'notice',
            timestamp: noticeTimestamp,
            notice: notice,
            reduxData: reduxNotice,
          });
        });
      }
      
      // Sort by timestamp
      timeline.sort((a, b) => a.timestamp - b.timestamp);
      
      // Render timeline
      if (timeline.length === 0) return '<p>No events recorded for this day.</p>';
      
      return timeline.map((event, eventIdx) => {
        // ACTIVITY START EVENT
        if (event.type === 'activity_start') {
          const activity = event.activity;
          const idx = event.idx;
          const duration = event.duration;
          
          return `
            <div style="margin-bottom: 12px; padding: 12px; background: linear-gradient(to right, #4CAF50 4px, #E8F5E9 4px); border-radius: 6px;">
              <div style="display: flex; align-items: center;">
                <div style="font-size: 18pt; margin-right: 10px;">▶️</div>
                <div style="flex: 1;">
                  <div style="font-weight: bold; font-size: 11pt; color: #2E7D32;">
                    Started: #${idx + 1} ${activity.name || getActivityName(activity.type)}
                  </div>
                  <div style="font-size: 9pt; color: #666; margin-top: 3px;">
                    🕐 ${epochToBerlinTimeWithSeconds(activity.start_ts)}
                  </div>
                </div>
              </div>
            </div>
          `;
        } 
        
        // ACTIVITY END EVENT
        else if (event.type === 'activity_end') {
          const activity = event.activity;
          const idx = event.idx;
          const duration = event.duration;
          
          // ✅ FIX: Generate images HTML with base64 for fast rendering
          const imagesHTML = activity.photos && activity.photos.length > 0 ? `
            <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #e0e0e0;">
              <div style="font-size: 9pt; font-weight: bold; color: #FF6B35; margin-bottom: 8px;">
                📸 Photos (${activity.photos.length})
              </div>
              <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                ${activity.photos.map((photoUrl, photoIdx) => {
                  const photoSrc = photoMap && photoMap.has(photoUrl) ? photoMap.get(photoUrl) : photoUrl;
                  return `
                  <div style="position: relative; width: 100px; height: 100px; border: 2px solid #FF6B35; border-radius: 4px; overflow: hidden;">
                    <img src="${photoSrc}" alt="Photo ${photoIdx + 1}" style="width: 100%; height: 100%; object-fit: cover;" />
                  </div>
                `;}).join('')}
              </div>
            </div>
          ` : '';
          
          return `
            <div style="margin-bottom: 12px; padding: 12px; background: linear-gradient(to right, #F44336 4px, #FFEBEE 4px); border-radius: 6px;">
              <div style="display: flex; align-items: center;">
                <div style="font-size: 18pt; margin-right: 10px;">⏹️</div>
                <div style="flex: 1;">
                  <div style="font-weight: bold; font-size: 11pt; color: #C62828;">
                    Ended: #${idx + 1} ${activity.name || getActivityName(activity.type)}
                  </div>
                  <div style="font-size: 9pt; color: #666; margin-top: 3px;">
                    🕐 ${epochToBerlinTimeWithSeconds(activity.end_ts)} • ⏱️ Duration: ${formatDuration(duration)}
                  </div>
                  ${activity.reason ? `
                    <div style="margin-top: 8px; padding: 8px; background: white; border-left: 3px solid #FF6B35; border-radius: 3px;">
                      <div style="font-weight: bold; color: #FF6B35; font-size: 8pt;">💬 Reason:</div>
                      <div style="font-size: 9pt; color: #333; margin-top: 3px;">${activity.reason}</div>
                    </div>
                  ` : ''}
                  ${imagesHTML}
                </div>
              </div>
            </div>
          `;
        }
        
        // NOTICE EVENT (photo or comment)
        else if (event.type === 'notice') {
          const notice = event.notice;
          const reduxData = event.reduxData;
          
          const iconType = reduxData?.type === 'camera' ? '📷' : reduxData?.type === 'comment' ? '💬' : '📸';
          const activityName = reduxData ? reduxData.activityName : 'Unknown Activity';
          const displayTime = epochToBerlinTimeWithSeconds(event.timestamp);
          
          // ✅ FIX: Get photo URL and convert to base64 if available
          const photoUrl = notice.photoUrl || (notice.attachments && notice.attachments.length > 0 ? notice.attachments[0].url : null);
          const photoSrc = photoUrl && photoMap && photoMap.has(photoUrl) ? photoMap.get(photoUrl) : photoUrl;
          
          return `
            <div style="margin-bottom: 12px; padding: 12px; background: linear-gradient(to right, #9C27B0 4px, #F3E5F5 4px); border-radius: 6px;">
              <div style="display: flex; align-items: flex-start;">
                <div style="font-size: 18pt; margin-right: 10px;">${iconType}</div>
                <div style="flex: 1;">
                  <div style="font-weight: bold; font-size: 10pt; color: #6A1B9A;">
                    ${reduxData?.type === 'camera' ? 'Photo Notice' : 'Comment Notice'} • ${activityName}
                  </div>
                  <div style="font-size: 9pt; color: #666; margin-top: 3px;">
                    🕐 ${displayTime} • 👤 ${notice.author?.fullName || notice.author?.username || 'User'}
                  </div>
                  
                  ${photoSrc ? `
                    <div style="margin-top: 10px;">
                      <img src="${photoSrc}" 
                           style="max-width: 100%; max-height: 300px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);" 
                           alt="Notice photo" />
                    </div>
                  ` : ''}
                  
                  ${notice.text ? `
                    <div style="margin-top: 10px; padding: 10px; background: white; border-left: 3px solid #9C27B0; border-radius: 3px;">
                      <div style="font-size: 9pt; color: #333; line-height: 1.5;">
                        ${notice.text}
                      </div>
                    </div>
                  ` : ''}
                </div>
              </div>
            </div>
          `;
        }
        
        return '';
      }).join('');
    })()}
  </div>


  <!-- Comprehensive Recommendations -->
  <div class="section">
    <div class="section-title">💡 Strategic Recommendations & Action Items</div>
    <div class="section-subtitle">Data-driven optimization strategies for logistics excellence</div>
    
    <!-- Performance Insights -->
    ${insights.length > 0 ? `
    <h3 style="margin-top: 20px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📊 Performance Insights</h3>
    ${insights.map(insight => {
      const isSuccess = insight.startsWith('✅');
      const isWarning = insight.startsWith('⚠️');
      return `
        <div class="insight-box ${isSuccess ? 'success' : isWarning ? 'warning' : ''}">
          ${insight}
        </div>
      `;
    }).join('')}
    ` : ''}
    
    <!-- Logistics-Specific Recommendations -->
    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">🚛 Logistics Optimization Strategies</h3>
    
    <!-- Efficiency Recommendations -->
    <div style="background: #E8F5E9; border-left: 4px solid #4CAF50; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h4 style="color: #2E7D32; margin-bottom: 10px;">🎯 Efficiency Improvements</h4>
      <ul style="margin: 0; padding-left: 20px; color: #333;">
        <li><strong>Buffer Time Reduction:</strong> Target ${kpis.efficiency.bufferEfficiency < 80 ? '15-20%' : '10-15%'} buffer time through better activity sequencing</li>
        <li><strong>Resource Optimization:</strong> ${kpis.efficiency.resourceUtilization < 90 ? 'Increase resource utilization to 90%+ through better planning' : 'Maintain current high utilization levels'}</li>
        <li><strong>Throughput Enhancement:</strong> ${kpis.quality.throughputRate < 8 ? 'Aim for 8+ activities per hour through process standardization' : 'Excellent throughput - consider advanced optimization'}</li>
        <li><strong>Consistency Focus:</strong> ${kpis.quality.consistencyScore < 80 ? 'Implement standardized procedures to improve consistency' : 'Maintain high consistency standards'}</li>
      </ul>
    </div>
    
    <!-- Cost Optimization -->
    <div style="background: #FFF3E0; border-left: 4px solid #FF9800; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h4 style="color: #E65100; margin-bottom: 10px;">💰 Cost Optimization</h4>
      <ul style="margin: 0; padding-left: 20px; color: #333;">
        <li><strong>Waste Reduction:</strong> Current waste cost is $${kpis.cost.wasteCost.toFixed(2)} - target 20% reduction through better time management</li>
        <li><strong>Cost per Activity:</strong> Current $${kpis.cost.costPerActivity.toFixed(2)} per activity - ${kpis.cost.costPerActivity > 15 ? 'focus on efficiency improvements' : 'excellent cost efficiency'}</li>
        <li><strong>ROI Enhancement:</strong> ${kpis.roi.roi < 100 ? 'Improve ROI through value-added activities and waste reduction' : 'Strong ROI - consider scaling successful practices'}</li>
        <li><strong>Value Generation:</strong> Current value: $${kpis.roi.estimatedValue.toFixed(2)} - explore higher-value activity opportunities</li>
      </ul>
    </div>
    
    <!-- Process Improvements -->
    <div style="background: #E3F2FD; border-left: 4px solid #2196F3; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h4 style="color: #0D47A1; margin-bottom: 10px;">⚙️ Process Improvements</h4>
      <ul style="margin: 0; padding-left: 20px; color: #333;">
        <li><strong>Activity Sequencing:</strong> Optimize activity order to minimize transition time and context switching</li>
        <li><strong>Standardization:</strong> Create standard operating procedures for high-frequency activities</li>
        <li><strong>Automation Opportunities:</strong> Identify repetitive tasks suitable for automation or streamlining</li>
        <li><strong>Quality Control:</strong> Implement checkpoints to ensure consistent output quality</li>
        <li><strong>Resource Planning:</strong> Better resource allocation based on activity complexity and duration patterns</li>
      </ul>
    </div>
    
    <!-- Technology Recommendations -->
    <div style="background: #F3E5F5; border-left: 4px solid #9C27B0; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <h4 style="color: #4A148C; margin-bottom: 10px;">🔧 Technology & Tools</h4>
      <ul style="margin: 0; padding-left: 20px; color: #333;">
        <li><strong>Time Tracking:</strong> Implement advanced time tracking for granular activity analysis</li>
        <li><strong>Analytics Dashboard:</strong> Real-time monitoring of KPIs and performance metrics</li>
        <li><strong>Predictive Analytics:</strong> Use historical data to predict optimal activity timing and sequencing</li>
        <li><strong>Mobile Optimization:</strong> Ensure seamless mobile access for field operations</li>
        <li><strong>Integration:</strong> Connect with other logistics systems for end-to-end visibility</li>
      </ul>
    </div>
    
    <!-- Action Items -->
    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">📋 Immediate Action Items</h3>
    <div style="background: #FFEBEE; border-left: 4px solid #F44336; padding: 15px; margin: 10px 0; border-radius: 5px;">
      <ol style="margin: 0; padding-left: 20px; color: #333;">
        <li><strong>Week 1:</strong> Review and optimize activity sequencing based on timeline analysis</li>
        <li><strong>Week 2:</strong> Implement standardized procedures for top 3 most frequent activities</li>
        <li><strong>Week 3:</strong> Set up daily KPI monitoring and reporting</li>
        <li><strong>Week 4:</strong> Conduct process review and identify automation opportunities</li>
        <li><strong>Month 2:</strong> Implement advanced analytics and predictive insights</li>
      </ol>
    </div>
    
    <!-- Success Metrics -->
    <h3 style="margin-top: 25px; margin-bottom: 15px; font-size: 14pt; color: #FF6B35;">🎯 Success Metrics to Track</h3>
    <div class="info-grid">
      <div class="info-card">
        <div class="label">Target Efficiency</div>
        <div class="value">90%+</div>
        <div style="font-size: 9pt; color: #666; margin-top: 5px;">Activity efficiency goal</div>
      </div>
      <div class="info-card">
        <div class="label">Target Throughput</div>
        <div class="value">10+ act/hr</div>
        <div style="font-size: 9pt; color: #666; margin-top: 5px;">Activities per hour</div>
      </div>
      <div class="info-card">
        <div class="label">Target ROI</div>
        <div class="value">150%+</div>
        <div style="font-size: 9pt; color: #666; margin-top: 5px;">Return on investment</div>
      </div>
      <div class="info-card">
        <div class="label">Target Consistency</div>
        <div class="value">85%+</div>
        <div style="font-size: 9pt; color: #666; margin-top: 5px;">Consistency score</div>
      </div>
    </div>
  </div>

  <!-- Footer -->
  <div class="footer">
    <p>This report was automatically generated by TimeTracker Analytics Engine</p>
    <p>© ${new Date().getFullYear()} TimeTracker. All rights reserved.</p>
    <p style="margin-top: 10px; font-style: italic;">For internal use only. Contains confidential work activity data.</p>
  </div>
</body>
</html>
  `.trim();
};

/**
 * Generate and export PDF report
 * Returns upload result data if upload was successful
 */
export const generateActivityPDFReport = async (options: PDFReportOptions): Promise<{ savedPath?: string; sharingAvailable?: boolean } | null> => {
  try {
    console.log('📄 [PDF GENERATION] ============================================');
    console.log('📄 [PDF GENERATION] Starting PDF generation...');
    console.log('📄 [PDF GENERATION] Options:', {
      hasDayLogs: !!options.dayLogs,
      hasWorkday: !!options.dayLogs?.workday,
      username: options.username,
    });
    
    const { dayLogs, getActivityName, username, customSavePath, notices, reduxNotices, pickingAddresses, articlesPicked, rfidPercentage, isCaptain, productivityLevel, meetingsCount, captainComments, captainPhotoUri, captainLqtPhotoUri } = options;

    // Validate input
    if (!dayLogs) {
      console.error('❌ [PDF GENERATION] No day logs data provided');
      throw new Error('No day logs data provided');
    }
    if (!dayLogs.workday) {
      console.error('❌ [PDF GENERATION] No workday data available');
      throw new Error('No workday data available');
    }
    
    console.log('📄 [PDF GENERATION] Validation passed. Workday ID:', dayLogs.workday.workday_id);

    console.log('📄 [PDF GENERATION] Calculating analytics...');
    // Calculate all analytics - try enhanced buffer analysis first, fallback to legacy
    let bufferAnalysis = null;
    
    try {
      // Check if we have enhanced workday summary with buffer_times
      if (dayLogs.summary && 'buffer_times' in dayLogs.summary) {
        bufferAnalysis = calculateEnhancedBufferTime(dayLogs.summary as EnhancedWorkdaySummary, getActivityName, dayLogs);
      } else {
        // Fallback to legacy buffer analysis
        bufferAnalysis = calculateBufferTime(dayLogs, getActivityName);
      }
    } catch (analysisError) {
      console.error('❌ [PDF GENERATION] Error calculating buffer analysis:', analysisError);
      // Continue with null buffer analysis
    }
    
    console.log('📄 [PDF GENERATION] Calculating stats...');
    const stats = calculateActivityStats(dayLogs, getActivityName);
    const topActivities = getTopActivities(stats);
    
    // Ensure statistical analysis is calculated with error handling
    let statisticalAnalysis = null;
    try {
      console.log('📄 [PDF GENERATION] Attempting statistical analysis calculation...');
      console.log('📄 [PDF GENERATION] Activities count:', dayLogs.activities?.length || 0);
      console.log('📄 [PDF GENERATION] Activities with end_ts:', dayLogs.activities?.filter(a => a.end_ts).length || 0);
      
      statisticalAnalysis = calculateStatisticalAnalysis(dayLogs, getActivityName);
      console.log('📄 [PDF GENERATION] Statistical analysis calculated successfully:', statisticalAnalysis);
    } catch (statError) {
      console.error('❌ [PDF GENERATION] Error calculating statistical analysis:', statError);
      console.error('❌ [PDF GENERATION] Error details:', {
        message: statError?.message,
        stack: statError?.stack,
        activitiesCount: dayLogs.activities?.length || 0
      });
      statisticalAnalysis = null;
    }
    
    const insights = generateInsights(bufferAnalysis, stats, topActivities, statisticalAnalysis);
    
    console.log('📄 [PDF GENERATION] Calculating logistics KPIs...');
    const logisticsKPIs = calculateLogisticsKPIs(dayLogs, bufferAnalysis, stats, statisticalAnalysis);

    // ✅ FIX: Pre-download and convert all photos to base64 for fast PDF generation!
    console.log('📷 [PDF GENERATION] Pre-processing all photos...');
    let photoMap: Map<string, string> = new Map(); // Always initialize
    const hasPhotos = (notices && notices.length > 0) || (dayLogs.activities && dayLogs.activities.some(a => a.photos && a.photos.length > 0));
    
    if (hasPhotos) {
      try {
        const startTime = Date.now();
        photoMap = await preprocessAllPhotos(notices || [], dayLogs.activities || []);
        const duration = Date.now() - startTime;
        console.log(`✅ [PDF GENERATION] Photo preprocessing completed in ${duration}ms`);
        console.log(`  📷 Base64: ${photoMap.size} photos`);
        console.log(`  🌐 URLs: ${(notices || []).length + (dayLogs.activities || []).flatMap(a => a.photos || []).length - photoMap.size} photos (fallback)`);
      } catch (photoError: any) {
        console.warn('⚠️ [PDF GENERATION] Photo preprocessing had errors, using URLs instead');
        console.warn('   Error:', photoError.message);
        // Continue with empty map - PDF will use URLs instead
        photoMap = new Map();
      }
    } else {
      console.log('📷 [PDF GENERATION] No photos to process');
    }

    // Convert captain photos to base64 if provided
    let captainPhotoBase64: string | undefined = undefined;
    if (captainPhotoUri) {
      try {
        console.log('📷 [PDF GENERATION] Converting captain photo to base64...');
        const base64 = await FileSystem.readAsStringAsync(captainPhotoUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        captainPhotoBase64 = `data:image/jpeg;base64,${base64}`;
        console.log('✅ [PDF GENERATION] Captain photo converted to base64');
      } catch (photoError) {
        console.error('❌ [PDF GENERATION] Error converting captain photo:', photoError);
        // Continue without photo
      }
    }

    let captainLqtPhotoBase64: string | undefined = undefined;
    if (captainLqtPhotoUri) {
      try {
        console.log('📷 [PDF GENERATION] Converting captain LQT photo to base64...');
        const base64 = await FileSystem.readAsStringAsync(captainLqtPhotoUri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        captainLqtPhotoBase64 = `data:image/jpeg;base64,${base64}`;
        console.log('✅ [PDF GENERATION] Captain LQT photo converted to base64');
      } catch (photoError) {
        console.error('❌ [PDF GENERATION] Error converting captain LQT photo:', photoError);
        // Continue without photo
      }
    }
    
    console.log('📄 [PDF GENERATION] Generating HTML...');
    console.log('📄 [PDF GENERATION] Notices to include:', notices?.length || 0);
    if (notices && notices.length > 0) {
      notices.forEach((notice, i) => {
        console.log(`📄 [PDF GENERATION] Notice ${i + 1}:`, {
          id: notice.id,
          hasText: !!notice.text,
          textLength: notice.text?.length || 0,
          hasPhotoUrl: !!notice.photoUrl,
          photoUrl: notice.photoUrl,
          hasAttachments: !!notice.attachments,
          attachmentsCount: notice.attachments?.length || 0,
          firstAttachmentUrl: notice.attachments?.[0]?.url,
          mediaIds: notice.mediaIds,
          hasBase64: photoMap && photoMap.has(notice.photoUrl || notice.attachments?.[0]?.url || ''),
        });
      });
    }
    // Generate HTML
    const html = generateReportHTML(
      dayLogs,
      bufferAnalysis,
      stats,
      topActivities,
      statisticalAnalysis,
      insights,
      getActivityName,
      username,
      logisticsKPIs,
      notices,
      reduxNotices,
      photoMap, // ✅ FIX: Pass base64 photo map
      pickingAddresses,
      articlesPicked,
      rfidPercentage,
      isCaptain,
      productivityLevel,
      meetingsCount,
      captainComments,
      captainPhotoBase64,
      captainLqtPhotoBase64
    );

    if (!html || html.trim().length === 0) {
      throw new Error('Generated HTML is empty');
    }

    console.log('📄 [PDF GENERATION] HTML generated successfully, length:', html.length);

    // Generate PDF with better filename
    const dateStr = dayLogs.date || new Date().toISOString().split('T')[0];
    const filename = `Activity_Report_${dateStr}.pdf`;
    
    console.log('📄 [PDF GENERATION] Calling Print.printToFileAsync...');
    const { uri } = await Print.printToFileAsync({
      html,
      base64: false,
    });

    if (!uri) {
      throw new Error('PDF generation returned empty URI');
    }

    console.log('✅ PDF generated successfully:', uri);
    console.log('📄 PDF file location:', uri);

    // Save to Downloads folder (Android) or Documents folder (iOS)
    let savedPath = '';
    try {
      if (Platform.OS === 'android') {
        // Android: Try to save to Downloads folder
        // Note: On Android 10+, direct Downloads access requires user permission
        // We'll save to app's document directory first, then copy if possible
        const appDocumentsDir = FileSystem.documentDirectory;
        savedPath = appDocumentsDir + filename;
        
        // Copy file to app documents directory
        await FileSystem.copyAsync({
          from: uri,
          to: savedPath,
        });
        
        console.log('✅ PDF saved to app documents:', savedPath);
        
        // Try to also save to Downloads if possible (may require permissions)
        try {
          const downloadsPath = '/storage/emulated/0/Download/' + filename;
          // Note: This may fail on Android 10+ without proper permissions
          // The sharing dialog is the recommended way to save to Downloads
          await FileSystem.copyAsync({
            from: uri,
            to: downloadsPath,
          });
          console.log('✅ PDF also saved to Downloads:', downloadsPath);
          savedPath = downloadsPath; // Use Downloads path if successful
        } catch (downloadsError) {
          console.log('⚠️ Could not save to Downloads (permission required), saved to app documents instead');
          // savedPath remains as appDocumentsDir
        }
      } else if (Platform.OS === 'ios') {
        // iOS: Save to Documents folder
        const documentsDir = FileSystem.documentDirectory;
        savedPath = documentsDir + filename;
        
        // Copy file to Documents
        await FileSystem.copyAsync({
          from: uri,
          to: savedPath,
        });
        
        console.log('✅ PDF saved to Documents:', savedPath);
      }
    } catch (fileError) {
      console.warn('⚠️ Could not save to specific location, using default location:', fileError);
      savedPath = uri; // Fallback to original location
    }

    // Backend upload disabled - PDF will only be saved locally and shared
    // let uploadResultData: { sequence_number?: number; file_name?: string } | null = null;
    // if (uploadToBackend) {
    //   try {
    //     console.log('📤 Uploading PDF to backend...');
    //     
    //     // Use the original URI (from Print) or saved path - FormData needs file URI
    //     const fileUri = savedPath || uri; // Use saved path if available, otherwise original URI
    //     
    //     // Verify file exists
    //     const fileInfo = await FileSystem.getInfoAsync(fileUri);
    //     if (!fileInfo.exists) {
    //       throw new Error(`PDF file not found at: ${fileUri}`);
    //     }
    //     
    //     console.log(`✅ PDF file found: ${fileUri} (${fileInfo.size || 0} bytes)`);
    //     
    //     // Prepare upload request with file URI for FormData
    //     const uploadRequest: PDFUploadRequest = {
    //       pdf_file: {
    //         uri: fileUri,
    //         name: filename, // e.g., "Activity_Report_2025-10-29.pdf"
    //         type: 'application/pdf'
    //       },
    //       workday_id: dayLogs.workday?.workday_id || 'unknown',
    //       date: dateStr, // YYYY-MM-DD format
    //     };
    //     
    //     // Upload to backend
    //     const uploadResult = await reportsService.uploadPDFReport(uploadRequest);
    //     
    //     if (uploadResult.success) {
    //       console.log('✅ PDF uploaded to backend successfully');
    //       console.log('📁 Backend file path:', uploadResult.data?.file_path);
    //       console.log('📄 File name:', uploadResult.data?.file_name);
    //       console.log('🆔 PDF ID:', uploadResult.data?.pdf_id);
    //       console.log('🔢 Version number:', uploadResult.data?.sequence_number);
    //       console.log('🔗 Download URL:', uploadResult.data?.download_url);
    //       
    //       // Store upload result for return
    //       uploadResultData = {
    //         sequence_number: uploadResult.data?.sequence_number,
    //         file_name: uploadResult.data?.file_name,
    //       };
    //     } else {
    //       console.error('❌ PDF upload failed:', uploadResult.error);
    //       console.log('📄 PDF saved locally instead');
    //     }
    //   } catch (uploadError) {
    //     console.error('❌ Error uploading PDF to backend:', uploadError);
    //     console.log('📄 PDF saved locally instead');
    //   }
    // }

    // Upload PDF to backend
    let uploadSuccess = false;
    try {
      console.log('📤 [PDF UPLOAD] Attempting to upload PDF to backend...');
      
      const formData = new FormData();
      formData.append('pdf_file', {
        uri: savedPath || uri,
        name: filename,
        type: 'application/pdf',
      } as any);
      formData.append('workday_id', dayLogs.workday?.workday_id || '');
      formData.append('date', dateStr);
      
      const uploadResponse = await fetch(`${getActiveBackendUrl()}/reports/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await secureTokenStorage.getItem('access_token')}`,
        },
        body: formData,
      });
      
      if (uploadResponse.ok) {
        const uploadResult = await uploadResponse.json();
        console.log('✅ [PDF UPLOAD] PDF uploaded successfully:', uploadResult.data?.report_id);
        uploadSuccess = true;
      } else {
        console.warn('⚠️ [PDF UPLOAD] Upload failed:', uploadResponse.status, await uploadResponse.text());
      }
    } catch (uploadError) {
      console.error('❌ [PDF UPLOAD] Error uploading PDF:', uploadError);
      // Continue with local save even if upload fails
    }
    
    // Check if sharing is available
    const isAvailable = await Sharing.isAvailableAsync();
    
    if (isAvailable) {
      // Share/save the PDF (use saved path if available, otherwise original uri)
      const fileToShare = savedPath || uri;
      
      console.log('✅ Opening sharing dialog...');
      console.log(`💡 PDF file to share: ${fileToShare}`);
      if (savedPath) {
        console.log(`💡 PDF saved to: ${savedPath}`);
      }
      
      // Open sharing dialog (returns when user closes it)
      try {
        await Sharing.shareAsync(fileToShare, {
          mimeType: 'application/pdf',
          dialogTitle: `Save Activity Report - ${dateStr}`,
          UTI: 'com.adobe.pdf',
        });
        console.log('✅ Sharing dialog closed');
      } catch (shareError) {
        console.warn('⚠️ Error with sharing dialog:', shareError);
        // Continue anyway - PDF is still saved
      }
    } else {
      console.log('📄 PDF saved to:', savedPath || uri);
      console.warn('⚠️ Sharing not available on this platform');
    }
    
    console.log('📄 [PDF GENERATION] ============================================');
    console.log('✅ [PDF GENERATION] PDF generation completed successfully');
    
    // Return file info with upload status
    return {
      savedPath: savedPath || uri,
      sharingAvailable: isAvailable,
      uploadedToBackend: uploadSuccess,
    };
  } catch (error: any) {
    console.error('❌ [PDF GENERATION] Error generating PDF report:', error);
    console.error('❌ [PDF GENERATION] Error details:', {
      message: error?.message,
      stack: error?.stack,
      name: error?.name,
    });
    throw error; // Re-throw so caller can handle it
  }
};

/**
 * Check if PDF generation is supported on current platform
 */
export const isPDFSupported = async (): Promise<boolean> => {
  try {
    // Check if Print is available (should work on iOS and Android)
    return typeof Print.printToFileAsync === 'function';
  } catch {
    return false;
  }
};

