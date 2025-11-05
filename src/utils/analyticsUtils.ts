/**
 * Analytics Utility Functions
 * Provides comprehensive analytics calculations for activity data
 */

import { DayLogsResponse } from '@/services/ActivityLogs';
import { formatDuration } from './timeUtils';

export interface ActivityGap {
  startTime: number;
  endTime: number;
  durationSeconds: number;
  afterActivity: string;
  beforeActivity: string;
}

export interface BufferTimeAnalysis {
  totalBufferSeconds: number;
  bufferPercentage: number;
  activePercentage: number;
  gaps: ActivityGap[];
  preWorkIdleSeconds: number;
  interActivityIdleSeconds: number;
  postWorkIdleSeconds: number;
}

export interface BufferTime {
  buffer_id: string;
  workday_id: string;
  start_ts: number;
  end_ts: number;
  duration_seconds: number;
  buffer_type: 'start_of_day' | 'between_activities' | 'end_of_day';
  reason?: string;
  created_at: string;
}

export interface EnhancedWorkdaySummary {
  workday_id: string;
  start_time: string;
  end_time: string;
  total_duration_seconds: number;
  activities: any[];
  buffer_times: BufferTime[];
  totals: {
    total_work_time: number;
    total_buffer_time: number;
    work_percentage: number;
    buffer_percentage: number;
  };
}

export interface ActivityStats {
  name: string;
  type: string;
  count: number;
  totalSeconds: number;
  avgSeconds: number;
  minSeconds: number;
  maxSeconds: number;
  stdDev: number;
  consistency: number; // Lower is more consistent
  percentage: number;
}

export interface ActivityRanking {
  byDuration: ActivityStats[];
  byFrequency: ActivityStats[];
}

export interface StatisticalAnalysis {
  mean: number;
  median: number;
  mode: string;
  standardDeviation: number;
  variance: number;
  range: { min: number; max: number };
  totalActivities: number;
  totalDuration: number;
  covariance?: number; // NEW: Covariance between duration and frequency
  correlation?: number; // NEW: Correlation coefficient
}

export interface TopActivities {
  mostFrequent: { name: string; count: number };
  mostTimeConsuming: { name: string; totalSeconds: number; percentage: number };
  leastFrequent: { name: string; count: number };
  leastTimeConsuming: { name: string; totalSeconds: number; percentage: number };
  mostConsistent: { name: string; consistency: number };
  leastConsistent: { name: string; consistency: number };
}

/**
 * Helper to calculate activity duration with auto-start correction
 */
const calculateActivityDuration = (activity: any): number => {
  // Priority 1: If we have both start_ts and end_ts, calculate from timestamps
  if (activity.start_ts && activity.end_ts) {
    const baseDuration = Math.floor((activity.end_ts - activity.start_ts) / 1000);
    
    // Check if this is an auto-start activity (1-3 hours behind current time)
    const currentTime = Date.now();
    const timeDiff = currentTime - activity.start_ts;
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    const isAutoStart = hoursDiff > 1 && hoursDiff < 3;
    
    if (isAutoStart) {
      return Math.max(0, baseDuration - 7200); // Subtract 2 hours (7200 seconds)
    }
    
    return baseDuration;
  }
  
  // Priority 2: Use duration_seconds if available
  if (activity.duration_seconds && activity.duration_seconds > 0) {
    return activity.duration_seconds;
  }
  
  // Priority 3: For ongoing activities without end_ts
  if (!activity.end_ts && activity.start_ts) {
    return activity.duration_seconds || 0;
  }
  
  return 0;
};

/**
 * Calculate enhanced buffer time analysis with backend-provided buffer times
 * This function works with the new Phase 2+ API response format
 */
export function calculateEnhancedBufferTime(
  summary: EnhancedWorkdaySummary | any,
  getActivityName: (type: string) => string,
  dayLogs?: { activities?: any[]; workday?: { start_ts?: number; end_ts?: number | null; total_duration_seconds?: number } | null } | null
): BufferTimeAnalysis | null {
  if (!summary.buffer_times || summary.buffer_times.length === 0) {
    return null;
  }

  // Calculate total buffer time from buffer_times array
  const totalBufferSeconds = summary.buffer_times.reduce(
    (total: number, buffer: BufferTime) => total + buffer.duration_seconds,
    0
  );

  // Get total duration from summary, workday, or calculate from buffer_times and activities
  let totalDurationSeconds = summary.total_duration_seconds || dayLogs?.workday?.total_duration_seconds;
  
  // If still not available, calculate from workday timestamps
  if (!totalDurationSeconds && dayLogs?.workday?.start_ts && dayLogs?.workday?.end_ts) {
    totalDurationSeconds = Math.floor((dayLogs.workday.end_ts - dayLogs.workday.start_ts) / 1000);
  }

  // If not available, try to calculate from buffer_times and activities
  if (!totalDurationSeconds && dayLogs?.activities && dayLogs.activities.length > 0) {
    const totalWorkSeconds = dayLogs.activities.reduce(
      (total: number, activity: any) => total + (activity.duration_seconds || 0),
      0
    );
    totalDurationSeconds = totalWorkSeconds + totalBufferSeconds;
  }

  // Calculate total work time from activities (most accurate)
  let totalWorkSeconds = 0;
  if (dayLogs?.activities && dayLogs.activities.length > 0) {
    totalWorkSeconds = dayLogs.activities.reduce(
      (total: number, activity: any) => total + (activity.duration_seconds || 0),
      0
    );
  } else if (summary.activities && summary.activities.length > 0) {
    totalWorkSeconds = summary.activities.reduce(
      (total: number, activity: any) => total + (activity.duration_seconds || 0),
      0
    );
  } else {
    // Fallback: assume work time = total duration - buffer time
    totalWorkSeconds = Math.max(0, (totalDurationSeconds || 0) - totalBufferSeconds);
  }

  const bufferPercentage = totalDurationSeconds > 0 
    ? (totalBufferSeconds / totalDurationSeconds) * 100 
    : 0;
  
  const activePercentage = totalDurationSeconds > 0 
    ? (totalWorkSeconds / totalDurationSeconds) * 100 
    : 0;

  // Convert buffer times to gaps format for compatibility
  const gaps: ActivityGap[] = summary.buffer_times
    .filter(buffer => buffer.buffer_type === 'between_activities')
    .map(buffer => ({
      startTime: buffer.start_ts,
      endTime: buffer.end_ts,
      durationSeconds: buffer.duration_seconds,
      afterActivity: 'Previous Activity',
      beforeActivity: 'Next Activity'
    }));

  const preWorkIdleSeconds = summary.buffer_times
    .filter(buffer => buffer.buffer_type === 'start_of_day')
    .reduce((total, buffer) => total + buffer.duration_seconds, 0);

  const interActivityIdleSeconds = summary.buffer_times
    .filter(buffer => buffer.buffer_type === 'between_activities')
    .reduce((total, buffer) => total + buffer.duration_seconds, 0);

  const postWorkIdleSeconds = summary.buffer_times
    .filter(buffer => buffer.buffer_type === 'end_of_day')
    .reduce((total, buffer) => total + buffer.duration_seconds, 0);

  return {
    totalBufferSeconds,
    bufferPercentage,
    activePercentage,
    gaps,
    preWorkIdleSeconds,
    interActivityIdleSeconds,
    postWorkIdleSeconds
  };
}

/**
 * Calculate buffer time and activity gaps (legacy function for Phase 1)
 */
export const calculateBufferTime = (
  dayLogs: DayLogsResponse | null,
  getActivityName: (type: string) => string
): BufferTimeAnalysis | null => {
  if (!dayLogs?.workday || !dayLogs.workday.end_ts) {
    return null;
  }

  const workdayStartTs = dayLogs.workday.start_ts;
  const workdayEndTs = dayLogs.workday.end_ts;
  const totalWorkdaySeconds = Math.floor((workdayEndTs - workdayStartTs) / 1000);

  // Calculate total activity time
  const totalActivitySeconds = dayLogs.activities?.reduce((total, activity) => {
    return total + calculateActivityDuration(activity);
  }, 0) || 0;

  const totalBufferSeconds = Math.max(0, totalWorkdaySeconds - totalActivitySeconds);
  const bufferPercentage = totalWorkdaySeconds > 0 ? (totalBufferSeconds / totalWorkdaySeconds) * 100 : 0;
  const activePercentage = 100 - bufferPercentage;

  // Find activity gaps
  const gaps: ActivityGap[] = [];
  let preWorkIdleSeconds = 0;
  let interActivityIdleSeconds = 0;
  let postWorkIdleSeconds = 0;

  if (!dayLogs.activities || dayLogs.activities.length === 0) {
    // If no activities, entire workday is buffer time
    return {
      totalBufferSeconds,
      bufferPercentage,
      activePercentage,
      gaps: [],
      preWorkIdleSeconds: totalBufferSeconds,
      interActivityIdleSeconds: 0,
      postWorkIdleSeconds: 0,
    };
  }

  const sortedActivities = [...dayLogs.activities]
    .filter(a => a.start_ts && a.end_ts)
    .sort((a, b) => a.start_ts - b.start_ts);

  if (sortedActivities.length === 0) {
    return {
      totalBufferSeconds,
      bufferPercentage,
      activePercentage,
      gaps: [],
      preWorkIdleSeconds: totalBufferSeconds,
      interActivityIdleSeconds: 0,
      postWorkIdleSeconds: 0,
    };
  }

  // Gap between workday start and first activity
  const firstActivity = sortedActivities[0];
  if (firstActivity.start_ts > workdayStartTs) {
    const gapDuration = Math.floor((firstActivity.start_ts - workdayStartTs) / 1000);
    if (gapDuration > 0) { // Count all gaps, even small ones
      preWorkIdleSeconds = gapDuration;
      if (gapDuration > 60) { // Only add to gaps list if > 1 minute (for UI display)
        gaps.push({
          startTime: workdayStartTs,
          endTime: firstActivity.start_ts,
          durationSeconds: gapDuration,
          afterActivity: 'Workday Start',
          beforeActivity: firstActivity.name || getActivityName(firstActivity.type),
        });
      }
    }
  }

  // Gaps between activities
  for (let i = 0; i < sortedActivities.length - 1; i++) {
    const currentActivity = sortedActivities[i];
    const nextActivity = sortedActivities[i + 1];

    if (currentActivity.end_ts && nextActivity.start_ts > currentActivity.end_ts) {
      const gapDuration = Math.floor((nextActivity.start_ts - currentActivity.end_ts) / 1000);
      if (gapDuration > 0) { // Count all gaps, even small ones
        interActivityIdleSeconds += gapDuration;
        if (gapDuration > 60) { // Only add to gaps list if > 1 minute (for UI display)
          gaps.push({
            startTime: currentActivity.end_ts,
            endTime: nextActivity.start_ts,
            durationSeconds: gapDuration,
            afterActivity: currentActivity.name || getActivityName(currentActivity.type),
            beforeActivity: nextActivity.name || getActivityName(nextActivity.type),
          });
        }
      }
    }
  }

  // Gap between last activity and workday end
  const lastActivity = sortedActivities[sortedActivities.length - 1];
  
  // Check if backend has auto-linked (last activity end_ts === workday end_ts)
  const isAutoLinked = lastActivity.end_ts && Math.abs(lastActivity.end_ts - workdayEndTs) < 1000; // Within 1 second
  
  if (isAutoLinked) {
    // Backend has auto-linked - calculate buffer from total difference
    // This is a workaround until backend fixes the auto-linking issue
    const calculatedBuffer = totalBufferSeconds - preWorkIdleSeconds - interActivityIdleSeconds;
    
    if (calculatedBuffer > 0) { // Count all buffer time, even small amounts
      // Estimate end-of-day buffer (remaining buffer after accounting for other buffers)
      // We can't know the exact timestamp, but we can show the buffer time
      postWorkIdleSeconds = Math.max(0, calculatedBuffer);
      
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('⚠️ [BUFFER DEBUG] Backend auto-linking detected (last activity end_ts = workday end_ts). ' +
          `Estimated end-of-day buffer: ${postWorkIdleSeconds} seconds. ` +
          'This is approximate until backend fixes auto-linking.');
      }
      
      // Only add to gaps list if > 1 minute (for UI display)
      if (calculatedBuffer > 60) {
        const estimatedLastActivityEnd = workdayEndTs - (postWorkIdleSeconds * 1000);
        gaps.push({
          startTime: estimatedLastActivityEnd,
          endTime: workdayEndTs,
          durationSeconds: postWorkIdleSeconds,
          afterActivity: `${lastActivity.name || getActivityName(lastActivity.type)} (estimated)`,
          beforeActivity: 'Workday End',
        });
      }
    }
  } else if (lastActivity.end_ts && workdayEndTs > lastActivity.end_ts) {
    // Normal case: backend didn't auto-link, use actual timestamps
    const gapDuration = Math.floor((workdayEndTs - lastActivity.end_ts) / 1000);
    if (gapDuration > 0) { // Count all gaps, even small ones
      postWorkIdleSeconds = gapDuration;
      if (gapDuration > 60) { // Only add to gaps list if > 1 minute (for UI display)
        gaps.push({
          startTime: lastActivity.end_ts,
          endTime: workdayEndTs,
          durationSeconds: gapDuration,
          afterActivity: lastActivity.name || getActivityName(lastActivity.type),
          beforeActivity: 'Workday End',
        });
      }
    }
  }

  return {
    totalBufferSeconds,
    bufferPercentage,
    activePercentage,
    gaps,
    preWorkIdleSeconds,
    interActivityIdleSeconds,
    postWorkIdleSeconds,
  };
};

/**
 * Calculate detailed statistics for each activity type
 */
export const calculateActivityStats = (
  dayLogs: DayLogsResponse | null,
  getActivityName: (type: string) => string
): ActivityStats[] => {
  if (!dayLogs?.activities || dayLogs.activities.length === 0) {
    return [];
  }

  // Group activities by type
  const grouped: { [key: string]: { name: string; type: string; durations: number[] } } = {};

  dayLogs.activities.forEach((activity) => {
    const name = activity.name || getActivityName(activity.type);
    const duration = calculateActivityDuration(activity);

    if (!grouped[name]) {
      grouped[name] = {
        name,
        type: activity.type,
        durations: [],
      };
    }
    grouped[name].durations.push(duration);
  });

  // Calculate total for percentages
  const totalSeconds = dayLogs.activities.reduce((sum, activity) => {
    return sum + calculateActivityDuration(activity);
  }, 0);

  // Calculate statistics for each activity
  const stats: ActivityStats[] = Object.values(grouped).map((group) => {
    const durations = group.durations;
    const count = durations.length;
    const total = durations.reduce((sum, d) => sum + d, 0);
    const avg = total / count;
    const min = Math.min(...durations);
    const max = Math.max(...durations);

    // Calculate variance and standard deviation
    const variance = durations.reduce((sum, d) => sum + Math.pow(d - avg, 2), 0) / count;
    const stdDev = Math.sqrt(variance);

    // Consistency: coefficient of variation (lower is more consistent)
    const consistency = avg > 0 ? stdDev / avg : 0;

    const percentage = totalSeconds > 0 ? (total / totalSeconds) * 100 : 0;

    return {
      name: group.name,
      type: group.type,
      count,
      totalSeconds: total,
      avgSeconds: avg,
      minSeconds: min,
      maxSeconds: max,
      stdDev,
      consistency,
      percentage,
    };
  });

  return stats;
};

/**
 * Get activity rankings by duration and frequency
 */
export const getActivityRankings = (stats: ActivityStats[]): ActivityRanking => {
  const byDuration = [...stats].sort((a, b) => b.totalSeconds - a.totalSeconds);
  const byFrequency = [...stats].sort((a, b) => b.count - a.count);

  return {
    byDuration,
    byFrequency,
  };
};

/**
 * Get top and bottom performing activities
 */
export const getTopActivities = (stats: ActivityStats[]): TopActivities | null => {
  if (stats.length === 0) {
    return null;
  }

  const byDuration = [...stats].sort((a, b) => b.totalSeconds - a.totalSeconds);
  const byFrequency = [...stats].sort((a, b) => b.count - a.count);
  const byConsistency = [...stats].sort((a, b) => a.consistency - b.consistency);

  return {
    mostFrequent: {
      name: byFrequency[0].name,
      count: byFrequency[0].count,
    },
    mostTimeConsuming: {
      name: byDuration[0].name,
      totalSeconds: byDuration[0].totalSeconds,
      percentage: byDuration[0].percentage,
    },
    leastFrequent: {
      name: byFrequency[byFrequency.length - 1].name,
      count: byFrequency[byFrequency.length - 1].count,
    },
    leastTimeConsuming: {
      name: byDuration[byDuration.length - 1].name,
      totalSeconds: byDuration[byDuration.length - 1].totalSeconds,
      percentage: byDuration[byDuration.length - 1].percentage,
    },
    mostConsistent: {
      name: byConsistency[0].name,
      consistency: byConsistency[0].consistency,
    },
    leastConsistent: {
      name: byConsistency[byConsistency.length - 1].name,
      consistency: byConsistency[byConsistency.length - 1].consistency,
    },
  };
};

/**
 * Calculate statistical analysis (mean, median, mode, etc.)
 */
export const calculateStatisticalAnalysis = (
  dayLogs: DayLogsResponse | null,
  getActivityName: (type: string) => string
): StatisticalAnalysis | null => {
  if (!dayLogs?.activities || dayLogs.activities.length === 0) {
    return null;
  }

  const durations = dayLogs.activities.map((activity) => calculateActivityDuration(activity));
  const totalDuration = durations.reduce((sum, d) => sum + d, 0);
  const count = durations.length;

  // Mean
  const mean = totalDuration / count;

  // Median
  const sortedDurations = [...durations].sort((a, b) => a - b);
  const median =
    count % 2 === 0
      ? (sortedDurations[count / 2 - 1] + sortedDurations[count / 2]) / 2
      : sortedDurations[Math.floor(count / 2)];

  // Mode (most common duration - group by activity type)
  const activityCounts: { [key: string]: number } = {};
  dayLogs.activities.forEach((activity) => {
    const name = activity.name || getActivityName(activity.type);
    activityCounts[name] = (activityCounts[name] || 0) + 1;
  });
  const mode = Object.entries(activityCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || 'None';

  // Variance and Standard Deviation
  const variance = durations.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / count;
  const standardDeviation = Math.sqrt(variance);

  // Range
  const range = {
    min: Math.min(...durations),
    max: Math.max(...durations),
  };

  // Calculate Covariance and Correlation (duration vs frequency)
  // Group activities by type to get frequency and average duration
  const activityStatsMap: { [key: string]: { durations: number[]; count: number } } = {};
  dayLogs.activities.forEach((activity) => {
    const name = activity.name || getActivityName(activity.type);
    const duration = calculateActivityDuration(activity);
    if (!activityStatsMap[name]) {
      activityStatsMap[name] = { durations: [], count: 0 };
    }
    activityStatsMap[name].durations.push(duration);
    activityStatsMap[name].count++;
  });

  // Calculate frequency and average duration for each activity type
  const activityTypes = Object.keys(activityStatsMap);
  if (activityTypes.length > 1) {
    const frequencies = activityTypes.map(name => activityStatsMap[name].count);
    const avgDurations = activityTypes.map(name => {
      const durations = activityStatsMap[name].durations;
      return durations.reduce((sum, d) => sum + d, 0) / durations.length;
    });

    // Calculate means
    const meanFrequency = frequencies.reduce((sum, f) => sum + f, 0) / frequencies.length;
    const meanAvgDuration = avgDurations.reduce((sum, d) => sum + d, 0) / avgDurations.length;

    // Calculate Covariance: Cov(X,Y) = E[(X - E[X])(Y - E[Y])]
    let covariance = 0;
    for (let i = 0; i < activityTypes.length; i++) {
      covariance += (frequencies[i] - meanFrequency) * (avgDurations[i] - meanAvgDuration);
    }
    covariance = covariance / activityTypes.length;

    // Calculate Correlation: Corr(X,Y) = Cov(X,Y) / (σX * σY)
    // Standard deviations
    const frequencyVariance = frequencies.reduce((sum, f) => sum + Math.pow(f - meanFrequency, 2), 0) / frequencies.length;
    const durationVariance = avgDurations.reduce((sum, d) => sum + Math.pow(d - meanAvgDuration, 2), 0) / avgDurations.length;
    const frequencyStdDev = Math.sqrt(frequencyVariance);
    const durationStdDev = Math.sqrt(durationVariance);

    // Correlation coefficient
    const correlation = (frequencyStdDev > 0 && durationStdDev > 0)
      ? covariance / (frequencyStdDev * durationStdDev)
      : 0;

    return {
      mean,
      median,
      mode,
      standardDeviation,
      variance,
      range,
      totalActivities: count,
      totalDuration,
      covariance: Number.isFinite(covariance) ? covariance : 0,
      correlation: Number.isFinite(correlation) ? correlation : 0,
    };
  }

  return {
    mean,
    median,
    mode,
    standardDeviation,
    variance,
    range,
    totalActivities: count,
    totalDuration,
    covariance: 0, // Not enough data points
    correlation: 0, // Not enough data points
  };
};

/**
 * Generate insights and recommendations based on analytics
 */
export const generateInsights = (
  bufferAnalysis: BufferTimeAnalysis | null,
  stats: ActivityStats[],
  topActivities: TopActivities | null,
  statisticalAnalysis: StatisticalAnalysis | null
): string[] => {
  const insights: string[] = [];

  if (!bufferAnalysis || !topActivities || !statisticalAnalysis) {
    return insights;
  }

  // Buffer time insights
  if (bufferAnalysis.bufferPercentage > 30) {
    insights.push(
      `⚠️ High buffer time (${bufferAnalysis.bufferPercentage.toFixed(1)}%) detected. Industry average is 15-20%. Consider reviewing workflow efficiency.`
    );
  } else if (bufferAnalysis.bufferPercentage < 10) {
    insights.push(
      `✅ Excellent activity coverage (${bufferAnalysis.activePercentage.toFixed(1)}%). Very efficient time utilization.`
    );
  } else {
    insights.push(
      `✅ Good activity coverage (${bufferAnalysis.activePercentage.toFixed(1)}%). Within optimal range.`
    );
  }

  // Activity gaps insights
  if (bufferAnalysis.gaps.length > 5) {
    insights.push(
      `⚠️ ${bufferAnalysis.gaps.length} activity gaps detected. Consider consolidating activities to reduce context switching.`
    );
  }

  // Most time-consuming activity insight
  if (topActivities.mostTimeConsuming.percentage > 50) {
    insights.push(
      `📊 ${topActivities.mostTimeConsuming.name} dominates your time (${topActivities.mostTimeConsuming.percentage.toFixed(1)}%). Ensure this aligns with priorities.`
    );
  }

  // Consistency insights
  const inconsistentActivities = stats.filter((s) => s.consistency > 0.5 && s.count > 2);
  if (inconsistentActivities.length > 0) {
    insights.push(
      `⚠️ Inconsistent durations detected in: ${inconsistentActivities.map((a) => a.name).join(', ')}. Consider standardizing processes.`
    );
  }

  // Frequency insights
  if (topActivities.mostFrequent.count > statisticalAnalysis.totalActivities * 0.4) {
    insights.push(
      `🔄 ${topActivities.mostFrequent.name} is performed very frequently (${topActivities.mostFrequent.count} times). Consider automating or optimizing.`
    );
  }

  // Positive insights
  const veryConsistentActivities = stats.filter((s) => s.consistency < 0.2 && s.count > 2);
  if (veryConsistentActivities.length > 0) {
    insights.push(
      `✅ Highly consistent performance in: ${veryConsistentActivities.map((a) => a.name).join(', ')}.`
    );
  }

  return insights;
};

