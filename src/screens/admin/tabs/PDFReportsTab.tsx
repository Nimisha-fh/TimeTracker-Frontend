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
  Platform,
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
import { getAdminService } from '@/services/AdminService';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { secureTokenStorage } from '@/utils/secureStorage';
import { getActiveBackendUrl } from '../../../../backend-config';

interface PDFReport {
  id: string;
  userId: string;
  username: string;
  userFullName?: string;
  date: string; // YYYY-MM-DD
  generatedAt: string; // ISO timestamp
  fileUrl: string;
  fileName: string;
  fileSizeBytes: number;
  workdayId?: string;
  stats?: {
    totalActivities: number;
    totalDuration: string; // HH:MM:SS
    noticesCount: number;
  };
}

interface PDFReportsTabProps {
  navigation: any;
}

const PDFReportsTab: React.FC<PDFReportsTabProps> = ({ navigation }) => {
  const [reports, setReports] = useState<PDFReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    setLoading(true);
    try {
      // Fetch reports from backend
      const token = await secureTokenStorage.getItem('admin_token');
      const backendUrl = getActiveBackendUrl();
      const url = `${backendUrl}/admin/dashboard/reports?limit=100&sort=date_desc`;
      
      console.log('📄 [ADMIN PDFs] Fetching reports from:', url);
      console.log('📄 [ADMIN PDFs] Admin token:', token ? 'Present' : 'Missing');
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      });
      
      console.log('📄 [ADMIN PDFs] Response status:', response.status, response.statusText);
      
      const responseData = await response.json();
      console.log('📄 [ADMIN PDFs] Response data:', JSON.stringify(responseData, null, 2));
      
      if (responseData?.data?.items || responseData?.items) {
        const items = responseData?.data?.items || responseData?.items;
        console.log('✅ [ADMIN PDFs] Loaded PDF reports:', items.length);
        console.log('📄 [ADMIN PDFs] Reports:', items);
        
        // Debug first report user info
        if (items.length > 0) {
          console.log('📄 [ADMIN PDFs] First report user info:', {
            userId: items[0].userId,
            username: items[0].username,
            userFullName: items[0].userFullName,
          });
        }
        
        setReports(items);
      } else {
        // Mock data for development
        console.log('📄 [ADMIN] Backend not ready, using mock reports');
        const mockReports: PDFReport[] = [
          {
            id: '1',
            userId: 'user_1',
            username: 'professor11',
            userFullName: 'Professor Eleven',
            date: '2025-11-06',
            generatedAt: new Date().toISOString(),
            fileUrl: 'https://example.com/reports/report_2025-11-06.pdf',
            fileName: 'Activity_Report_2025-11-06.pdf',
            fileSizeBytes: 245000,
            workdayId: 'workday_123',
            stats: {
              totalActivities: 3,
              totalDuration: '00:02:55',
              noticesCount: 1,
            },
          },
          {
            id: '2',
            userId: 'user_1',
            username: 'professor11',
            userFullName: 'Professor Eleven',
            date: '2025-11-05',
            generatedAt: new Date(Date.now() - 86400000).toISOString(),
            fileUrl: 'https://example.com/reports/report_2025-11-05.pdf',
            fileName: 'Activity_Report_2025-11-05.pdf',
            fileSizeBytes: 312000,
            workdayId: 'workday_124',
            stats: {
              totalActivities: 5,
              totalDuration: '01:15:30',
              noticesCount: 3,
            },
          },
        ];
        setReports(mockReports);
      }
      
      setLastUpdated(new Date());
    } catch (error) {
      console.error('📄 [ADMIN] Load reports error:', error);
      Alert.alert('Error', 'Failed to load PDF reports');
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadReports();
    setRefreshing(false);
  };

  const handleViewReport = async (report: PDFReport) => {
    try {
      // Download and share directly
      try {
        console.log('📥 Downloading PDF from backend...');
        
        // Download from backend
        const token = await secureTokenStorage.getItem('admin_token');
        const downloadUrl = `${getActiveBackendUrl()}/reports/${report.id}/download`;
        
        console.log('📥 Download URL:', downloadUrl);
        
        const downloadResult = await FileSystem.downloadAsync(
          downloadUrl,
          FileSystem.documentDirectory + report.fileName,
          {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          }
        );
        
        if (downloadResult.status === 200) {
          console.log('✅ PDF downloaded:', downloadResult.uri);
          
          // Share the downloaded file
          const sharingAvailable = await Sharing.isAvailableAsync();
          if (sharingAvailable) {
            await Sharing.shareAsync(downloadResult.uri, {
              mimeType: 'application/pdf',
              dialogTitle: `Share ${report.fileName}`,
              UTI: 'com.adobe.pdf',
            });
          } else {
            Alert.alert('Success', `PDF downloaded to: ${downloadResult.uri}`);
          }
        } else {
          throw new Error(`Download failed with status: ${downloadResult.status}`);
        }
      } catch (error) {
        console.error('Error downloading/sharing PDF:', error);
        Alert.alert('Error', 'Failed to download PDF report. Please try again.');
      }
    } catch (error) {
      console.error('Error viewing report:', error);
      Alert.alert('Error', 'Failed to open report');
    }
  };

  const handleDeleteReport = async (report: PDFReport) => {
    Alert.alert(
      'Delete Report',
      `Are you sure you want to delete this report?\n\n${report.fileName}\nDate: ${report.date}\nUser: ${report.username}`,
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await secureTokenStorage.getItem('admin_token');
              const deleteUrl = `${getActiveBackendUrl()}/admin/dashboard/reports/${report.id}`;
              
              console.log('🗑️ [ADMIN PDFs] Deleting report:', deleteUrl);
              
              const deleteResponse = await fetch(deleteUrl, {
                method: 'DELETE',
                headers: {
                  'Authorization': `Bearer ${token}`,
                  'Content-Type': 'application/json',
                },
              });
              
              if (deleteResponse.ok) {
                // Remove from local state
                setReports(prev => prev.filter(r => r.id !== report.id));
                Alert.alert('Success', 'Report deleted successfully');
                console.log('✅ Report deleted:', report.id);
              } else {
                const errorText = await deleteResponse.text();
                throw new Error(`Delete failed: ${errorText}`);
              }
            } catch (error) {
              console.error('Error deleting report:', error);
              Alert.alert('Error', 'Failed to delete report. Please try again.');
            }
          }
        }
      ]
    );
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getTimeAgo = (isoDate: string): string => {
    const now = new Date();
    const generated = new Date(isoDate);
    const diffMs = now.getTime() - generated.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  };

  const renderReportItem = (report: PDFReport, index: number) => (
    <View key={`${report.id}-${index}`} style={styles.reportCard}>
      {/* PDF Icon & Header */}
      <View style={styles.reportHeader}>
        <View style={styles.pdfIconContainer}>
          <Icon name="description" type="material" size={moderateScale(24)} color={PRIMARY_ORANGE} />
        </View>
        
        <View style={styles.reportHeaderInfo}>
          <Text style={styles.reportFileName} numberOfLines={1}>
            📄 {report.fileName}
          </Text>
          <Text style={styles.reportDate}>
            📅 {formatDate(report.date)}
          </Text>
        </View>
        
        <View style={styles.timeAgoContainer}>
          <Text style={styles.timeAgo}>
            {getTimeAgo(report.generatedAt)}
          </Text>
        </View>
      </View>

      {/* User Info */}
      <View style={styles.reportUser}>
        <Icon name="person" type="material" size={moderateScale(16)} color={MEDIUM_GRAY} />
        <Text style={styles.reportUsername}>
          {report.userFullName || report.username || `User ID: ${report.userId}` || 'Unknown User'}
        </Text>
      </View>

      {/* Stats */}
      {report.stats && (
        <View style={styles.reportStats}>
          <View style={styles.statItem}>
            <Icon name="list" type="material" size={moderateScale(12)} color={PRIMARY_ORANGE} />
            <Text style={styles.statText}>
              {report.stats.totalActivities} acts
            </Text>
          </View>
          
          <View style={styles.statItem}>
            <Icon name="schedule" type="material" size={moderateScale(12)} color={PRIMARY_ORANGE} />
            <Text style={styles.statText}>
              {report.stats.totalDuration}
            </Text>
          </View>
          
          <View style={styles.statItem}>
            <Icon name="notifications" type="material" size={moderateScale(12)} color={PRIMARY_ORANGE} />
            <Text style={styles.statText}>
              {report.stats.noticesCount} notes
            </Text>
          </View>
        </View>
      )}

      {/* File Size */}
      <Text style={styles.fileSize}>
        💾 {formatFileSize(report.fileSizeBytes)}
      </Text>

      {/* Action Buttons */}
      <View style={styles.reportActions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.viewButton]}
          onPress={() => handleViewReport(report)}
          activeOpacity={0.7}
        >
          <Icon name="visibility" type="material" size={moderateScale(16)} color={WHITE} />
          <Text style={styles.actionButtonText}>View</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => handleDeleteReport(report)}
          activeOpacity={0.7}
        >
          <Icon name="delete" type="material" size={moderateScale(16)} color={WHITE} />
          <Text style={styles.actionButtonText}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>PDF Reports</Text>
          <TouchableOpacity onPress={handleRefresh} disabled={loading}>
            <Icon 
              name="refresh" 
              type="material"
              size={moderateScale(20)} 
              color={loading ? MEDIUM_GRAY : PRIMARY_ORANGE} 
            />
          </TouchableOpacity>
        </View>
        <Text style={styles.headerSubtitle}>
          {reports.length} reports generated by users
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
        {loading && reports.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
            <Text style={styles.loadingText}>Loading PDF reports...</Text>
          </View>
        ) : reports.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="description" type="material" size={moderateScale(48)} color={MEDIUM_GRAY} />
            <Text style={styles.emptyText}>No PDF reports found</Text>
            <Text style={styles.emptySubtext}>
              Reports will appear here when users export their activity analytics
            </Text>
          </View>
        ) : (
          <View style={styles.reportsContainer}>
            {reports.map((report, index) => renderReportItem(report, index))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_GRAY,
  },
  header: {
    padding: horizontalScale(16),
    paddingVertical: verticalScale(12),
    backgroundColor: DARK_GRAY,
    borderBottomWidth: 1,
    borderBottomColor: MEDIUM_GRAY,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: verticalScale(4),
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
  },
  headerSubtitle: {
    fontSize: moderateScale(13),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(2),
  },
  lastUpdated: {
    fontSize: moderateScale(11),
    color: LIGHT_GRAY,
    marginTop: verticalScale(2),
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
    paddingVertical: verticalScale(60),
    paddingHorizontal: horizontalScale(20),
  },
  emptyText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(18),
    marginTop: verticalScale(16),
    fontWeight: '600',
  },
  emptySubtext: {
    color: LIGHT_GRAY,
    fontSize: moderateScale(14),
    marginTop: verticalScale(8),
    textAlign: 'center',
    lineHeight: moderateScale(20),
  },
  reportsContainer: {
    padding: horizontalScale(16),
    paddingTop: verticalScale(12),
  },
  reportCard: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(10),
    padding: horizontalScale(12),
    marginBottom: verticalScale(12),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 3,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  pdfIconContainer: {
    width: moderateScale(40),
    height: moderateScale(40),
    backgroundColor: '#FFF3E0',
    borderRadius: moderateScale(6),
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: horizontalScale(10),
  },
  reportHeaderInfo: {
    flex: 1,
  },
  reportFileName: {
    fontSize: moderateScale(13),
    fontWeight: '600',
    color: BLACK,
    marginBottom: verticalScale(2),
  },
  reportDate: {
    fontSize: moderateScale(11),
    color: MEDIUM_GRAY,
  },
  timeAgoContainer: {
    alignItems: 'flex-end',
  },
  timeAgo: {
    fontSize: moderateScale(10),
    color: LIGHT_GRAY,
    fontStyle: 'italic',
  },
  reportUser: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
    paddingVertical: verticalScale(6),
    paddingHorizontal: horizontalScale(10),
    backgroundColor: '#F5F5F5',
    borderRadius: moderateScale(4),
  },
  reportUsername: {
    fontSize: moderateScale(12),
    color: BLACK,
    marginLeft: horizontalScale(6),
    fontWeight: '500',
  },
  reportStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: verticalScale(8),
    paddingVertical: verticalScale(6),
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: horizontalScale(12),
    marginVertical: verticalScale(2),
  },
  statText: {
    fontSize: moderateScale(11),
    color: DARK_GRAY,
    marginLeft: horizontalScale(4),
  },
  fileSize: {
    fontSize: moderateScale(10),
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(8),
  },
  reportActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: horizontalScale(6),
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: verticalScale(8),
    borderRadius: moderateScale(6),
    gap: horizontalScale(4),
  },
  viewButton: {
    backgroundColor: PRIMARY_ORANGE,
  },
  deleteButton: {
    backgroundColor: '#F44336',
  },
  actionButtonText: {
    color: WHITE,
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
});

export default PDFReportsTab;

