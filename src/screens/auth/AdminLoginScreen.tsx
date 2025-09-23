import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { secureTokenStorage } from '@/utils/secureStorage';

interface AdminLoginScreenProps {
  navigation: any;
}

const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleAdminLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter both username and password');
      return;
    }

    setIsLoading(true);
    try {
      const adminService = getAdminService();
      const response = await adminService.adminLogin({
        username: username.trim(),
        password: password.trim(),
      });

      if (response.success) {
        // Store admin session token
        console.log('Admin login successful:', response.data);
        
        // Store admin token for API calls
        const adminToken = response.data?.access_token;
        if (adminToken) {
          // Store in secure storage for persistence
          await secureTokenStorage.setItem('admin_token', adminToken);
          console.log('Admin token stored successfully:', adminToken.substring(0, 20) + '...');
          
          // Verify token was stored
          const storedToken = await secureTokenStorage.getItem('admin_token');
          console.log('Admin token verification:', storedToken ? 'STORED' : 'NOT STORED');
        } else {
          console.error('No admin token in response:', response.data);
        }
        
        // Navigate to admin dashboard
        navigation.navigate('AdminDashboard');
      } else {
        Alert.alert('Login Failed', response.error || 'Invalid admin credentials');
      }
    } catch (error) {
      console.error('Admin login error:', error);
      Alert.alert('Error', 'Failed to connect to server. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackToUserLogin = () => {
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackToUserLogin}
            >
              <Icon name="arrow-back" size={24} color={WHITE} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Admin Login</Text>
            <View style={styles.placeholder} />
          </View>

          {/* Logo/Icon */}
          <View style={styles.logoContainer}>
            <View style={styles.adminIconContainer}>
              <Icon name="admin-panel-settings" size={60} color={PRIMARY_ORANGE} />
            </View>
            <Text style={styles.logoText}>TimeTracker</Text>
            <Text style={styles.adminSubtext}>Administrator Access</Text>
          </View>

          {/* Login Form */}
          <View style={styles.formContainer}>
            <View style={styles.inputContainer}>
              <Icon name="person" size={20} color={MEDIUM_GRAY} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Admin Username"
                placeholderTextColor={MEDIUM_GRAY}
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
            </View>

            <View style={styles.inputContainer}>
              <Icon name="lock" size={20} color={MEDIUM_GRAY} style={styles.inputIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Admin Password"
                placeholderTextColor={MEDIUM_GRAY}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Icon
                  name={showPassword ? 'visibility' : 'visibility-off'}
                  size={20}
                  color={MEDIUM_GRAY}
                />
              </TouchableOpacity>
            </View>

            {/* Login Button */}
            <TouchableOpacity
              style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
              onPress={handleAdminLogin}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color={WHITE} size="small" />
              ) : (
                <>
                  <Icon name="login" size={20} color={WHITE} />
                  <Text style={styles.loginButtonText}>🔐 Admin Login</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Back to User Login */}
            <TouchableOpacity
              style={styles.backToUserButton}
              onPress={handleBackToUserLogin}
              disabled={isLoading}
            >
              <Text style={styles.backToUserText}>
                ← Back to User Login
              </Text>
            </TouchableOpacity>
          </View>

          {/* Info Section */}
          <View style={styles.infoContainer}>
            <Text style={styles.infoText}>
              Admin access allows you to manage activities for users.
            </Text>
            <Text style={styles.infoSubtext}>
              Contact your system administrator for credentials.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_GRAY,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingHorizontal: horizontalScale(20),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: verticalScale(20),
  },
  backButton: {
    padding: moderateScale(8),
  },
  headerTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: WHITE,
  },
  placeholder: {
    width: moderateScale(40),
  },
  logoContainer: {
    alignItems: 'center',
    marginVertical: verticalScale(40),
  },
  adminIconContainer: {
    width: moderateScale(100),
    height: moderateScale(100),
    borderRadius: moderateScale(50),
    backgroundColor: WHITE,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: verticalScale(20),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  logoText: {
    fontSize: moderateScale(28),
    fontWeight: 'bold',
    color: WHITE,
    marginBottom: verticalScale(5),
  },
  adminSubtext: {
    fontSize: moderateScale(16),
    color: MEDIUM_GRAY,
    fontWeight: '500',
  },
  formContainer: {
    marginBottom: verticalScale(30),
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WHITE,
    borderRadius: moderateScale(12),
    marginBottom: verticalScale(16),
    paddingHorizontal: horizontalScale(16),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  inputIcon: {
    marginRight: horizontalScale(12),
  },
  textInput: {
    flex: 1,
    fontSize: moderateScale(16),
    color: BLACK,
    paddingVertical: verticalScale(16),
  },
  eyeIcon: {
    padding: moderateScale(4),
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRIMARY_ORANGE,
    borderRadius: moderateScale(12),
    paddingVertical: verticalScale(16),
    marginTop: verticalScale(10),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  loginButtonDisabled: {
    backgroundColor: MEDIUM_GRAY,
  },
  loginButtonText: {
    color: WHITE,
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    marginLeft: horizontalScale(8),
  },
  backToUserButton: {
    alignItems: 'center',
    marginTop: verticalScale(20),
  },
  backToUserText: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(14),
    textDecorationLine: 'underline',
  },
  infoContainer: {
    alignItems: 'center',
    marginTop: verticalScale(20),
  },
  infoText: {
    color: LIGHT_GRAY,
    fontSize: moderateScale(14),
    textAlign: 'center',
    marginBottom: verticalScale(8),
  },
  infoSubtext: {
    color: MEDIUM_GRAY,
    fontSize: moderateScale(12),
    textAlign: 'center',
  },
});

export default AdminLoginScreen;
