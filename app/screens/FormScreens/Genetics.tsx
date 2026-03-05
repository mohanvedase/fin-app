import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function Genetics({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Added Waist and Hip state
  const [wristCircumference, setWristCircumference] = useState('');
  const [ankleCircumference, setAnkleCircumference] = useState('');
  const [waistCircumference, setWaistCircumference] = useState('');
  const [hipCircumference, setHipCircumference] = useState('');

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    const loadFormData = async () => {
      if (!user?.email) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (data) {
            // Note: Data might be directly on the object OR inside a body_measurements array/object
            // We check both for safety
            setWristCircumference(data.wrist_circumference || '');
            setAnkleCircumference(data.ankle_circumference || '');
            setWaistCircumference(data.waist_circumference || data.waist || '');
            setHipCircumference(data.hip_circumference || data.hip || '');
        }
      } catch (error) {
        console.error('Error loading form data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadFormData();
  }, [user?.email]);

  // --- SAVE DATA (POST) ---
  const handleNext = async () => {
    if (!user?.email) return;

    try {
      setIsSaving(true);

      // Save all 4 measurements to the 'body_measurements' table
      await intakeFormApi.saveGeneticsData(user.email.toLowerCase(), {
        wrist_circumference: wristCircumference,
        ankle_circumference: ankleCircumference,
        waist_circumference: waistCircumference, // Now included
        hip_circumference: hipCircumference,     // Now included
      });

      navigation.navigate('CurrentProgram', {
        ...previousParams,
        genetics: {
          wristCircumference,
          ankleCircumference,
          waistCircumference,
          hipCircumference
        },
      });
    } catch (error) {
      console.error('Error saving genetics data:', error);
      Alert.alert('Error', 'Could not save your data. Please try again.');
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
      <ProgressBar progress={0.5} barHeight={8} />
      <ScrollView contentContainerStyle={styles.contentContainer}>
        
        <Text style={styles.title}>Body Measurements</Text>
        <Text style={styles.subtitle}>Enter your measurements in inches or cm</Text>

        {/* Wrist */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Wrist Circumference</Text>
          <TextInput
            style={styles.input}
            value={wristCircumference}
            onChangeText={setWristCircumference}
            placeholder="e.g. 6.5"
            placeholderTextColor="#999"
            keyboardType="numeric"
          />
        </View>

        {/* Ankle */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Ankle Circumference</Text>
          <TextInput
            style={styles.input}
            value={ankleCircumference}
            onChangeText={setAnkleCircumference}
            placeholder="e.g. 8.5"
            placeholderTextColor="#999"
            keyboardType="numeric"
          />
        </View>

        {/* Waist - NEW */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Waist Circumference</Text>
          <TextInput
            style={styles.input}
            value={waistCircumference}
            onChangeText={setWaistCircumference}
            placeholder="e.g. 32"
            placeholderTextColor="#999"
            keyboardType="numeric"
          />
        </View>

        {/* Hip - NEW */}
        <View style={styles.inputContainer}>
          <Text style={styles.label}>Hip Circumference</Text>
          <TextInput
            style={styles.input}
            value={hipCircumference}
            onChangeText={setHipCircumference}
            placeholder="e.g. 38"
            placeholderTextColor="#999"
            keyboardType="numeric"
          />
        </View>

        <TouchableOpacity 
          style={styles.nextButton} 
          onPress={handleNext}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.nextButtonText}>Next</Text>
          )}
        </TouchableOpacity>

      </ScrollView>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  contentContainer: { padding: 24, paddingBottom: 50 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginTop: 20 },
  subtitle: { fontSize: 14, color: '#ccc', textAlign: 'center', marginBottom: 30 },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 16, color: '#fff', marginBottom: 8, fontWeight: '600' },
  input: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)'
  },
  nextButton: {
    backgroundColor: '#C7312B',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20
  },
  nextButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' }
});