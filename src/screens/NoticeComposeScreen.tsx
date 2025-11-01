import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, Alert } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { MainStackParamList } from '@/navigation/types';
import { horizontalScale, verticalScale, moderateScale } from '@/utils/scaleUtils';
import { PRIMARY_ORANGE, DARK_GRAY, MEDIUM_GRAY, WHITE } from '@/constants/colors';
import { getUploadsService } from '@/services/Uploads';
import { getNoticesService } from '@/services/notices';

type NoticeComposeRoute = RouteProp<MainStackParamList, 'NoticeCompose'>;

const NoticeComposeScreen: React.FC = () => {
  const route = useRoute<NoticeComposeRoute>();
  const navigation = useNavigation();
  const localUri = route.params?.localUri;
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onCancel = () => {
    navigation.goBack();
  };

  const onPost = async () => {
    try {
      const trimmed = (text || '').trim();
      if (!localUri && !trimmed) {
        Alert.alert('Empty', 'Add a comment or attach a photo.');
        return;
      }
      setSubmitting(true);
      const notices = getNoticesService();
      if (localUri) {
        const uploads = getUploadsService();
        const file = { uri: localUri, type: 'image/jpeg', name: `photo_${Date.now()}.jpg`, size: 0 } as any;
        const resp = await uploads.uploadPhoto(file, 'notify');
        if (!resp.success || !resp.data?.image_id) {
          Alert.alert('Error', 'Failed to upload photo.');
          setSubmitting(false);
          return;
        }
        await notices.createNotice({
          text: trimmed ? trimmed : undefined,
          mediaIds: [resp.data.image_id],
          visibilityScope: 'org',
        });
      } else {
        await notices.createNotice({
          text: trimmed,
          visibilityScope: 'org',
        });
      }
      Alert.alert('Posted', 'Your notice has been posted.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', 'Failed to post notice.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {localUri ? (
        <Image source={{ uri: localUri }} style={styles.preview} />
      ) : (
        <Text style={styles.missing}>No photo attached.</Text>
      )}
      <Text style={styles.title}>Add a comment (optional)</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Type your comment..."
        multiline
        maxLength={1000}
        style={styles.input}
      />
      <Text style={styles.counter}>{text.length}/1000</Text>
      <View style={styles.actions}>
        <TouchableOpacity style={[styles.button, styles.secondary]} onPress={onCancel} disabled={submitting}>
          <Text style={styles.secondaryText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.primary]} onPress={onPost} disabled={submitting}>
          <Text style={styles.primaryText}>{submitting ? 'Posting...' : 'Post'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
    padding: horizontalScale(16),
  },
  preview: {
    width: '100%',
    height: verticalScale(220),
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(12),
  },
  missing: {
    color: MEDIUM_GRAY,
    marginBottom: verticalScale(12),
  },
  title: {
    fontSize: moderateScale(16),
    fontWeight: '700',
    color: DARK_GRAY,
    marginBottom: verticalScale(8),
  },
  input: {
    minHeight: verticalScale(120),
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: moderateScale(8),
    padding: horizontalScale(12),
    textAlignVertical: 'top',
    color: DARK_GRAY,
  },
  counter: {
    textAlign: 'right',
    color: MEDIUM_GRAY,
    fontSize: moderateScale(12),
    marginTop: verticalScale(6),
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: verticalScale(12),
  },
  button: {
    paddingVertical: verticalScale(10),
    paddingHorizontal: horizontalScale(16),
    borderRadius: moderateScale(8),
    marginLeft: horizontalScale(8),
  },
  primary: {
    backgroundColor: PRIMARY_ORANGE,
  },
  primaryText: {
    color: WHITE,
    fontWeight: '700',
  },
  secondary: {
    backgroundColor: '#f1f1f1',
  },
  secondaryText: {
    color: '#333',
    fontWeight: '700',
  },
});

export default NoticeComposeScreen;

