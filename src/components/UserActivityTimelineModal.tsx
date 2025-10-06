import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Icon } from '@rneui/themed';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';
import {
  PRIMARY_ORANGE,
  DARK_GRAY,
  MEDIUM_GRAY,
  LIGHT_GRAY,
  WHITE,
  BLACK,
} from '@/constants/colors';
import { DashboardUser, UserActivity } from '@/services/AdminService';

interface UserActivityTimelineModalProps {
  visible: boolean;
  user: DashboardUser | null;
  onClose: () => void;
}

interface TimelineActivity extends UserActivity {
  startHour: number;
  endHour: number;
  startMinute: number;
  endMinute: number;
  durationMinutes: number;
}

interface TooltipData {
  activity: TimelineActivity;
  x: number;
  y: number;
}

const { width: screenWidth } = Dimensions.get('window');

const UserActivityTimelineModal: React.FC<UserActivityTimelineModalProps> = ({
  visible,
  user,
  onClose,
}) => {
  const [timelineActivities, setTimelineActivities] = useState<TimelineActivity[]>([]);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && user) {
      processActivities();
    }
  }, [visible, user]);

  const parseDuration = (durationString: string): number => {
    // Parse duration string like "0m 23s", "1h 30m", "30m", "1h", "45s"
    const parts = durationString.toLowerCase().split(/\s+/);
    let totalMinutes = 0;
    
    parts.forEach(part => {
      // Remove any non-numeric characters except h, m, s
      const cleanPart = part.replace(/[^0-9hms]/g, '');
      
      if (cleanPart.includes('h')) {
        const hours = parseInt(cleanPart.replace('h', ''));
        if (!isNaN(hours)) totalMinutes += hours * 60;
      } else if (cleanPart.includes('m')) {
        const minutes = parseInt(cleanPart.replace('m', ''));
        if (!isNaN(minutes)) totalMinutes += minutes;
      } else if (cleanPart.includes('s')) {
        const seconds = parseInt(cleanPart.replace('s', ''));
        if (!isNaN(seconds)) totalMinutes += seconds / 60;
      }
    });
    
    return Math.round(totalMinutes * 60) / 60; // Return in minutes with decimal precision
  };

  const processActivities = () => {
    if (!user?.activities) {
      setTimelineActivities([]);
      return;
    }

    const processedActivities: TimelineActivity[] = user.activities.map(activity => {
      const startTime = new Date(activity.start_time);
      const endTime = activity.end_time ? new Date(activity.end_time) : new Date();
      
      const startHour = startTime.getHours();
      const startMinute = startTime.getMinutes();
      const endHour = endTime.getHours();
      const endMinute = endTime.getMinutes();
      
      // Parse duration from the activity duration string
      const durationMinutes = parseDuration(activity.duration);
      
      // Debug logging
      console.log(`[Timeline] Activity: ${activity.activity_name}`);
      console.log(`[Timeline] Start Time: ${startTime.toISOString()} (${startHour}:${startMinute})`);
      console.log(`[Timeline] End Time: ${endTime.toISOString()} (${endHour}:${endMinute})`);
      console.log(`[Timeline] Duration String: "${activity.duration}", Parsed Minutes: ${durationMinutes}`);

      return {
        ...activity,
        startHour,
        startMinute,
        endHour,
        endMinute,
        durationMinutes,
      };
    });

    setTimelineActivities(processedActivities);
  };

  const formatTime = (hour: number, minute: number): string => {
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    const displayMinute = minute.toString().padStart(2, '0');
    return `${displayHour}:${displayMinute} ${period}`;
  };

  const formatDurationDisplay = (minutes: number): string => {
    if (minutes < 1) {
      // Show seconds for very short durations
      const seconds = Math.round(minutes * 60);
      return `${seconds}s`;
    } else if (minutes < 60) {
      // Show minutes and seconds
      const mins = Math.floor(minutes);
      const secs = Math.round((minutes - mins) * 60);
      return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    } else {
      // Show hours and minutes
      const hours = Math.floor(minutes / 60);
      const mins = Math.round(minutes % 60);
      return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }
  };

  const getActivityColor = (activityName: string): string => {
    const colors = {
      'Client Call': '#4CAF50',
      'Email Work': '#2196F3',
      'Emergency Task': '#F44336',
      'Meeting': '#9C27B0',
      'Break': '#FF9800',
      'Phone Call': '#607D8B',
      'Assembly': '#795548',
      'Quality Check': '#00BCD4',
      'default': PRIMARY_ORANGE,
    };
    return colors[activityName as keyof typeof colors] || colors.default;
  };

  const TIMELINE_START_HOUR = 8; // 8 AM
  const TIMELINE_END_HOUR = 18; // 6 PM
  const TIMELINE_DURATION_MINUTES = (TIMELINE_END_HOUR - TIMELINE_START_HOUR) * 60; // 600 minutes
  const TIMELINE_WIDTH = screenWidth - horizontalScale(160); // Account for labels and padding

  const getTimelinePosition = (hour: number, minute: number): number => {
    const totalMinutes = hour * 60 + minute;
    const timelineStartMinutes = TIMELINE_START_HOUR * 60; // 480 minutes (8 AM)
    
    // Clamp time within timeline bounds
    const clampedMinutes = Math.max(timelineStartMinutes, Math.min(TIMELINE_END_HOUR * 60, totalMinutes));
    const relativeMinutes = clampedMinutes - timelineStartMinutes;
    
    // Convert to percentage of timeline
    const percentage = relativeMinutes / TIMELINE_DURATION_MINUTES;
    const position = percentage * TIMELINE_WIDTH;
    
    console.log(`[Timeline] Position calc: ${hour}:${minute} -> ${totalMinutes}min -> ${clampedMinutes}min -> ${relativeMinutes}min -> ${(percentage * 100).toFixed(1)}% -> ${position.toFixed(1)}px`);
    
    return position;
  };

  const getActivityWidth = (startHour: number, startMinute: number, endHour: number, endMinute: number): number => {
    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;
    const durationMinutes = Math.max(0.1, endMinutes - startMinutes); // Minimum 0.1 minute (6 seconds)
    
    // Convert duration to timeline width
    const percentage = durationMinutes / TIMELINE_DURATION_MINUTES;
    const width = percentage * TIMELINE_WIDTH;
    
    // For very short activities, ensure minimum visible width
    return Math.max(20, width);
  };

  const renderTimelineActivity = (activity: TimelineActivity, index: number) => {
    const startX = getTimelinePosition(activity.startHour, activity.startMinute);
    const width = getActivityWidth(activity.startHour, activity.startMinute, activity.endHour, activity.endMinute);
    const color = getActivityColor(activity.activity_name);

    return (
      <View key={index} style={styles.timelineRow}>
        <View style={styles.activityLabel}>
          <Text style={styles.activityName} numberOfLines={1}>
            {activity.activity_name}
          </Text>
          <Text style={styles.activityDuration}>
            {activity.duration}
          </Text>
        </View>
        
        <View style={styles.timelineContainer}>
          <TouchableOpacity
            style={[
              styles.activityBar,
              {
                left: startX,
                width: width,
                backgroundColor: color,
              },
            ]}
            onPressIn={(event) => {
              setTooltip({
                activity,
                x: event.nativeEvent.pageX,
                y: event.nativeEvent.pageY,
              });
            }}
            onPressOut={() => setTooltip(null)}
          />
        </View>
      </View>
    );
  };

  const renderTooltip = () => {
    if (!tooltip) return null;

    const { activity, x, y } = tooltip;
    const startTime = formatTime(activity.startHour, activity.startMinute);
    const endTime = formatTime(activity.endHour, activity.endMinute);

    return (
      <View
        style={[
          styles.tooltip,
          {
            left: Math.min(x - 75, screenWidth - 150),
            top: y - 80,
          },
        ]}
      >
        <View style={styles.tooltipContent}>
          <Text style={styles.tooltipTitle}>{activity.activity_name}</Text>
          <Text style={styles.tooltipTime}>
            {startTime} - {endTime}
          </Text>
          <Text style={styles.tooltipDuration}>
            Duration: {Math.round(activity.durationMinutes * 60)}s
          </Text>
          <Text style={styles.tooltipStatus}>
            Status: {activity.status}
          </Text>
        </View>
        <View style={[styles.tooltipArrow, { backgroundColor: getActivityColor(activity.activity_name) }]} />
      </View>
    );
  };

  const renderBarChart = () => {
    if (timelineActivities.length === 0) return null;

    const maxDuration = Math.max(...timelineActivities.map(a => a.durationMinutes * 60)); // Convert to seconds
    const chartHeight = verticalScale(200);
    const chartWidth = screenWidth - horizontalScale(120);
    const barWidth = (chartWidth / timelineActivities.length) - horizontalScale(8);
    const barSpacing = horizontalScale(4);

    return (
      <View style={styles.barChart}>
        {/* Y-axis labels */}
        <View style={styles.yAxis}>
          <Text style={styles.yAxisLabel}>{Math.round(maxDuration)}s</Text>
          <Text style={styles.yAxisLabel}>{Math.round(maxDuration / 2)}s</Text>
          <Text style={styles.yAxisLabel}>0s</Text>
        </View>

        {/* Chart area */}
        <View style={styles.chartArea}>
          {/* Grid lines */}
          <View style={[styles.gridLine, styles.gridLineHorizontal, { top: 0 }]} />
          <View style={[styles.gridLine, styles.gridLineHorizontal, { top: chartHeight / 2 }]} />
          <View style={[styles.gridLine, styles.gridLineHorizontal, { top: chartHeight }]} />

          {/* Bars */}
          <View style={styles.barsContainer}>
            {timelineActivities.map((activity, index) => {
              const durationSeconds = activity.durationMinutes * 60;
              const barHeight = (durationSeconds / maxDuration) * chartHeight;
              const x = index * (barWidth + barSpacing);

              return (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.bar,
                    {
                      left: x,
                      bottom: 0,
                      width: barWidth,
                      height: barHeight,
                      backgroundColor: getActivityColor(activity.activity_name),
                    }
                  ]}
                  onPressIn={(event) => {
                    setTooltip({
                      activity,
                      x: event.nativeEvent.pageX,
                      y: event.nativeEvent.pageY,
                    });
                  }}
                  onPressOut={() => setTooltip(null)}
                  activeOpacity={0.8}
                >
                  {/* Duration label on top of bar */}
                  <Text style={styles.barLabel}>
                    {Math.round(durationSeconds)}s
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* X-axis labels */}
        <View style={styles.xAxis}>
          {timelineActivities.map((activity, index) => (
            <Text 
              key={index} 
              style={[
                styles.xAxisLabel,
                { left: index * (barWidth + barSpacing) + barWidth / 2 - horizontalScale(30) }
              ]}
              numberOfLines={1}
            >
              {activity.activity_name}
            </Text>
          ))}
        </View>
      </View>
    );
  };

  const calculateStats = () => {
    if (timelineActivities.length === 0) {
      return { totalTime: 0, averageDuration: 0, mostCommonActivity: 'None' };
    }

    const totalMinutes = timelineActivities.reduce((sum, activity) => 
      sum + activity.durationMinutes, 0
    );
    
    const averageDuration = totalMinutes / timelineActivities.length; // Keep decimal precision
    
    const activityCounts: { [key: string]: number } = {};
    timelineActivities.forEach(activity => {
      activityCounts[activity.activity_name] = (activityCounts[activity.activity_name] || 0) + 1;
    });
    
    const mostCommonActivity = Object.entries(activityCounts)
      .sort(([,a], [,b]) => b - a)[0]?.[0] || 'None';

    return {
      totalTime: totalMinutes,
      averageDuration,
      mostCommonActivity,
    };
  };

  const stats = calculateStats();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Icon name="close" size={24} color={WHITE} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Activity Timeline</Text>
            <Text style={styles.headerSubtitle}>
              @{user?.username} • {user?.login_ago}
            </Text>
          </View>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{timelineActivities.length}</Text>
            <Text style={styles.statLabel}>Activities</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {formatDurationDisplay(stats.totalTime)}
            </Text>
            <Text style={styles.statLabel}>Total Time</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {formatDurationDisplay(stats.averageDuration)}
            </Text>
            <Text style={styles.statLabel}>Avg Duration</Text>
          </View>
        </View>

        {/* Activity Duration Chart */}
        <View style={styles.chartContainer}>
          <Text style={styles.chartTitle}>Activity Duration Bar Chart</Text>
          <Text style={styles.chartSubtitle}>Time consumed per activity (seconds)</Text>
          
          {timelineActivities.length === 0 ? (
            <View style={styles.emptyState}>
              <Icon name="bar-chart" size={48} color={MEDIUM_GRAY} />
              <Text style={styles.emptyText}>No activities recorded today</Text>
            </View>
          ) : (
            <View style={styles.chartWrapper}>
              {renderBarChart()}
            </View>
          )}
        </View>

        {/* Tooltip */}
        {renderTooltip()}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_GRAY,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRIMARY_ORANGE,
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(16),
    paddingTop: verticalScale(40),
  },
  closeButton: {
    marginRight: horizontalScale(16),
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
  },
  headerSubtitle: {
    fontSize: moderateScale(14),
    color: WHITE,
    opacity: 0.9,
    marginTop: verticalScale(2),
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(16),
    backgroundColor: WHITE,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(8),
    paddingVertical: verticalScale(12),
    marginHorizontal: horizontalScale(4),
  },
  statValue: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: PRIMARY_ORANGE,
  },
  statLabel: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(2),
  },
  chartContainer: {
    flex: 1,
    backgroundColor: WHITE,
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(12),
  },
  chartTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: BLACK,
    marginBottom: verticalScale(4),
  },
  chartSubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(16),
  },
  chartWrapper: {
    backgroundColor: '#F8F9FA',
    borderRadius: moderateScale(8),
    padding: horizontalScale(16),
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  barChart: {
    position: 'relative',
    height: verticalScale(250),
  },
  yAxis: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: verticalScale(200),
    justifyContent: 'space-between',
    paddingVertical: verticalScale(10),
  },
  yAxisLabel: {
    fontSize: moderateScale(10),
    color: DARK_GRAY,
    textAlign: 'right',
  },
  chartArea: {
    position: 'absolute',
    left: horizontalScale(40),
    top: 0,
    right: 0,
    height: verticalScale(200),
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: MEDIUM_GRAY,
  },
  gridLineHorizontal: {
    backgroundColor: '#E9ECEF', // Lighter for horizontal reference lines
  },
  barsContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    height: verticalScale(200),
  },
  bar: {
    position: 'absolute',
    borderRadius: moderateScale(4),
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: verticalScale(4),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  barLabel: {
    fontSize: moderateScale(10),
    color: WHITE,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  xAxis: {
    position: 'absolute',
    left: horizontalScale(40),
    right: 0,
    bottom: 0,
    height: verticalScale(40),
    flexDirection: 'row',
  },
  xAxisLabel: {
    position: 'absolute',
    fontSize: moderateScale(10),
    color: DARK_GRAY,
    textAlign: 'center',
    width: horizontalScale(60),
    top: verticalScale(10),
  },
  timelineWrapper: {
    position: 'relative',
    minHeight: verticalScale(400),
    paddingHorizontal: horizontalScale(20),
    paddingVertical: verticalScale(20),
  },
  timelineAxis: {
    position: 'relative',
    height: verticalScale(30),
    marginBottom: verticalScale(10),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  timeMarkerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: verticalScale(30),
  },
  activitiesContainer: {
    position: 'relative',
    minHeight: verticalScale(300),
  },
  timeMarker: {
    position: 'absolute',
    top: 0,
    width: 1,
    height: verticalScale(30),
    backgroundColor: MEDIUM_GRAY,
  },
  timeMarkerText: {
    position: 'absolute',
    top: verticalScale(35),
    left: -horizontalScale(15),
    fontSize: moderateScale(10),
    color: MEDIUM_GRAY,
    backgroundColor: WHITE,
    paddingHorizontal: horizontalScale(4),
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(12),
    height: verticalScale(32),
  },
  activityLabel: {
    width: horizontalScale(120),
    marginRight: horizontalScale(16),
  },
  activityName: {
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    color: BLACK,
  },
  activityDuration: {
    fontSize: moderateScale(10),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(2),
  },
  timelineContainer: {
    flex: 1,
    position: 'relative',
    height: verticalScale(24),
    backgroundColor: '#F8F9FA',
    borderRadius: moderateScale(4),
    borderWidth: 1,
    borderColor: '#E9ECEF',
  },
  activityBar: {
    position: 'absolute',
    height: verticalScale(24),
    borderRadius: moderateScale(4),
    top: 0,
  },
  tooltip: {
    position: 'absolute',
    zIndex: 1000,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    borderRadius: moderateScale(8),
    padding: horizontalScale(12),
    minWidth: 150,
  },
  tooltipContent: {
    alignItems: 'center',
  },
  tooltipTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: WHITE,
    textAlign: 'center',
  },
  tooltipTime: {
    fontSize: moderateScale(12),
    color: WHITE,
    marginTop: verticalScale(4),
  },
  tooltipDuration: {
    fontSize: moderateScale(12),
    color: WHITE,
    marginTop: verticalScale(2),
  },
  tooltipStatus: {
    fontSize: moderateScale(12),
    color: WHITE,
    marginTop: verticalScale(2),
  },
  tooltipArrow: {
    position: 'absolute',
    bottom: -6,
    left: '50%',
    marginLeft: -6,
    width: 12,
    height: 12,
    transform: [{ rotate: '45deg' }],
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(60),
  },
  emptyText: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(16),
    textAlign: 'center',
  },
});

export default UserActivityTimelineModal;
