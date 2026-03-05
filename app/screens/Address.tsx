import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  SafeAreaView,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { userApi, intakeFormApi } from '../api/client';

export default function AddressScreen() {
  const { isDarkMode } = useTheme();
  const { user } = useAuth();
  const navigation = useNavigation<any>();
  const [houseNumber, setHouseNumber] = useState('');
  const [street, setStreet] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingAddress, setCheckingAddress] = useState(true);

  // Check if user already has address information
  useEffect(() => {
    const loadExistingAddress = async () => {
      if (!user?.email) {
        setCheckingAddress(false);
        return;
      }

      try {
        // 1. FIX: Use 'getUserAddress' (GET) instead of 'saveAddress' (POST)
        // If you haven't added getUserAddress to client.ts yet, see the note below.
        const data = await intakeFormApi.getUserAddress(user.email.toLowerCase());

        // 2. If we found an address, pre-fill the form
        if (data && data.address) {
          setHouseNumber(data.address.house_number || '');
          setStreet(data.address.street || '');
          setCity(data.address.city || '');
          setPostalCode(data.address.postal_code || '');
          setCountry(data.address.country || '');
        }
      } catch (error) {
        // It's okay if 404/Empty, just means new user
        console.log('No existing address found, or error fetching.');
      } finally {
        setCheckingAddress(false);
      }
    };

    loadExistingAddress();
  }, [user?.email]);

  const handleContinue = async () => {
    if (!validateForm()) {
      Alert.alert('Error', 'Please fill in all fields correctly.');
      return;
    }

    if (!user?.email) {
      Alert.alert('Error', 'User email not found. Please log in again.');
      return;
    }

    setLoading(true);

    try {
      // OLD (Deleted): await intakeFormApi.updateIntakeForm(...)
      
      // NEW (Correct): Call the specific Address Saver
      await intakeFormApi.saveAddress(user.email.toLowerCase(), {
        house_number: houseNumber,
        street: street,
        city: city,
        postal_code: postalCode,
        country: country,
      });

      // Navigate to the next screen
      navigation.navigate('Payment'); 
    } catch (error) {
      console.error('Error saving address:', error);
      Alert.alert('Error', 'Failed to save address. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Add this validation function above handleContinue
  const validateForm = () => {
    // Basic validation: Check if fields are not empty
    if (!houseNumber.trim() || !street.trim() || !city.trim() || !postalCode.trim() || !country.trim()) {
      return false;
    }
    return true;
  };

  const handleBackToLogin = () => {
    navigation.navigate('Login');
  };

  if (checkingAddress) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#081A2F" />
        <LinearGradient
          colors={['#081A2F', '#0D2A4C', '#195295']}
          style={[styles.gradient, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={{ color: '#fff', fontSize: 16, marginTop: 10 }}>Loading...</Text>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#081A2F" />
      <LinearGradient
        colors={['#081A2F', '#0D2A4C', '#195295']}
        style={styles.gradient}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}>
        <SafeAreaView style={styles.safeAreaContent}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
            <ScrollView
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
              keyboardShouldPersistTaps="handled">
              <View style={styles.formContainer}>
                <Text style={styles.title}>Address</Text>

                <TextInput
                  style={styles.input}
                  placeholder="House Number"
                  placeholderTextColor="#B6C3D1"
                  value={houseNumber}
                  onChangeText={setHouseNumber}
                  autoCapitalize="none"
                  editable={!loading}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Street"
                  placeholderTextColor="#B6C3D1"
                  value={street}
                  onChangeText={setStreet}
                  autoCapitalize="words"
                  editable={!loading}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Postal code"
                  placeholderTextColor="#B6C3D1"
                  value={postalCode}
                  onChangeText={setPostalCode}
                  autoCapitalize="characters"
                  editable={!loading}
                />

                <TextInput
                  style={styles.input}
                  placeholder="City"
                  placeholderTextColor="#B6C3D1"
                  value={city}
                  onChangeText={setCity}
                  autoCapitalize="words"
                  editable={!loading}
                />

                <TextInput
                  style={styles.input}
                  placeholder="Country"
                  placeholderTextColor="#B6C3D1"
                  value={country}
                  onChangeText={setCountry}
                  autoCapitalize="words"
                  editable={!loading}
                />

                <TouchableOpacity
                  style={[styles.buttonMain, loading && styles.buttonDisabled]}
                  onPress={handleContinue}
                  disabled={loading}>
                  <Text style={styles.buttonMainText}>{loading ? 'Saving...' : 'Continue'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.backButton, loading && styles.buttonDisabled]}
                  onPress={handleBackToLogin}
                  disabled={loading}>
                  <Text style={styles.backButtonText}>Back to Login</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#081A2F',
  },
  gradient: {
    flex: 1,
  },
  safeAreaContent: {
    flex: 1,
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 40,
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
  buttonMain: {
    width: 300,
    height: 44,
    backgroundColor: '#111',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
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
  backButton: {
    width: 300,
    height: 44,
    backgroundColor: 'transparent',
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#fff',
    marginTop: 12,
    alignSelf: 'center',
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});