import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Switch,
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
import { getAdminService, AdminActivity, CreateActivityRequest, UpdateActivityRequest } from '@/services/AdminService';

interface ActivityManagementTabProps {
  navigation: any;
}

const ActivityManagementTab: React.FC<ActivityManagementTabProps> = ({ navigation }) => {
  const [activities, setActivities] = useState<AdminActivity[]>([]);
  const [activityTypes, setActivityTypes] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingActivity, setEditingActivity] = useState<AdminActivity | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    type: '',
    requires_reason: false,
    requires_photo: false,
  });

  useEffect(() => {
    loadActivities();
    loadActivityTypes();
  }, []);

  const loadActivities = async () => {
    setIsLoading(true);
    try {
      const adminService = getAdminService();
      if (!adminService) {
        throw new Error('AdminService not available');
      }
      const response = await adminService.getAdminActivities();
      
      if (response.success && response.data) {
        setActivities(response.data.activities);
      } else {
        console.log('Backend not ready, using mock data');
        // Fallback to mock data when backend is not ready
        setActivities([
          {
            id: '1',
            name: 'Walking',
            type: 'walking',
            requires_reason: false,
            requires_photo: false,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          {
            id: '2',
            name: 'Assembly Work',
            type: 'assembly',
            requires_reason: false,
            requires_photo: false,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          {
            id: '3',
            name: 'Quality Check',
            type: 'quality_task',
            requires_reason: true,
            requires_photo: true,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
        ]);
      }
    } catch (error) {
      console.error('Load activities error:', error);
      console.log('Backend not ready, using mock data');
      // Fallback to mock data when backend is not ready
      setActivities([
        {
          id: '1',
          name: 'Walking',
          type: 'walking',
          requires_reason: false,
          requires_photo: false,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: '2',
          name: 'Assembly Work',
          type: 'assembly',
          requires_reason: false,
          requires_photo: false,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          id: '3',
          name: 'Quality Check',
          type: 'quality_task',
          requires_reason: true,
          requires_photo: true,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const loadActivityTypes = async () => {
    try {
      const adminService = getAdminService();
      if (!adminService) {
        throw new Error('AdminService not available');
      }
      const response = await adminService.getActivityTypes();
      
      if (response.success && response.data) {
        // Handle both string arrays and object arrays
        const types = response.data.types || response.data;
        if (Array.isArray(types)) {
          // If it's an array of objects, extract the type property
          const typeStrings = types.map(item => 
            typeof item === 'string' ? item : item.type || item.name || String(item)
          ).filter((type, index, arr) => arr.indexOf(type) === index); // Remove duplicates
          setActivityTypes(typeStrings);
        } else {
          setActivityTypes(['walking', 'waiting', 'assembly', 'quality_task', 'pause', 'notify', 'phone_call', 'email_work']);
        }
      } else {
        console.log('Backend not ready, using default activity types');
        setActivityTypes(['walking', 'waiting', 'assembly', 'quality_task', 'pause', 'notify', 'phone_call', 'email_work']);
      }
    } catch (error) {
      console.error('Load activity types error:', error);
      console.log('Backend not ready, using default activity types');
      setActivityTypes(['walking', 'waiting', 'assembly', 'quality_task', 'pause', 'notify', 'phone_call', 'email_work']);
    }
  };

  const handleCreateActivity = async () => {
    if (!formData.name.trim() || !formData.type.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      const adminService = getAdminService();
      if (!adminService) {
        throw new Error('AdminService not available');
      }
      const createRequest: CreateActivityRequest = {
        name: formData.name.trim(),
        type: formData.type.trim().toLowerCase(),
        requires_reason: formData.requires_reason,
        requires_photo: formData.requires_photo,
      };

      const response = await adminService.createActivity(createRequest);
      
      if (response.success && response.data) {
        setActivities(prev => [...prev, response.data!.activity]);
        setShowCreateModal(false);
        resetForm();
        Alert.alert('Success', 'Activity created successfully');
      } else {
        // Fallback: Add to local state when backend is not ready
        console.log('Backend not ready, adding to local state');
        const newActivity: AdminActivity = {
          id: Date.now().toString(),
          name: formData.name.trim(),
          type: formData.type.trim().toLowerCase(),
          requires_reason: formData.requires_reason,
          requires_photo: formData.requires_photo,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setActivities(prev => [...prev, newActivity]);
        setShowCreateModal(false);
        resetForm();
        Alert.alert('Success', 'Activity created successfully (local)');
      }
    } catch (error) {
      console.error('Create activity error:', error);
      // Fallback: Add to local state when backend is not ready
      console.log('Backend not ready, adding to local state');
      const newActivity: AdminActivity = {
        id: Date.now().toString(),
        name: formData.name.trim(),
        type: formData.type.trim().toLowerCase(),
        requires_reason: formData.requires_reason,
        requires_photo: formData.requires_photo,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setActivities(prev => [...prev, newActivity]);
      setShowCreateModal(false);
      resetForm();
      Alert.alert('Success', 'Activity created successfully (local)');
    }
  };

  const handleUpdateActivity = async () => {
    if (!editingActivity || !formData.name.trim() || !formData.type.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      const adminService = getAdminService();
      if (!adminService) {
        throw new Error('AdminService not available');
      }
      
      const updateRequest: UpdateActivityRequest = {
        name: formData.name.trim(),
        type: formData.type.trim().toLowerCase(),
        requires_reason: formData.requires_reason,
        requires_photo: formData.requires_photo,
      };

      // Validate request data
      if (!updateRequest.name || !updateRequest.type) {
        Alert.alert('Error', 'Name and type are required');
        return;
      }

      if (updateRequest.type.length < 2) {
        Alert.alert('Error', 'Activity type must be at least 2 characters');
        return;
      }

      console.log('Updating activity:', editingActivity.id, updateRequest);
      const response = await adminService.updateActivity(editingActivity.id, updateRequest);
      
      if (response.success && response.data) {
        setActivities(prev => 
          prev.map(activity => 
            activity.id === editingActivity.id ? response.data!.activity : activity
          )
        );
        setShowEditModal(false);
        setEditingActivity(null);
        resetForm();
        Alert.alert('Success', 'Activity updated successfully');
      } else {
        // Fallback: Update local state when backend fails
        console.log('Backend update failed, updating local state');
        setActivities(prev => 
          prev.map(activity => 
            activity.id === editingActivity.id 
              ? {
                  ...activity,
                  name: formData.name.trim(),
                  type: formData.type.trim().toLowerCase(),
                  requires_reason: formData.requires_reason,
                  requires_photo: formData.requires_photo,
                  updated_at: new Date().toISOString(),
                }
              : activity
          )
        );
        setShowEditModal(false);
        setEditingActivity(null);
        resetForm();
        Alert.alert('Success', 'Activity updated successfully (local)');
      }
    } catch (error: any) {
      console.error('Update activity error:', error);
      
      // Show specific error message to user
      const errorMessage = error.response?.data?.message || 
                          error.message || 
                          'Failed to update activity';
      const statusCode = error.response?.status;
      
      Alert.alert(
        'Update Failed', 
        `Error: ${errorMessage}${statusCode ? ` (${statusCode})` : ''}`,
        [
          {
            text: 'Update Locally',
            onPress: () => {
              // Fallback: Update local state when backend fails
              console.log('Backend update failed, updating local state');
              setActivities(prev => 
                prev.map(activity => 
                  activity.id === editingActivity.id 
                    ? {
                        ...activity,
                        name: formData.name.trim(),
                        type: formData.type.trim().toLowerCase(),
                        requires_reason: formData.requires_reason,
                        requires_photo: formData.requires_photo,
                        updated_at: new Date().toISOString(),
                      }
                    : activity
                )
              );
              setShowEditModal(false);
              setEditingActivity(null);
              resetForm();
              Alert.alert('Success', 'Activity updated locally (backend unavailable)');
            }
          },
          {
            text: 'Cancel',
            style: 'cancel'
          }
        ]
      );
    }
  };

  const handleToggleActivityStatus = async (activity: AdminActivity) => {
    try {
      const adminService = getAdminService();
      if (!adminService) {
        throw new Error('AdminService not available');
      }
      const response = await adminService.toggleActivityStatus(activity.id);
      
      if (response.success && response.data) {
        setActivities(prev => 
          prev.map(a => 
            a.id === activity.id ? response.data!.activity : a
          )
        );
        Alert.alert('Success', `Activity ${activity.is_active ? 'deactivated' : 'activated'} successfully`);
      } else {
        Alert.alert('Error', response.error || 'Failed to toggle activity status');
      }
    } catch (error) {
      console.error('Toggle activity status error:', error);
      Alert.alert('Error', 'Failed to toggle activity status');
    }
  };

  const handleDeleteActivity = (activity: AdminActivity) => {
    Alert.alert(
      'Delete Activity',
      `Are you sure you want to delete "${activity.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteActivity(activity.id),
        },
      ]
    );
  };

  const deleteActivity = async (activityId: string) => {
    try {
      const adminService = getAdminService();
      if (!adminService) {
        throw new Error('AdminService not available');
      }
      
      // Try to delete from backend first
      const response = await adminService.deleteActivity(activityId);
      
      if (response.success) {
        // Backend deletion successful - remove from local state
        setActivities(prev => prev.filter(activity => activity.id !== activityId));
        Alert.alert('Success', 'Activity deleted successfully');
      } else if (response.status === 404) {
        // Activity doesn't exist on backend (likely a mock activity)
        // Check if it exists in local state and remove it
        const activityExists = activities.some(activity => activity.id === activityId);
        if (activityExists) {
          setActivities(prev => prev.filter(activity => activity.id !== activityId));
          Alert.alert('Success', 'Mock activity removed from local state');
        } else {
          Alert.alert('Error', 'Activity not found');
        }
      } else {
        // Other backend errors
        Alert.alert('Error', response.error || 'Failed to delete activity');
      }
    } catch (error: any) {
      console.error('Delete activity error:', error);
      
      // Handle 404 specifically (mock activity case)
      if (error.response?.status === 404) {
        const activityExists = activities.some(activity => activity.id === activityId);
        if (activityExists) {
          setActivities(prev => prev.filter(activity => activity.id !== activityId));
          Alert.alert('Success', 'Mock activity removed from local state');
        } else {
          Alert.alert('Error', 'Activity not found');
        }
      } else {
        Alert.alert('Error', 'Failed to delete activity');
      }
    }
  };

  const handleEditActivity = (activity: AdminActivity) => {
    setEditingActivity(activity);
    setFormData({
      name: activity.name,
      type: activity.type,
      requires_reason: activity.requires_reason,
      requires_photo: activity.requires_photo,
    });
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      type: '',
      requires_reason: false,
      requires_photo: false,
    });
  };

  // Helper function to detect mock activities (created when backend was unavailable)
  const isMockActivity = (activityId: string): boolean => {
    // Mock activities have IDs that are timestamps (13 digits) or simple strings like "1", "2", "3"
    // Real backend activities typically have UUIDs or other structured IDs
    return /^\d{10,13}$/.test(activityId) || /^[1-9]\d*$/.test(activityId);
  };

  const renderActivityItem = (activity: AdminActivity, index: number) => (
    <View key={activity.id || `activity-${index}`} style={[styles.activityItem, !activity.is_active && styles.inactiveActivityItem]}>
      <View style={styles.activityInfo}>
        <View style={styles.activityHeader}>
          <View style={styles.activityNameContainer}>
            <Text style={[styles.activityName, !activity.is_active && styles.inactiveText]}>{activity.name}</Text>
            {isMockActivity(activity.id) && (
              <View style={styles.mockBadge}>
                <Text style={styles.mockBadgeText}>Mock</Text>
              </View>
            )}
          </View>
          <View style={[styles.statusBadge, activity.is_active ? styles.activeBadge : styles.inactiveBadge]}>
            <Text style={styles.statusText}>{activity.is_active ? 'Active' : 'Inactive'}</Text>
          </View>
        </View>
        <Text style={[styles.activityType, !activity.is_active && styles.inactiveText]}>Type: {activity.type}</Text>
        <View style={styles.requirementsContainer}>
          {activity.requires_reason && (
            <View style={styles.requirementTag}>
              <Icon name="description" size={12} color={WHITE} />
              <Text style={styles.requirementText}>Reason</Text>
            </View>
          )}
          {activity.requires_photo && (
            <View style={styles.requirementTag}>
              <Icon name="camera" size={12} color={WHITE} />
              <Text style={styles.requirementText}>Photo</Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.activityActions}>
        <TouchableOpacity
          style={[styles.toggleButton, activity.is_active ? styles.deactivateButton : styles.activateButton]}
          onPress={() => handleToggleActivityStatus(activity)}
        >
          <Icon name={activity.is_active ? "pause" : "play-arrow"} size={16} color={WHITE} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => handleEditActivity(activity)}
        >
          <Icon name="edit" size={16} color={WHITE} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDeleteActivity(activity)}
        >
          <Icon name="delete" size={16} color={WHITE} />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderModal = (isEdit: boolean) => (
    <Modal
      visible={isEdit ? showEditModal : showCreateModal}
      animationType="slide"
      transparent={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {isEdit ? 'Edit Activity' : 'Create New Activity'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                if (isEdit) {
                  setShowEditModal(false);
                  setEditingActivity(null);
                } else {
                  setShowCreateModal(false);
                }
                resetForm();
              }}
            >
              <Icon name="close" size={24} color={BLACK} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Activity Name *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g., Phone Call, Email Work"
                value={formData.name}
                onChangeText={(text) => setFormData(prev => ({ ...prev, name: text }))}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Activity Type *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g., phone_call, email_work, assembly"
                value={formData.type}
                onChangeText={(text) => setFormData(prev => ({ ...prev, type: text }))}
                autoCapitalize="none"
              />
            </View>

            <View style={styles.switchGroup}>
              <View style={styles.switchLabelContainer}>
                <Text style={styles.switchLabel}>Requires Reason</Text>
                <Text style={styles.switchSubLabel}>(Optional - User must provide reason when starting this activity)</Text>
              </View>
              <Switch
                value={formData.requires_reason}
                onValueChange={(value) => setFormData(prev => ({ ...prev, requires_reason: value }))}
                trackColor={{ false: MEDIUM_GRAY, true: PRIMARY_ORANGE }}
                thumbColor={WHITE}
              />
            </View>

            <View style={styles.switchGroup}>
              <View style={styles.switchLabelContainer}>
                <Text style={styles.switchLabel}>Requires Photo</Text>
                <Text style={styles.switchSubLabel}>(Optional - User must take photo when starting this activity)</Text>
              </View>
              <Switch
                value={formData.requires_photo}
                onValueChange={(value) => setFormData(prev => ({ ...prev, requires_photo: value }))}
                trackColor={{ false: MEDIUM_GRAY, true: PRIMARY_ORANGE }}
                thumbColor={WHITE}
              />
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                if (isEdit) {
                  setShowEditModal(false);
                  setEditingActivity(null);
                } else {
                  setShowCreateModal(false);
                }
                resetForm();
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveButton}
              onPress={isEdit ? handleUpdateActivity : handleCreateActivity}
            >
              <Text style={styles.saveButtonText}>
                {isEdit ? 'Update' : 'Create'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
          <Text style={styles.loadingText}>Loading activities...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Activity Management</Text>
        <Text style={styles.headerSubtitle}>
          {activities.length} activities • {activities.filter(a => a.is_active).length} active
        </Text>
      </View>

      {/* Content */}
      <ScrollView style={styles.content}>
        {/* Add Activity Button */}
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowCreateModal(true)}
        >
          <Icon name="add" size={20} color={WHITE} />
          <Text style={styles.addButtonText}>Add New Activity</Text>
        </TouchableOpacity>

        {/* Activities List */}
        <View style={styles.activitiesContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Current Activities ({activities.length})</Text>
            {activities.some(activity => isMockActivity(activity.id)) && (
              <View style={styles.mockInfoContainer}>
                <Icon name="info" size={16} color={PRIMARY_ORANGE} />
                <Text style={styles.mockInfoText}>Activities with "Mock" badge exist only locally</Text>
              </View>
            )}
          </View>
          {activities.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon name="folder-open" size={48} color={MEDIUM_GRAY} />
              <Text style={styles.emptyText}>No activities found</Text>
              <Text style={styles.emptySubtext}>Create your first activity to get started</Text>
            </View>
          ) : (
            activities && activities.length > 0 ? activities.map((activity, index) => renderActivityItem(activity, index)) : (
              <View style={styles.emptyContainer}>
                <Icon name="folder-open" size={48} color={MEDIUM_GRAY} />
                <Text style={styles.emptyText}>No activities found</Text>
                <Text style={styles.emptySubtext}>Create your first activity to get started</Text>
              </View>
            )
          )}
        </View>
      </ScrollView>

      {/* Modals */}
      {renderModal(false)}
      {renderModal(true)}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_GRAY,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: WHITE,
    fontSize: moderateScale(16),
    marginTop: verticalScale(16),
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
    paddingHorizontal: horizontalScale(20),
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(10),
    paddingVertical: verticalScale(12),
    marginBottom: verticalScale(16),
    marginTop: verticalScale(16),
  },
  addButtonText: {
    color: WHITE,
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    marginLeft: horizontalScale(8),
  },
  activitiesContainer: {
    marginBottom: verticalScale(20),
  },
  sectionHeader: {
    marginBottom: verticalScale(16),
  },
  sectionTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
    marginBottom: verticalScale(8),
  },
  mockInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 152, 0, 0.1)',
    borderRadius: moderateScale(8),
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(8),
    borderLeftWidth: 3,
    borderLeftColor: PRIMARY_ORANGE,
  },
  mockInfoText: {
    fontSize: moderateScale(12),
    color: PRIMARY_ORANGE,
    marginLeft: horizontalScale(6),
    fontStyle: 'italic',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: verticalScale(40),
  },
  emptyText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(16),
    marginTop: verticalScale(16),
  },
  emptySubtext: {
    color: LIGHT_GRAY,
    fontSize: moderateScale(14),
    marginTop: verticalScale(8),
    textAlign: 'center',
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(16),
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
  inactiveActivityItem: {
    backgroundColor: '#F5F5F5',
    opacity: 0.7,
  },
  activityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(4),
  },
  activityNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: horizontalScale(8),
  },
  mockBadge: {
    backgroundColor: '#FF9800',
    borderRadius: moderateScale(8),
    paddingHorizontal: horizontalScale(6),
    paddingVertical: verticalScale(2),
    marginLeft: horizontalScale(8),
  },
  mockBadgeText: {
    color: WHITE,
    fontSize: moderateScale(10),
    fontWeight: 'bold',
  },
  statusBadge: {
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(12),
  },
  activeBadge: {
    backgroundColor: '#4CAF50',
  },
  inactiveBadge: {
    backgroundColor: '#FF9800',
  },
  statusText: {
    color: WHITE,
    fontSize: moderateScale(12),
    fontWeight: 'bold',
  },
  inactiveText: {
    color: MEDIUM_GRAY,
  },
  activityInfo: {
    flex: 1,
  },
  activityName: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: BLACK,
    marginBottom: verticalScale(4),
  },
  activityType: {
    fontSize: moderateScale(14),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(8),
  },
  requirementsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  requirementTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    paddingHorizontal: horizontalScale(8),
    paddingVertical: verticalScale(4),
    marginRight: horizontalScale(8),
    marginBottom: verticalScale(4),
  },
  requirementText: {
    color: WHITE,
    fontSize: moderateScale(12),
    marginLeft: horizontalScale(4),
  },
  activityActions: {
    flexDirection: 'row',
  },
  toggleButton: {
    borderRadius: moderateScale(8),
    padding: moderateScale(8),
    marginRight: horizontalScale(8),
  },
  activateButton: {
    backgroundColor: '#4CAF50',
  },
  deactivateButton: {
    backgroundColor: '#FF9800',
  },
  editButton: {
    backgroundColor: MEDIUM_GRAY,
    borderRadius: moderateScale(8),
    padding: moderateScale(8),
    marginRight: horizontalScale(8),
  },
  deleteButton: {
    backgroundColor: '#FF4444',
    borderRadius: moderateScale(8),
    padding: moderateScale(8),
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
  inputGroup: {
    marginBottom: verticalScale(20),
  },
  inputLabel: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: BLACK,
    marginBottom: verticalScale(8),
  },
  textInput: {
    borderWidth: 1,
    borderColor: LIGHT_GRAY,
    borderRadius: moderateScale(8),
    paddingHorizontal: horizontalScale(12),
    paddingVertical: verticalScale(12),
    fontSize: moderateScale(16),
    color: BLACK,
    marginTop: verticalScale(8),
  },
  switchGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: verticalScale(16),
  },
  switchLabelContainer: {
    flex: 1,
    marginRight: horizontalScale(16),
  },
  switchLabel: {
    fontSize: moderateScale(16),
    color: BLACK,
    fontWeight: 'bold',
  },
  switchSubLabel: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(4),
    fontStyle: 'italic',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: horizontalScale(20),
    borderTopWidth: 1,
    borderTopColor: LIGHT_GRAY,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: verticalScale(12),
    marginRight: horizontalScale(8),
    borderRadius: moderateScale(8),
    borderWidth: 1,
    borderColor: MEDIUM_GRAY,
  },
  cancelButtonText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(16),
    fontWeight: 'bold',
  },
  saveButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: verticalScale(12),
    marginLeft: horizontalScale(8),
    borderRadius: moderateScale(8),
    backgroundColor: PRIMARY_ORANGE,
  },
  saveButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: 'bold',
  },
});

export default ActivityManagementTab;
