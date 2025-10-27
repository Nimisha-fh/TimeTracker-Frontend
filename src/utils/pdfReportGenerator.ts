/**
 * PDF Report Generator
 * Generates comprehensive activity analysis reports with charts and statistics
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { DayLogsResponse } from '@/services/ActivityLogs';
import { formatDuration, epochToBerlinTimeWithSeconds, epochToBerlinDate } from './timeUtils';
import {
  calculateBufferTime,
  calculateActivityStats,
  getActivityRankings,
  getTopActivities,
  calculateStatisticalAnalysis,
  generateInsights,
  BufferTimeAnalysis,
  ActivityStats,
  StatisticalAnalysis,
  TopActivities,
} from './analyticsUtils';

interface PDFReportOptions {
  dayLogs: DayLogsResponse;
  getActivityName: (type: string) => string;
  username?: string;
}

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
  username?: string
): string => {
  const date = dayLogs.date;
  const workday = dayLogs.workday;
  
  const workdayTotalSeconds = workday?.end_ts && workday?.start_ts
    ? Math.floor((workday.end_ts - workday.start_ts) / 1000)
    : 0;

  const totalActivitySeconds = stats.reduce((sum, s) => sum + s.totalSeconds, 0);
  const totalPhotoCount = dayLogs.activities?.reduce((sum, a) => sum + (a.photos?.length || 0), 0) || 0;
  
  // Calculate productivity score (0-100)
  const productivityScore = bufferAnalysis
    ? Math.min(100, Math.max(0, bufferAnalysis.activePercentage))
    : 0;

  const rankings = getActivityRankings(stats);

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
      font-size: 11pt;
      line-height: 1.6;
      color: #333;
      padding: 20px;
      background: #fff;
    }
    
    .header {
      text-align: center;
      padding: 30px 0;
      border-bottom: 3px solid #FF6B35;
      margin-bottom: 30px;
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
      margin-bottom: 30px;
      page-break-inside: avoid;
    }
    
    .section-title {
      font-size: 18pt;
      font-weight: bold;
      color: #FF6B35;
      border-bottom: 2px solid #FF6B35;
      padding-bottom: 8px;
      margin-bottom: 15px;
    }
    
    .section-subtitle {
      font-size: 12pt;
      color: #666;
      margin-bottom: 15px;
    }
    
    .executive-summary {
      background: linear-gradient(135deg, #FF6B35 0%, #FFA500 100%);
      color: white;
      padding: 25px;
      border-radius: 10px;
      margin-bottom: 30px;
    }
    
    .executive-summary h2 {
      font-size: 20pt;
      margin-bottom: 15px;
    }
    
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 15px;
      margin-top: 15px;
    }
    
    .summary-card {
      background: rgba(255, 255, 255, 0.2);
      padding: 15px;
      border-radius: 8px;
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
      gap: 15px;
      margin-bottom: 20px;
    }
    
    .info-card {
      background: #f8f9fa;
      border-left: 4px solid #FF6B35;
      padding: 15px;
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
      border-radius: 8px;
      padding: 15px;
      margin: 12px 0;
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
        <span class="value">${totalPhotoCount}</span>
        <span class="label">Photos Captured</span>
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
        <div class="label">Activity Gaps Detected</div>
        <div class="value">${bufferAnalysis.gaps.length} gaps</div>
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

  <div class="page-break"></div>

  <!-- Statistical Analysis -->
  ${statisticalAnalysis ? `
  <div class="section">
    <div class="section-title">📊 Statistical Analysis</div>
    <div class="section-subtitle">Mathematical insights into activity patterns</div>
    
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
    </table>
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

  <!-- Detailed Activity Log -->
  <div class="section">
    <div class="section-title">📝 Detailed Activity Log</div>
    <div class="section-subtitle">Complete chronological breakdown of all activities</div>
    
    ${dayLogs.activities && dayLogs.activities.length > 0 ? dayLogs.activities.map((activity, idx) => {
      const duration = activity.end_ts ? Math.floor((activity.end_ts - activity.start_ts) / 1000) : 0;
      return `
        <div class="activity-item">
          <div class="activity-header">
            <div>
              <div class="activity-name">#${idx + 1} ${activity.name || getActivityName(activity.type)}</div>
              <div class="activity-details">
                ${epochToBerlinTimeWithSeconds(activity.start_ts)} - ${activity.end_ts ? epochToBerlinTimeWithSeconds(activity.end_ts) : 'Ongoing'}
              </div>
            </div>
            <div class="activity-duration">${formatDuration(duration)}</div>
          </div>
          ${activity.reason ? `<div class="activity-reason">💬 Reason: ${activity.reason}</div>` : ''}
          ${activity.photos && activity.photos.length > 0 ? `<div class="photo-count">📸 ${activity.photos.length} photo${activity.photos.length > 1 ? 's' : ''} captured</div>` : ''}
        </div>
      `;
    }).join('') : '<p>No activities recorded for this day.</p>'}
  </div>

  <!-- Insights & Recommendations -->
  ${insights.length > 0 ? `
  <div class="section">
    <div class="section-title">💡 Insights & Recommendations</div>
    <div class="section-subtitle">Data-driven suggestions for workflow optimization</div>
    
    ${insights.map(insight => {
      const isSuccess = insight.startsWith('✅');
      const isWarning = insight.startsWith('⚠️');
      return `
        <div class="insight-box ${isSuccess ? 'success' : isWarning ? 'warning' : ''}">
          ${insight}
        </div>
      `;
    }).join('')}
  </div>
  ` : ''}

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
 */
export const generateActivityPDFReport = async (options: PDFReportOptions): Promise<void> => {
  try {
    const { dayLogs, getActivityName, username } = options;

    // Calculate all analytics
    const bufferAnalysis = calculateBufferTime(dayLogs, getActivityName);
    const stats = calculateActivityStats(dayLogs, getActivityName);
    const topActivities = getTopActivities(stats);
    const statisticalAnalysis = calculateStatisticalAnalysis(dayLogs, getActivityName);
    const insights = generateInsights(bufferAnalysis, stats, topActivities, statisticalAnalysis);

    // Generate HTML
    const html = generateReportHTML(
      dayLogs,
      bufferAnalysis,
      stats,
      topActivities,
      statisticalAnalysis,
      insights,
      getActivityName,
      username
    );

    // Generate PDF
    const { uri } = await Print.printToFileAsync({
      html,
      base64: false,
    });

    console.log('✅ PDF generated successfully:', uri);

    // Check if sharing is available
    const isAvailable = await Sharing.isAvailableAsync();
    
    if (isAvailable) {
      // Share/save the PDF
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Activity Report - ${dayLogs.date}`,
        UTI: 'com.adobe.pdf',
      });
    } else {
      console.log('📄 PDF saved to:', uri);
      alert(`PDF saved successfully!\n\nLocation: ${uri}`);
    }
  } catch (error) {
    console.error('❌ Error generating PDF report:', error);
    throw error;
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

