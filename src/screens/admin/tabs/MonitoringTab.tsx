import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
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
import { getAdminService, DashboardUser, SystemOverview, ActiveUsersResponse } from '@/services/AdminService';
import { formatDuration } from '@/utils/timeUtils';
import UserActivityTimelineModal from '@/components/UserActivityTimelineModal';

interface MonitoringTabProps {
  navigation: any;
}

const MonitoringTab: React.FC<MonitoringTabProps> = ({ navigation }) => {
  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [users, setUsers] = useState<DashboardUser[]>([]);
  const [currentlyActiveCount, setCurrentlyActiveCount] = useState(0);
  const [recentlyLoggedInCount, setRecentlyLoggedInCount] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [isEmpty, setIsEmpty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [selectedUser, setSelectedUser] = useState<DashboardUser | null>(null);
  const [showTimelineModal, setShowTimelineModal] = useState(false);

  useEffect(() => {
    loadData();
    
    // Auto-refresh every 60 seconds (optimized for recent users)
    const interval = setInterval(loadData, 60000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const adminService = getAdminService();
      const [overviewResponse, activeUsersResponse] = await Promise.all([
        adminService.getDashboardSystemOverview(),
        adminService.getDashboardActiveUsers(),
      ]);
      
      if (overviewResponse.success && overviewResponse.data) {
        setOverview(overviewResponse.data.overview);
      } else {
        // Fallback to mock data for development
        console.log('Backend not ready, using mock overview data');
        setOverview({
          total_users: 50,
          active_users: 25,
          users_working: 15,
          users_on_break: 5,
          total_activities_today: 120,
          system_health: 'healthy',
          last_updated: new Date().toISOString(),
        });
      }
      
      if (activeUsersResponse.success && activeUsersResponse.data) {
        const responseData = activeUsersResponse.data as ActiveUsersResponse;
        
        // Enhanced debugging
        console.log('🔍 [DEBUG] Full API response:', activeUsersResponse);
        console.log('🔍 [DEBUG] Response data:', responseData);
        console.log('🔍 [DEBUG] Users array:', responseData.users);
        console.log('🔍 [DEBUG] User statuses:', responseData.users?.map(u => ({ username: u.username, status: u.status, activities: u.activities?.length || 0 })));
        console.log('🔍 [DEBUG] Counts:', {
          currently_logged_in_count: responseData.currently_logged_in_count,
          recently_logged_in_count: responseData.recently_logged_in_count,
          total_users: responseData.total_users,
          empty_state: responseData.empty_state
        });
        
        setUsers(responseData.users || []);
        setCurrentlyActiveCount(responseData.currently_logged_in_count || 0);
        setRecentlyLoggedInCount(responseData.recently_logged_in_count || 0);
        setTotalUsers(responseData.total_users || 0);
        setIsEmpty(responseData.empty_state || false);
        console.log('✅ Active users loaded:', responseData.users?.length || 0, 'currently logged in:', responseData.currently_logged_in_count, 'recently logged in:', responseData.recently_logged_in_count);
      } else {
        // Fallback to empty state when backend not ready
        console.log('❌ Backend not ready, showing empty state');
        console.log('❌ Response success:', activeUsersResponse.success);
        console.log('❌ Response data:', activeUsersResponse.data);
        console.log('❌ Response error:', activeUsersResponse.error);
        setUsers([]);
        setCurrentlyActiveCount(0);
        setRecentlyLoggedInCount(0);
        setTotalUsers(0);
        setIsEmpty(true);
      }
      
      setLastUpdated(new Date());
    } catch (error) {
      console.error('Load monitoring data error:', error);
      // Ensure we have valid state even on error
      setUsers([]);
      setCurrentlyActiveCount(0);
      setRecentlyLoggedInCount(0);
      setTotalUsers(0);
      setIsEmpty(true);
      Alert.alert('Error', 'Failed to load monitoring data');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleUserPress = (user: DashboardUser) => {
    setSelectedUser(user);
    setShowTimelineModal(true);
  };

  const handleCloseTimelineModal = () => {
    setShowTimelineModal(false);
    setSelectedUser(null);
  };

  const getSystemHealthColor = (health: string) => {
    switch (health.toLowerCase()) {
      case 'healthy': return '#4CAF50';
      case 'warning': return '#FF9800';
      case 'critical': return '#F44336';
      default: return MEDIUM_GRAY;
    }
  };

  const getSystemHealthIcon = (health: string) => {
    switch (health.toLowerCase()) {
      case 'healthy': return 'check-circle';
      case 'warning': return 'warning';
      case 'critical': return 'error';
      default: return 'help';
    }
  };

  const renderOverviewCard = (title: string, value: string | number, icon: string, color: string = PRIMARY_ORANGE) => (
    <View style={[styles.overviewCard, { borderLeftColor: color }]}>
      <View style={styles.cardHeader}>
        <Icon name={icon} size={moderateScale(20)} color={color} />
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      <Text style={[styles.cardValue, { color }]}>{value}</Text>
    </View>
  );

  const renderActiveUserItem = (user: DashboardUser, index: number) => {
    const isCurrentlyLoggedIn = user.status === "currently_logged_in";
    const hasActivities = user.activities && user.activities.length > 0;
    
    return (
      <TouchableOpacity 
        key={user.user_id || `user-${index}`} 
        style={styles.activeUserItem}
        onPress={() => handleUserPress(user)}
        activeOpacity={0.7}
      >
        <View style={styles.userAvatar}>
          <Icon name="person" size={moderateScale(20)} color={WHITE} />
        </View>
        
        <View style={styles.userInfo}>
          <View style={styles.userNameContainer}>
            <Text style={styles.userName}>
              @{user.username}
            </Text>
            <Icon name="chevron-right" size={16} color={MEDIUM_GRAY} />
          </View>
          <Text style={styles.userDetails}>
            Logged in {user.login_ago}
          </Text>
          
          {hasActivities ? (
            <View style={styles.activitiesContainer}>
              {user.activities.slice(0, 3).map((activity, activityIndex) => (
                <View key={activityIndex} style={styles.activityInfo}>
                  <Icon 
                    name={activity.status === "Active" ? "schedule" : "history"} 
                    size={moderateScale(12)} 
                    color={activity.status === "Active" ? PRIMARY_ORANGE : MEDIUM_GRAY} 
                  />
                  <Text style={styles.activityText}>
                    {activity.activity_name} • {activity.duration}
                  </Text>
                  <Text style={styles.activityStatus}>
                    {activity.status}
                  </Text>
                </View>
              ))}
              {user.activities.length > 3 && (
                <Text style={styles.moreActivities}>
                  +{user.activities.length - 3} more activities
                </Text>
              )}
            </View>
          ) : (
            <View style={styles.activityInfo}>
              <Icon name="pause" size={moderateScale(12)} color={MEDIUM_GRAY} />
              <Text style={styles.activityText}>
                No activities today
              </Text>
            </View>
          )}
        </View>
        
        <View style={styles.statusIndicator}>
          <View style={[
            styles.statusDot, 
            { backgroundColor: isCurrentlyLoggedIn ? '#4CAF50' : '#FF9800' }
          ]} />
          <Text style={styles.statusText}>
            {isCurrentlyLoggedIn ? 'Active' : 'Recent'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>System Monitoring</Text>
          <TouchableOpacity onPress={handleRefresh} disabled={loading}>
            <Icon 
              name="refresh" 
              size={moderateScale(20)} 
              color={loading ? MEDIUM_GRAY : PRIMARY_ORANGE} 
            />
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtitle}>
          Active & Recent Users • {currentlyActiveCount} Currently Logged In, {recentlyLoggedInCount} Recently Logged In
        </Text>
        {lastUpdated && (
          <Text style={styles.lastUpdated}>
            Last updated: {lastUpdated.toLocaleTimeString()}
          </Text>
        )}
      </View>

      {/* Content */}
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {loading && !overview ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
            <Text style={styles.loadingText}>Loading monitoring data...</Text>
          </View>
        ) : (
          <>
            {/* System Overview */}
            {overview && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>System Overview</Text>
                <View style={styles.overviewGrid}>
                  {renderOverviewCard(
                    'Total Users',
                    overview.total_users,
                    'people',
                    '#2196F3'
                  )}
                  {renderOverviewCard(
                    'Active Users',
                    overview.active_users,
                    'person-pin',
                    '#4CAF50'
                  )}
                  {renderOverviewCard(
                    'Currently Working',
                    overview.users_working,
                    'work',
                    '#FF9800'
                  )}
                  {renderOverviewCard(
                    'On Break',
                    overview.users_on_break,
                    'coffee',
                    '#9C27B0'
                  )}
                  {renderOverviewCard(
                    'Activities Today',
                    overview.total_activities_today,
                    'timeline',
                    '#607D8B'
                  )}
                  <View style={[styles.overviewCard, { borderLeftColor: getSystemHealthColor(overview.system_health) }]}>
                    <View style={styles.cardHeader}>
                      <Icon 
                        name={getSystemHealthIcon(overview.system_health)} 
                        size={moderateScale(20)} 
                        color={getSystemHealthColor(overview.system_health)} 
                      />
                      <Text style={styles.cardTitle}>System Health</Text>
                    </View>
                    <Text style={[styles.cardValue, { color: getSystemHealthColor(overview.system_health) }]}>
                      {overview.system_health.charAt(0).toUpperCase() + overview.system_health.slice(1)}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Active & Recent Users */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Active & Recent Users</Text>
                <View style={styles.activeUsersCount}>
                  <Icon name="person" size={moderateScale(16)} color={PRIMARY_ORANGE} />
                  <Text style={styles.activeUsersCountText}>{totalUsers}</Text>
                </View>
              </View>
              
              {isEmpty || !users || users.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Icon name="person-off" size={moderateScale(32)} color={MEDIUM_GRAY} />
                  <Text style={styles.emptyText}>No active or recent users</Text>
                  <Text style={styles.emptySubtext}>
                    Users with current activities or recent logins will appear here
                  </Text>
                </View>
              ) : (
                <View style={styles.activeUsersList}>
                  {users?.map((user, index) => renderActiveUserItem(user, index))}
                </View>
              )}
            </View>
          </>
          )}
        </ScrollView>
      </View>

      {/* Timeline Modal */}
      <UserActivityTimelineModal
        visible={showTimelineModal}
        user={selectedUser}
        onClose={handleCloseTimelineModal}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_GRAY,
  },
  header: {
    padding: horizontalScale(20),
    backgroundColor: DARK_GRAY,
    borderBottomWidth: 1,
    borderBottomColor: MEDIUM_GRAY,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(4),
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
  },
  headerSubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(4),
  },
  lastUpdated: {
    fontSize: moderateScale(12),
    color: LIGHT_GRAY,
    fontStyle: 'italic',
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: verticalScale(40),
  },
  loadingText: {
    color: WHITE,
    fontSize: moderateScale(16),
    marginTop: verticalScale(16),
  },
  section: {
    padding: horizontalScale(20),
  },
  sectionTitle: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: WHITE,
    marginBottom: verticalScale(16),
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(16),
  },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: horizontalScale(-6),
  },
  overviewCard: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(16),
    margin: horizontalScale(6),
    width: '47%',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  cardTitle: {
    fontSize: moderateScale(12),
    fontWeight: '600',
    color: MEDIUM_GRAY,
    marginLeft: horizontalScale(6),
    flex: 1,
  },
  cardValue: {
    fontSize: moderateScale(20),
    fontWeight: 'bold',
    color: PRIMARY_ORANGE,
  },
  activeUsersCount: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRIMARY_ORANGE,
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(6),
    borderRadius: moderateScale(16),
  },
  activeUsersCountText: {
    color: WHITE,
    fontSize: moderateScale(12),
    fontWeight: 'bold',
    marginLeft: horizontalScale(4),
  },
  activeUsersList: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    overflow: 'hidden',
  },
  activeUserItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: horizontalScale(16),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  userAvatar: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    backgroundColor: PRIMARY_ORANGE,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: horizontalScale(12),
  },
  userInfo: {
    flex: 1,
  },
  userNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(2),
  },
  userName: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: BLACK,
    flex: 1,
  },
  userDetails: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(4),
  },
  activityInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityText: {
    fontSize: moderateScale(12),
    color: PRIMARY_ORANGE,
    marginLeft: horizontalScale(4),
    fontWeight: '600',
  },
  statusIndicator: {
    alignItems: 'center',
  },
  statusDot: {
    width: moderateScale(12),
    height: moderateScale(12),
    borderRadius: moderateScale(6),
    marginBottom: verticalScale(2),
  },
  statusText: {
    fontSize: moderateScale(10),
    color: WHITE,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  activityStatus: {
    fontSize: moderateScale(10),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(2),
  },
  activitiesContainer: {
    marginTop: verticalScale(4),
  },
  moreActivities: {
    fontSize: moderateScale(10),
    color: PRIMARY_ORANGE,
    fontStyle: 'italic',
    marginTop: verticalScale(4),
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: verticalScale(40),
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
  },
  emptyText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(16),
    marginTop: verticalScale(16),
    fontWeight: '600',
  },
  emptySubtext: {
    color: LIGHT_GRAY,
    fontSize: moderateScale(14),
    marginTop: verticalScale(8),
    textAlign: 'center',
  },
});

export default MonitoringTab;
