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
  Image,
  Dimensions,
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
import { getAdminService, DashboardPicture, PaginationInfo } from '@/services/AdminService';
import { getNoticesService, Notice } from '@/services/notices';
import { epochToBerlinTimeWithSeconds } from '@/utils/timeUtils';
import { getActiveBackendUrl } from '../../../../backend-config';

interface PictureGalleryTabProps {
  navigation: any;
}

const { width: screenWidth } = Dimensions.get('window');
const imageSize = (screenWidth - horizontalScale(60)) / 2; // 2 columns with margins

const PictureGalleryTab: React.FC<PictureGalleryTabProps> = ({ navigation }) => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [pictures, setPictures] = useState<DashboardPicture[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    total: 0,
    page: 1,
    limit: 20,
    has_more: false,
    total_pages: 0,
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPicture, setSelectedPicture] = useState<DashboardPicture | null>(null);
  const [showLightbox, setShowLightbox] = useState(false);
  const [imageUrls, setImageUrls] = useState<{[key: string]: {thumbnail?: string, full?: string}}>({});
  const [loadingImages, setLoadingImages] = useState<{[key: string]: boolean}>({});
  const [filters, setFilters] = useState({
    user_id: '',
    activity_type: '',
    date_from: '',
    date_to: '',
  });

  useEffect(() => {
    loadNotices();
  }, []);

  const loadNotices = async () => {
    setLoading(true);
    try {
      // Use admin service to get notices (requires admin token)
      const adminService = getAdminService();
      // Backend provides: GET /admin/dashboard/notices
      const response = await adminService.axiosInstance.get('/admin/dashboard/notices', {
        params: {
          scope: 'org',
          limit: 100,
        }
      });
      
      if (response.data?.data?.items || response.data?.items) {
        const items = response.data?.data?.items || response.data?.items;
        console.log('📋 [ADMIN] Loaded notices:', items.length);
        setNotices(items);
        setPagination({
          total: items.length,
          page: 1,
          limit: 100,
          has_more: false,
          total_pages: 1,
        });
      } else {
        // Fallback to mock data for development
        console.log('📋 [ADMIN] Backend not ready, using mock notices');
        const mockNotices: Notice[] = [
          {
            id: '1',
            text: null,
            attachments: [{
              id: 'photo_1',
              url: 'https://via.placeholder.com/800x600/4CAF50/FFFFFF?text=Assembly+Work+Photo',
              thumbnailUrl: 'https://via.placeholder.com/300x200/4CAF50/FFFFFF?text=Assembly',
              mime: 'image/jpeg',
              sizeBytes: 1024000,
              width: 1920,
              height: 1080,
              createdAt: new Date().toISOString(),
            }],
            visibilityScope: 'org',
            createdAt: new Date().toISOString(),
            activityType: 'task1',
            activityName: 'Task 1',
            authorUserId: 'user_1',
          },
          {
            id: '2',
            photo_url: 'https://via.placeholder.com/800x600/2196F3/FFFFFF?text=Quality+Check+Photo',
            thumbnail_url: 'https://via.placeholder.com/300x200/2196F3/FFFFFF?text=Quality',
            user_info: {
              id: '2',
              username: 'jane_smith',
              name: 'Jane Smith',
            },
            activity_info: {
              id: 'activity_2',
              type: 'quality_task',
              name: 'Quality Check',
              start_time: new Date().toISOString(),
              status: 'completed',
            },
            upload_metadata: {
              upload_time: new Date(Date.now() - 3600000).toISOString(),
              context: 'activity_requirement',
              file_size: 2048000,
              width: 1920,
              height: 1080,
              mime_type: 'image/jpeg',
            },
          },
          {
            id: '3',
            photo_url: 'https://via.placeholder.com/800x600/FF9800/FFFFFF?text=Walking+Activity+Photo',
            thumbnail_url: 'https://via.placeholder.com/300x200/FF9800/FFFFFF?text=Walking',
            user_info: {
              id: '3',
              username: 'mike_wilson',
              name: 'Mike Wilson',
            },
            activity_info: {
              id: 'activity_3',
              type: 'walking',
              name: 'Walking',
              start_time: new Date().toISOString(),
              status: 'active',
            },
            upload_metadata: {
              upload_time: new Date(Date.now() - 7200000).toISOString(),
              context: 'activity_requirement',
              file_size: 1536000,
              width: 1920,
              height: 1080,
              mime_type: 'image/jpeg',
            },
          },
        ];
        setPictures(mockPictures);
        setPagination({
          total: mockPictures.length,
          page: 1,
          limit: 20,
          has_more: false,
          total_pages: 1,
        });
      }
    } catch (error) {
      console.error('Load pictures error:', error);
      Alert.alert('Error', 'Failed to load pictures');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadNotices();
    setRefreshing(false);
  };

  const handleLoadMore = () => {
    if (pagination.has_more && !loading) {
      loadPictures(pagination.page + 1, filters);
    }
  };

  const handlePicturePress = (picture: DashboardPicture) => {
    setSelectedPicture(picture);
    setShowLightbox(true);
    // Load full-size image if not already loaded
    if (!imageUrls[picture.id]?.full) {
      loadFullImage(picture.id);
    }
  };

  const loadThumbnailImage = async (pictureId: string) => {
    if (loadingImages[pictureId] || imageUrls[pictureId]?.thumbnail) {
      return; // Already loading or loaded
    }

    setLoadingImages(prev => ({ ...prev, [pictureId]: true }));
    
    try {
      const adminService = getAdminService();
      const imageUrl = await adminService.getDashboardPictureThumbnail(pictureId);
      
      setImageUrls(prev => ({
        ...prev,
        [pictureId]: { ...prev[pictureId], thumbnail: imageUrl }
      }));
      
      console.log(`Thumbnail loaded for picture ${pictureId}`);
    } catch (error) {
      console.error(`Failed to load thumbnail for picture ${pictureId}:`, error);
    } finally {
      setLoadingImages(prev => ({ ...prev, [pictureId]: false }));
    }
  };

  const loadFullImage = async (pictureId: string) => {
    if (loadingImages[`${pictureId}_full`] || imageUrls[pictureId]?.full) {
      return; // Already loading or loaded
    }

    setLoadingImages(prev => ({ ...prev, [`${pictureId}_full`]: true }));
    
    try {
      const adminService = getAdminService();
      const imageUrl = await adminService.getDashboardPictureFile(pictureId);
      
      setImageUrls(prev => ({
        ...prev,
        [pictureId]: { ...prev[pictureId], full: imageUrl }
      }));
      
      console.log(`Full image loaded for picture ${pictureId}`);
    } catch (error) {
      console.error(`Failed to load full image for picture ${pictureId}:`, error);
    } finally {
      setLoadingImages(prev => ({ ...prev, [`${pictureId}_full`]: false }));
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const renderNoticeItem = (notice: Notice, index: number) => {
    const hasPhoto = notice.attachments && notice.attachments.length > 0;
    
    // Fix image URLs: Replace a stored LAN address with the current backend URL
    let photoUrl = hasPhoto ? notice.attachments![0].url : null;
    let thumbnailUrl = hasPhoto ? notice.attachments![0].thumbnailUrl : null;
    
    if (photoUrl) {
      photoUrl = photoUrl.replace(/^http:\/\/\d+\.\d+\.\d+\.\d+:8000/, getActiveBackendUrl());
    }
    if (thumbnailUrl) {
      thumbnailUrl = thumbnailUrl.replace(/^http:\/\/\d+\.\d+\.\d+\.\d+:8000/, getActiveBackendUrl());
    }
    
    const hasText = notice.text && notice.text.trim().length > 0;
    
    // Debug logging
    if (index === 0) {
      console.log('📸 [ADMIN NOTICE] First notice:', {
        id: notice.id,
        hasPhoto,
        photoUrl,
        thumbnailUrl,
        activityName: notice.activityName,
        author: (notice as any).author,
      });
    }
    
    return (
      <TouchableOpacity
        key={`${notice.id}-${index}`}
        style={styles.pictureItem}
        onPress={() => {
          setSelectedPicture({
            id: notice.id,
            photo_url: photoUrl || '', // Already has corrected URL
            thumbnail_url: thumbnailUrl || '', // Already has corrected URL
            user_info: {
              id: notice.authorUserId || '',
              username: (notice as any).author?.username || 'Unknown',
              name: (notice as any).author?.fullName || 'Unknown User',
            },
            activity_info: {
              id: notice.activityId || '',
              type: notice.activityType || '',
              name: notice.activityName || 'Unknown Activity',
              start_time: notice.createdAt,
              status: 'active',
            },
            upload_metadata: {
              upload_time: notice.createdAt,
              context: 'notice',
              file_size: hasPhoto ? (notice.attachments![0].sizeBytes || 0) : 0,
              width: hasPhoto ? (notice.attachments![0].width || 0) : 0,
              height: hasPhoto ? (notice.attachments![0].height || 0) : 0,
              mime_type: hasPhoto ? (notice.attachments![0].mime || 'image/jpeg') : '',
            },
          });
          setShowLightbox(true);
        }}
      >
        <View style={styles.imageContainer}>
          {hasPhoto && (thumbnailUrl || photoUrl) ? (
            <Image
              source={{ uri: thumbnailUrl || photoUrl || '' }}
              style={styles.thumbnailImage}
              resizeMode="cover"
              onError={(error) => {
                console.log('❌ Failed to load image:', thumbnailUrl || photoUrl, error.nativeEvent.error);
              }}
              onLoad={() => {
                console.log('✅ Image loaded successfully:', thumbnailUrl || photoUrl);
              }}
            />
          ) : (
            <View style={[styles.imagePlaceholder, { backgroundColor: '#f0f0f0' }]}>
              <Icon name="comment" type="material" size={moderateScale(40)} color={MEDIUM_GRAY} />
              <Text style={styles.placeholderText}>Comment</Text>
            </View>
          )}
          
          <View style={styles.imageOverlay}>
            <Icon 
              name={hasPhoto ? 'camera' : 'comment'} 
              type="material"
              size={moderateScale(16)} 
              color={WHITE} 
            />
          </View>
        </View>
        
        <View style={styles.pictureInfo}>
          <Text style={styles.activityName} numberOfLines={1}>
            {notice.activityName || 'Unknown Activity'}
          </Text>
          <Text style={styles.userName} numberOfLines={1}>
            👤 {(notice as any).author?.username || 'Unknown'}
          </Text>
          {hasText && (
            <Text style={styles.noticeText} numberOfLines={2}>
              💬 {notice.text}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderPictureItem = (picture: DashboardPicture, index: number) => (
        <TouchableOpacity
          key={`${picture.id}-${index}`}
          style={styles.pictureItem}
          onPress={() => handlePicturePress(picture)}
        >
      <View style={styles.imageContainer}>
        {imageUrls[picture.id]?.thumbnail ? (
          <Image
            source={{ uri: imageUrls[picture.id].thumbnail }}
            style={styles.thumbnailImage}
            resizeMode="cover"
          />
        ) : loadingImages[picture.id] ? (
          <View style={styles.imagePlaceholder}>
            <ActivityIndicator size="small" color={PRIMARY_ORANGE} />
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : (
          <TouchableOpacity 
            style={styles.imagePlaceholder}
            onPress={() => loadThumbnailImage(picture.id)}
          >
            <Icon name="photo" size={moderateScale(40)} color={MEDIUM_GRAY} />
            <Text style={styles.placeholderText}>Tap to load</Text>
          </TouchableOpacity>
        )}
        
        <View style={styles.imageOverlay}>
          <Icon name="zoom-in" size={moderateScale(16)} color={WHITE} />
        </View>
      </View>
      
      <View style={styles.pictureInfo}>
        <Text style={styles.userName} numberOfLines={1}>
          {picture.user_info.name}
        </Text>
        <Text style={styles.activityName} numberOfLines={1}>
          {picture.activity_info.name}
        </Text>
        <Text style={styles.uploadTime} numberOfLines={1}>
          {new Date(picture.upload_metadata.upload_time).toLocaleDateString()}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderLightbox = () => (
    <Modal
      visible={showLightbox}
      animationType="fade"
      transparent={true}
      onRequestClose={() => setShowLightbox(false)}
    >
      <View style={styles.lightboxOverlay}>
        <TouchableOpacity
          style={styles.lightboxClose}
          onPress={() => setShowLightbox(false)}
        >
          <Icon name="close" size={24} color={WHITE} />
        </TouchableOpacity>
        
        {selectedPicture && (
          <ScrollView 
            style={styles.lightboxContent}
            contentContainerStyle={styles.lightboxScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.lightboxImageContainer}>
              {selectedPicture.photo_url ? (
                <Image
                  source={{ uri: selectedPicture.photo_url }}
                  style={styles.fullImage}
                  resizeMode="contain"
                />
              ) : loadingImages[`${selectedPicture.id}_full`] ? (
                <View style={styles.fullImagePlaceholder}>
                  <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
                  <Text style={styles.fullImageText}>Loading image...</Text>
                </View>
              ) : (
                <View style={styles.fullImagePlaceholder}>
                  <Icon name="photo" size={moderateScale(60)} color={MEDIUM_GRAY} />
                  <Text style={styles.fullImageText}>Image not loaded</Text>
                </View>
              )}
            </View>
            
            <View style={styles.lightboxInfo}>
              <Text style={styles.lightboxTitle}>Picture Details</Text>
              
              <View style={styles.lightboxDetail}>
                <Text style={styles.lightboxLabel}>User:</Text>
                <Text style={styles.lightboxValue}>
                  {selectedPicture.user_info.name} (@{selectedPicture.user_info.username})
                </Text>
              </View>
              
              <View style={styles.lightboxDetail}>
                <Text style={styles.lightboxLabel}>Activity:</Text>
                <Text style={styles.lightboxValue}>{selectedPicture.activity_info.name}</Text>
              </View>
              
              <View style={styles.lightboxDetail}>
                <Text style={styles.lightboxLabel}>Upload Time:</Text>
                <Text style={styles.lightboxValue}>
                  {new Date(selectedPicture.upload_metadata.upload_time).toLocaleString()}
                </Text>
              </View>
              
              <View style={styles.lightboxDetail}>
                <Text style={styles.lightboxLabel}>File Size:</Text>
                <Text style={styles.lightboxValue}>
                  {formatFileSize(selectedPicture.upload_metadata.file_size)}
                </Text>
              </View>
              
              <View style={styles.lightboxDetail}>
                <Text style={styles.lightboxLabel}>Dimensions:</Text>
                <Text style={styles.lightboxValue}>
                  {selectedPicture.upload_metadata.width} × {selectedPicture.upload_metadata.height}
                </Text>
              </View>
              
              <View style={styles.lightboxDetail}>
                <Text style={styles.lightboxLabel}>Context:</Text>
                <Text style={styles.lightboxValue}>
                  {selectedPicture.upload_metadata.context.replace('_', ' ')}
                </Text>
              </View>
            </View>
            
            {/* Close Button */}
            <TouchableOpacity
              style={styles.lightboxCloseButton}
              onPress={() => setShowLightbox(false)}
            >
              <Icon name="close" size={20} color={WHITE} />
              <Text style={styles.lightboxCloseButtonText}>Close</Text>
            </TouchableOpacity>
          </ScrollView>
        )}
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Picture Gallery</Text>
        <Text style={styles.headerSubtitle}>
          {pagination.total} pictures • Latest uploads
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
        {loading && notices.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={PRIMARY_ORANGE} />
            <Text style={styles.loadingText}>Loading notices...</Text>
          </View>
        ) : notices.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="notifications" size={48} color={MEDIUM_GRAY} />
            <Text style={styles.emptyText}>No notices found</Text>
            <Text style={styles.emptySubtext}>
              Notices (photos & comments) will appear here as users create them
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.picturesGrid}>
              {notices.map((notice, index) => renderNoticeItem(notice, index))}
            </View>
            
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

      {/* Lightbox Modal */}
      {renderLightbox()}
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
  picturesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: horizontalScale(20),
    paddingTop: verticalScale(20),
  },
  pictureItem: {
    width: imageSize,
    marginRight: horizontalScale(12),
    marginBottom: verticalScale(16),
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: imageSize * 0.75,
    backgroundColor: LIGHT_GRAY,
    borderRadius: moderateScale(12),
    overflow: 'hidden',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
    backgroundColor: LIGHT_GRAY,
  },
  thumbnailPlaceholder: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbnailText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(8),
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: moderateScale(8),
    borderTopRightRadius: moderateScale(12),
  },
  pictureInfo: {
    padding: horizontalScale(12),
  },
  userName: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: BLACK,
    marginBottom: verticalScale(2),
  },
  activityName: {
    fontSize: moderateScale(12),
    color: PRIMARY_ORANGE,
    marginBottom: verticalScale(2),
  },
  uploadTime: {
    fontSize: moderateScale(11),
    color: MEDIUM_GRAY,
  },
  noticeText: {
    fontSize: moderateScale(11),
    color: DARK_GRAY,
    marginTop: verticalScale(4),
    fontStyle: 'italic',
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
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: horizontalScale(20),
  },
  lightboxClose: {
    position: 'absolute',
    top: verticalScale(50),
    right: horizontalScale(20),
    zIndex: 1,
    padding: moderateScale(8),
  },
  lightboxContent: {
    width: '100%',
    maxHeight: '90%',
    backgroundColor: 'transparent',
  },
  lightboxScrollContent: {
    paddingBottom: verticalScale(20),
  },
  lightboxImageContainer: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(20),
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: '100%',
    height: verticalScale(400),
    backgroundColor: LIGHT_GRAY,
  },
  fullImagePlaceholder: {
    height: verticalScale(300),
    backgroundColor: LIGHT_GRAY,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImageText: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(12),
  },
  lightboxInfo: {
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    padding: horizontalScale(20),
  },
  lightboxTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: BLACK,
    marginBottom: verticalScale(16),
  },
  lightboxDetail: {
    marginBottom: verticalScale(12),
  },
  lightboxLabel: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: BLACK,
    marginBottom: verticalScale(4),
  },
  lightboxValue: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
  },
  lightboxCloseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(8),
    paddingVertical: verticalScale(12),
    paddingHorizontal: horizontalScale(20),
    marginTop: verticalScale(20),
  },
  lightboxCloseButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    marginLeft: horizontalScale(8),
  },
  imagePlaceholder: {
    flex: 1,
    backgroundColor: LIGHT_GRAY,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: imageSize * 0.75,
  },
  loadingText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(8),
  },
  placeholderText: {
    fontSize: moderateScale(12),
    color: MEDIUM_GRAY,
    marginTop: verticalScale(8),
  },
});

export default PictureGalleryTab;
