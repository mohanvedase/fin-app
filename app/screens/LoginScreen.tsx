import React, { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  SafeAreaView,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { userApi, intakeFormApi } from '../api/client';

export default function LoginScreen() {
  const { isDarkMode } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptPolicy, setAcceptPolicy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  
  const navigation = useNavigation<any>();
  const { setUser } = useAuth();
  const route = useRoute<any>();
  const initialMode = route.params?.mode === 'signup';
  const [isSignup, setIsSignup] = useState(initialMode);

  // Display processing overlay during API operations
  const renderProcessingOverlay = () => {
    if (!loading) return null;

    return (
      <View style={styles.processingOverlay}>
        <View style={styles.processingContainer}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.processingText}>{processingStep || 'Processing...'}</Text>
        </View>
      </View>
    );
  };

  const handleSubmit = async () => {
    // 1. Basic Validation
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (isSignup) {
      if (!fullName || !phoneNumber) {
        Alert.alert('Error', 'Please fill in all fields');
        return;
      }
      if (!acceptPolicy) {
        Alert.alert('Required', 'You must accept the Privacy Policy to sign up.');
        return;
      }
    }

    setLoading(true);

    try {
      if (isSignup) {
        // ==========================
        //       SIGN UP FLOW
        // ==========================
        setProcessingStep('Creating your account...');

        const userId = `user_${Date.now().toString(36)}_${Math.random().toString(36).substr(2, 5)}`;
        
        // FIX: We use 'as any' here so TypeScript allows us to add 'password'
        // which might not be in your strict User interface.
        const userData = {
          user_id: userId,
          email: email.toLowerCase(),
          full_name: fullName,
          phone_number: phoneNumber,
          password: password, // ✅ SENDING PASSWORD TO BACKEND
          is_signup_only: true,
        } as any; 

        console.log('Creating user with data:', JSON.stringify(userData));

        try {
          // Create User
          const createdUser = await userApi.createUser(userData);
          
          console.log('User created:', JSON.stringify(createdUser));

          setProcessingStep('Initializing profile...');
          await intakeFormApi.initializeForm(email.toLowerCase());

          // Save credentials for auto login next time
          await AsyncStorage.setItem('authCredentials', JSON.stringify({
             email: email.toLowerCase(), 
             password, 
             userId, 
             fullName, 
             phoneNumber 
          }));

          // Mark as "New User" (Needs Form)
          await AsyncStorage.setItem('intakeStatus', 'incomplete');

          setProcessingStep('Success!');

          // Trigger Navigation
          // We set the user context, which will flip the navigator switch
          setUser({
            uid: userId,
            email: email.toLowerCase(),
            displayName: fullName,
            phoneNumber: phoneNumber,
          });
          // 👇 ADD THIS LINE HERE 👇
          // This forces the app to jump to Payment immediately after logging in
          navigation.navigate('Greetings');
        } catch (error: any) {
          console.error('Signup API error:', error);
          if (error.message && error.message.includes('400')) {
             Alert.alert('Account Exists', 'This email is already in use. Please log in instead.');
          } else {
             throw error;
          }
        }

      } else {
        // ==========================
        //        LOGIN FLOW
        // ==========================
        setProcessingStep('Verifying credentials...');

        try {
          // 1. SECURE LOGIN (Checks password via backend)
          const loginResponse = await userApi.login({
            username: email.toLowerCase(),
            password: password
          });

          // If code reaches here, Password is CORRECT.
          console.log('Login successful:', JSON.stringify(loginResponse));
          
          setProcessingStep('Checking profile status...');

          // 2. CHECK STATUS (Has user finished the form?)
          const status = await intakeFormApi.checkIntakeStatus(email.toLowerCase());
          
          if (status.is_complete) {
            await AsyncStorage.setItem('intakeStatus', 'complete');
          } else {
            await AsyncStorage.setItem('intakeStatus', 'incomplete');
          }

          // 3. Store Credentials (Token + User Info)
          await AsyncStorage.setItem(
            'authCredentials',
            JSON.stringify({
              email: email.toLowerCase(),
              password, 
              userId: loginResponse.user_id,
              token: loginResponse.access_token
            })
          );

          setProcessingStep('Success!');

          // 4. TRIGGER NAVIGATION
          setUser({
            uid: loginResponse.user_id,
            email: loginResponse.email,
            displayName: fullName, // Optional, might be empty on login but that's ok
            phoneNumber: phoneNumber,
            // We do NOT put the token here to avoid type errors in Context
          });

        } catch (error: any) {
          console.error('Login error:', error);
          // 401 means Unauthorized (Wrong Password)
          if (error.response?.status === 401 || (error.message && error.message.includes('401'))) {
             Alert.alert('Login Failed', 'Incorrect email or password.');
          } else if (error.message && (error.message.includes('404'))) {
             Alert.alert('Login Failed', 'User not found. Please sign up.');
          } else {
             Alert.alert('Login Failed', 'Server error or invalid credentials.');
          }
        }
      }
    } catch (error) {
      console.error('Auth error:', error);
      Alert.alert('Error', 'Connection problem. Please try again.');
    } finally {
      setLoading(false);
      setProcessingStep('');
    }
  };

  const handleForgotPassword = async () => {
    if (!email) {
      Alert.alert('Forgot Password', 'Please enter your email address above first.');
      return;
    }
    Alert.alert(
      'Password Reset',
      'If your email exists in our system, a password reset link will be sent to your inbox.'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={['#081A2F', '#0D2A4C', '#195295']}
        style={styles.gradient}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled">
            <View style={styles.container}>
              <Text style={styles.title}>{isSignup ? 'Signup' : 'Login'}</Text>
              {isSignup && (
                <TextInput
                  style={styles.input}
                  placeholder="Full Name"
                  placeholderTextColor="#B6C3D1"
                  value={fullName}
                  onChangeText={setFullName}
                  autoCapitalize="words"
                  editable={!loading}
                />
              )}
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor="#B6C3D1"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!loading}
              />
              {isSignup && (
                <TextInput
                  style={styles.input}
                  placeholder="Phone Number"
                  placeholderTextColor="#B6C3D1"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  keyboardType="phone-pad"
                  editable={!loading}
                />
              )}
              <View style={styles.inputPasswordContainer}>
                <TextInput
                  style={[styles.input, { marginBottom: 0, flex: 1 }]}
                  placeholder="Password"
                  placeholderTextColor="#B6C3D1"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  editable={!loading}
                />
                <TouchableOpacity
                  style={styles.eyeIcon}
                  onPress={() => setShowPassword(!showPassword)}
                  disabled={loading}>
                  <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={22} color="#B6C3D1" />
                </TouchableOpacity>
              </View>
              {isSignup && (
                <TouchableOpacity
                  style={styles.privacyRow}
                  onPress={() => setAcceptPolicy(!acceptPolicy)}
                  activeOpacity={0.8}
                  disabled={loading}>
                  <Ionicons
                    name={acceptPolicy ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={acceptPolicy ? '#4ade80' : '#fff'}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.privacyText}>
                    By continuing you accept our <Text style={styles.link}>Privacy Policy</Text>
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.buttonMain, loading && styles.buttonDisabled]}
                onPress={handleSubmit}
                disabled={loading}>
                <Text style={styles.buttonMainText}>
                  {loading ? 'Processing...' : isSignup ? 'Signup' : 'Login'}
                </Text>
              </TouchableOpacity>
              {!isSignup && (
                <TouchableOpacity
                  style={styles.forgotPasswordButton}
                  onPress={handleForgotPassword}
                  disabled={loading}>
                  <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                </TouchableOpacity>
              )}
              <View style={styles.switchRow}>
                <Text style={styles.switchText}>
                  {isSignup ? 'Already have an account? ' : "Don't have an account? "}
                </Text>
                <TouchableOpacity onPress={() => setIsSignup(!isSignup)} disabled={loading}>
                  <Text style={styles.switchLink}>{isSignup ? 'Login' : 'Sign Up'}</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.signInWithText}>
                {isSignup ? 'Sign Up with' : 'Sign in with'}
              </Text>
              <View style={styles.socialRow}>
                <TouchableOpacity disabled={loading}>
                  <Image source={require('../assets/apple.png')} style={styles.socialIcon} />
                </TouchableOpacity>
                <TouchableOpacity disabled={loading}>
                  <Image source={require('../assets/facebook.png')} style={styles.socialIcon} />
                </TouchableOpacity>
                <TouchableOpacity disabled={loading}>
                  <Image source={require('../assets/google.png')} style={styles.socialIcon} />
                </TouchableOpacity>
              </View>
              <Image
                source={require('../assets/cymron-logo.png')}
                style={styles.cymronLogo}
                resizeMode="contain"
              />
            </View>
          </ScrollView>
          {renderProcessingOverlay()}
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#081A2F',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  gradient: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 28,
    marginTop: 10,
    alignSelf: 'center',
  },
  input: {
    width: 300,
    height: 44,
    backgroundColor: '#0D2A4C',
    borderRadius: 22,
    paddingHorizontal: 20,
    color: '#fff',
    fontSize: 16,
    marginBottom: 18,
    alignSelf: 'center',
  },
  inputPasswordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 300,
    marginBottom: 18,
    backgroundColor: '#0D2A4C',
    borderRadius: 22,
    paddingRight: 10,
  },
  eyeIcon: {
    padding: 8,
  },
  buttonMain: {
    width: 300,
    height: 44,
    backgroundColor: '#111',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 10,
    alignSelf: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#666',
    opacity: 0.7,
  },
  buttonMainText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  forgotPasswordButton: {
    alignSelf: 'center',
    marginBottom: 10,
  },
  forgotPasswordText: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 2,
    textDecorationLine: 'underline',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  switchText: {
    color: '#fff',
    fontSize: 14,
  },
  switchLink: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
    textDecorationLine: 'underline',
    marginLeft: 2,
  },
  signInWithText: {
    color: '#fff',
    fontSize: 14,
    marginBottom: 10,
    marginTop: 10,
    textAlign: 'center',
  },
  socialRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 30,
    gap: 18,
  },
  socialIcon: {
    width: 25,
    height: 25,
    marginHorizontal: 8,
  },
  cymronLogo: {
    width: 160,
    height: 60,
    alignSelf: 'center',
    marginTop: 10,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    marginLeft: 0,
    alignSelf: 'flex-start',
    paddingLeft: 10,
    paddingVertical: 4,
  },
  privacyText: {
    color: '#fff',
    fontSize: 12,
    marginLeft: 6,
  },
  link: {
    textDecorationLine: 'underline',
    color: '#fff',
    fontWeight: 'bold',
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  processingContainer: {
    backgroundColor: '#195295',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
    width: '80%',
  },
  processingText: {
    color: '#fff',
    fontSize: 16,
    marginTop: 10,
    textAlign: 'center',
  },
});