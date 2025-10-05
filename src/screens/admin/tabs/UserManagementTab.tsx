import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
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
import { getAdminService, DashboardUser, PaginationInfo } from '@/services/AdminService';
import { formatDuration } from '@/utils/timeUtils';

interface UserManagementTabProps {
  navigation: any;
}

const UserManagementTab: React.FC<UserManagementTabProps> = ({ navigation }) => {
  const [users, setUsers] = useState<DashboardUser[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    limit: 20,
    has_more: false,
    total_pages: 0,
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedUser, setSelectedUser] = useState<DashboardUser | null>(null);
  const [showUserDetails, setShowUserDetails] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async (page: number = 1, filters: { status?: string; search?: string } = {}) => {
    setLoading(true);
    try {
      const adminService = getAdminService();
      const response = await adminService.getDashboardUsers(page, 20, filters);
      
      if (response.success && response.data) {
        if (page === 1) {
          setUsers(response.data.users);
        } else {
          setUsers(prev => [...prev, ...response.data.users]);
        }
        setPagination(response.data.pagination);
      } else {
        // Fallback to mock data for development
        console.log('Backend not ready, using mock data');
        const mockUsers: DashboardUser[] = [
          {
            id: '1',
            username: 'john_doe',
            email: 'john@example.com',
            first_name: 'John',
            last_name: 'Doe',
            is_active: true,
            role: 'user',
            last_login: new Date().toISOString(),
            current_activity: {
              id: 'activity_1',
              type: 'assembly',
              name: 'Assembly Work',
              start_time: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
              status: 'active',
              duration_minutes: 90,
            },
            current_workday: {
              id: 'workday_1',
              status: 'active',
              start_time: new Date(Date.now() - 150 * 60 * 1000).toISOString(),
              total_duration_minutes: 150,
            },
          },
          {
            id: '2',
            username: 'jane_smith',
            email: 'jane@example.com',
            first_name: 'Jane',
            last_name: 'Smith',
            is_active: true,
            role: 'user',
            last_login: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
            current_activity: undefined,
            current_workday: undefined,
          },
        ];
        setUsers(mockUsers);
        setPagination({
          total: mockUsers.length,
          page: 1,
          limit: 20,
          has_more: false,
          total_pages: 1,
        });
      }
    } catch (error) {
      console.error('Load users error:', error);
      Alert.alert('Error', 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadUsers(1, { status: statusFilter, search: searchQuery });
    setRefreshing(false);
  };

  const handleLoadMore = () => {
    if (pagination.has_more && !loading) {
      loadUsers(pagination.page + 1, { status: statusFilter, search: searchQuery });
    }
  };

  const handleUserPress = (user: DashboardUser) => {
    setSelectedUser(user);
    setShowUserDetails(true);
  };

  const getStatusColor = (user: DashboardUser) => {
    if (!user.is_active) return '#FF4444';
    if (user.current_activity?.status === 'active') return '#4CAF50';
    if (user.current_workday?.status === 'active') return '#FF9800';
    return MEDIUM_GRAY;
  };

  const getStatusText = (user: DashboardUser) => {
    if (!user.is_active) return 'Inactive';
    if (user.current_activity?.status === 'active') return 'Working';
    if (user.current_workday?.status === 'active') return 'On Break';
    return 'Idle';
  };

  const renderUserItem = (user: DashboardUser, index: number) => (
    <TouchableOpacity
      key={user.id || `user-${index}`}
      style={styles.userItem}
      onPress={() => handleUserPress(user)}
    >
      <View style={styles.userInfo}>
        <View style={styles.userHeader}>
          <Text style={styles.userName}>
            {user.first_name} {user.last_name}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(user) }]}>
            <Text style={styles.statusText}>{getStatusText(user)}</Text>
          </View>
        </View>
        <Text style={styles.userDetails}>
          @{user.username} • {user.email}
        </Text>
        
        {user.current_activity && (
          <View style={styles.activityInfo}>
            <Icon name="work" size={14} color={PRIMARY_ORANGE} />
            <Text style={styles.activityText}>
              {user.current_activity.name} ({formatDuration(user.current_activity.duration_minutes * 60)})
            </Text>
          </View>
        )}
        
        {user.current_workday && (
          <View style={styles.workdayInfo}>
            <Icon name="schedule" size={14} color={MEDIUM_GRAY} />
            <Text style={styles.workdayText}>
              Workday: {formatDuration(user.current_workday.total_duration_minutes * 60)}
            </Text>
          </View>
        )}
      </View>
      
      <Icon name="chevron-right" size={20} color={MEDIUM_GRAY} />
    </TouchableOpacity>
  );

  const renderUserDetailsModal = () => (
    <Modal
      visible={showUserDetails}
      animationType="slide"
      transparent={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>User Details</Text>
            <TouchableOpacity onPress={() => setShowUserDetails(false)}>
              <Icon name="close" size={24} color={BLACK} />
            </TouchableOpacity>
          </View>
          
          {selectedUser && (
            <ScrollView style={styles.modalBody}>
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Name</Text>
                <Text style={styles.detailValue}>
                  {selectedUser.first_name} {selectedUser.last_name}
                </Text>
              </View>
              
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Username</Text>
                <Text style={styles.detailValue}>@{selectedUser.username}</Text>
              </View>
              
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Email</Text>
                <Text style={styles.detailValue}>{selectedUser.email}</Text>
              </View>
              
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Status</Text>
                <Text style={[styles.detailValue, { color: getStatusColor(selectedUser) }]}>
                  {getStatusText(selectedUser)}
                </Text>
              </View>
              
              <View style={styles.detailSection}>
                <Text style={styles.detailLabel}>Last Login</Text>
                <Text style={styles.detailValue}>
                  {new Date(selectedUser.last_login).toLocaleString()}
                </Text>
              </View>
              
              {selectedUser.current_activity && (
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Current Activity</Text>
                  <Text style={styles.detailValue}>{selectedUser.current_activity.name}</Text>
                  <Text style={styles.detailSubValue}>
                    Started: {new Date(selectedUser.current_activity.start_time).toLocaleString()}
                  </Text>
                  <Text style={styles.detailSubValue}>
                    Duration: {formatDuration(selectedUser.current_activity.duration_minutes * 60)}
                  </Text>
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>User Management</Text>
        <Text style={styles.headerSubtitle}>
          {pagination.total} users • {users.filter(u => u.is_active).length} active
        </Text>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        onScrollEndDrag={handleLoadMore}
      >
        {loading && users.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
            <Text style={styles.loadingText}>Loading users...</Text>
          </View>
        ) : users.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="people" size={48} color={MEDIUM_GRAY} />
            <Text style={styles.emptyText}>No users found</Text>
            <Text style={styles.emptySubtext}>
              Users will appear here once they register
            </Text>
          </View>
        ) : (
          <>
            {users.map((user, index) => renderUserItem(user, index))}
            
            {pagination.has_more && (
              <TouchableOpacity
                style={styles.loadMoreButton}
                onPress={handleLoadMore}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={WHITE} />
                ) : (
                  <Text style={styles.loadMoreText}>Load More</Text>
                )}
              </TouchableOpacity>
            )}
          </>
        )}
      </ScrollView>

      {/* User Details Modal */}
      {renderUserDetailsModal()}
    </View>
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
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
    marginBottom: verticalScale(4),
  },
  headerSubtitle: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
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
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: verticalScale(40),
    paddingHorizontal: horizontalScale(20),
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
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(16),
    marginHorizontal: horizontalScale(20),
    marginBottom: verticalScale(12),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  userInfo: {
    flex: 1,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(4),
  },
  userName: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: BLACK,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  statusText: {
    color: WHITE,
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  userDetails: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(8),
  },
  activityInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  activityText: {
    fontSize: moderateScale(12),
    color: PRIMARY_ORANGE,
    marginLeft: horizontalScale(6),
    fontWeight: '600',
  },
  workdayInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  workdayText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginLeft: horizontalScale(6),
  },
  loadMoreButton: {
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(16),
    marginHorizontal: horizontalScale(20),
    marginBottom: verticalScale(20),
    alignItems: 'center',
  },
  loadMoreText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(16),
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: horizontalScale(20),
    borderBottomWidth: 1,
    borderBottomColor: LIGHT_GRAY,
  },
  modalTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: BLACK,
  },
  modalBody: {
    padding: horizontalScale(20),
  },
  detailSection: {
    marginBottom: verticalScale(16),
  },
  detailLabel: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: BLACK,
    marginBottom: verticalScale(4),
  },
  detailValue: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(2),
  },
  detailSubValue: {
    fontSize: moderateScale(14),
    color: LIGHT_GRAY,
    marginBottom: verticalScale(2),
  },
});

export default UserManagementTab;
