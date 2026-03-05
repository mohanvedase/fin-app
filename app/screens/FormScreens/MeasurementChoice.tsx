import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, ActivityIndicator, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function MeasurementChoice() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    const loadData = async () => {
      if (user?.email) {
        try {
          const data = await intakeFormApi.getIntakeForm(user.email);
          if (data && data.measurement_system) {
            // Optional: Auto-forward if already set. 
            // Commenting this out is often safer during dev so you can change your mind, 
            // but you can uncomment if you want the "resume" behavior.
            // navigation.navigate('WeightHeight', { measurementSystem: data.measurement_system });
          }
        } catch (e) {
          console.log('Error checking existing choice', e);
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };
    loadData();
  }, [user]);

  // --- SAVE DATA (POST) ---
  const handleSelect = async (system: 'imperial' | 'metric') => {
    if (!user?.email) return;
    
    setIsSaving(true);
    try {
      // 1. NEW API CALL: Use saveUserProfile
      // This saves to the user_profiles table
      await intakeFormApi.saveUserProfile(user.email.toLowerCase(), {
        measurement_system: system,
        // We do NOT mark the whole profile as complete yet, just this field
      });

      navigation.navigate('WeightHeight', { measurementSystem: system });
    } catch (error) {
      console.error('Error saving measurement system:', error);
      Alert.alert('Error', 'Could not save your selection. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <BackgroundWrapper>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      </BackgroundWrapper>
    );
  }

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.08} barHeight={8} style={{}} />
      <View style={styles.contentContainer}>
        <Text style={styles.mainTitle}>Preferred Measurement{'\n'} System</Text>
        <View style={styles.buttonContainer}>
          <TouchableOpacity 
            style={styles.measurementButton} 
            onPress={() => handleSelect('imperial')} 
            disabled={isSaving}
          >
            <Text style={styles.buttonText}>{isSaving ? '...' : 'Imperial'}</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.measurementButton} 
            onPress={() => handleSelect('metric')} 
            disabled={isSaving}
          >
            <Text style={styles.buttonText}>{isSaving ? '...' : 'Metric'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  mainTitle: { color: '#FFFFFF', textAlign: 'center', fontSize: screenWidth * 0.064, fontWeight: '700', marginBottom: 60 },
  buttonContainer: { flexDirection: 'row', gap: 20 },
  measurementButton: { width: screenWidth * 0.36, height: 50, borderRadius: 17.5, borderWidth: 1, borderColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '600' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});