import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
  Alert,
  ActivityIndicator
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function Strength2({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};
  
  // --- STATE ---
  const [exerciseData, setExerciseData] = useState({
    benchPress: { weight: '', reps: '' },
    backSquat: { weight: '', reps: '' },
    chinUp: { weight: '', reps: '' },
    deadlift: { weight: '', reps: '' },
    overheadPress: { weight: '', reps: '' },
  });
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // --- 1. LOAD DATA ---
  useEffect(() => {
    const loadFormData = async () => {
      if (!user?.email) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (data) {
          setExerciseData({
            benchPress: {
              weight: data.bench_press_weight ? data.bench_press_weight.toString() : '',
              reps: data.bench_press_reps ? data.bench_press_reps.toString() : '',
            },
            backSquat: {
              weight: data.squat_weight ? data.squat_weight.toString() : '',
              reps: data.squat_reps ? data.squat_reps.toString() : '',
            },
            chinUp: {
              weight: data.chin_up_weight ? data.chin_up_weight.toString() : '',
              reps: data.chin_up_reps ? data.chin_up_reps.toString() : '',
            },
            deadlift: {
              weight: data.deadlift_weight ? data.deadlift_weight.toString() : '',
              reps: data.deadlift_reps ? data.deadlift_reps.toString() : '',
            },
            overheadPress: {
              weight: data.overhead_press_weight ? data.overhead_press_weight.toString() : '',
              reps: data.overhead_press_reps ? data.overhead_press_reps.toString() : '',
            },
          });
        }
      } catch (error) {
        console.error('Error loading form data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadFormData();
  }, [user?.email]);

  // --- HELPER FUNCTION (Must be inside the component) ---
  const handleInputChange = (exercise: string, field: string, value: string) => {
    setExerciseData((prev) => ({
      ...prev,
      [exercise]: {
        ...prev[exercise as keyof typeof prev],
        [field]: value,
      },
    }));
  };

  // --- 2. SAVE DATA ---
  const handleNext = async () => {
    if (!user?.email) return;

    try {
      setIsSaving(true);
      
      // Save measurements
      await intakeFormApi.saveStrengthMeasurements(user.email.toLowerCase(), {
        squat_weight: exerciseData.backSquat.weight,
        squat_reps: exerciseData.backSquat.reps,
        bench_press_weight: exerciseData.benchPress.weight,
        bench_press_reps: exerciseData.benchPress.reps,
        deadlift_weight: exerciseData.deadlift.weight,
        deadlift_reps: exerciseData.deadlift.reps,
        overhead_press_weight: exerciseData.overheadPress.weight,
        overhead_press_reps: exerciseData.overheadPress.reps,
        chin_up_weight: exerciseData.chinUp.weight,
        chin_up_reps: exerciseData.chinUp.reps,
      });

      // Update completion flag
      await intakeFormApi.updateIntakeForm(user.email.toLowerCase(), {
        strength2_completed: true,
        strength1_completed: true 
      });

      navigation.navigate('Goals', {
        ...previousParams,
        exerciseData,
      });
    } catch (error) {
      console.error('Error saving strength measurements:', error);
      Alert.alert('Error', 'Could not save your measurements. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <BackgroundWrapper>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </BackgroundWrapper>
    );
  }

  // --- 3. RENDER UI ---
  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.24} barHeight={8} style={{}} />
      <View style={styles.mainContainer}>
        <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollView}>
          <View style={styles.contentContainer}>
            
            {/* 1. Barbell Bench Press */}
            <View style={styles.exerciseContainer}>
              <Text style={styles.exerciseTitle}>Barbell Bench Press</Text>
              <TextInput
                style={styles.input}
                value={exerciseData.benchPress.weight}
                onChangeText={(value) => handleInputChange('benchPress', 'weight', value)}
                placeholder="Weight"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
              <TextInput
                style={styles.input}
                value={exerciseData.benchPress.reps}
                onChangeText={(value) => handleInputChange('benchPress', 'reps', value)}
                placeholder="Reps"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
            </View>

            {/* 2. Back Squat */}
            <View style={styles.exerciseContainer}>
              <Text style={styles.exerciseTitle}>Back Squat</Text>
              <TextInput
                style={styles.input}
                value={exerciseData.backSquat.weight}
                onChangeText={(value) => handleInputChange('backSquat', 'weight', value)}
                placeholder="Weight"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
              <TextInput
                style={styles.input}
                value={exerciseData.backSquat.reps}
                onChangeText={(value) => handleInputChange('backSquat', 'reps', value)}
                placeholder="Reps"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
            </View>

            {/* 3. Chin Up */}
            <View style={styles.exerciseContainer}>
              <View style={styles.exerciseTitleRow}>
                <Text style={styles.exerciseTitle}>Chin Up</Text>
              </View>
              <TextInput
                style={styles.input}
                value={exerciseData.chinUp.weight}
                onChangeText={(value) => handleInputChange('chinUp', 'weight', value)}
                placeholder="Weight (addition to bodyweight)"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
              <TextInput
                style={styles.input}
                value={exerciseData.chinUp.reps}
                onChangeText={(value) => handleInputChange('chinUp', 'reps', value)}
                placeholder="Reps"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
            </View>

            {/* 4. Deadlift */}
            <View style={styles.exerciseContainer}>
              <Text style={styles.exerciseTitle}>Deadlift</Text>
              <TextInput
                style={styles.input}
                value={exerciseData.deadlift.weight}
                onChangeText={(value) => handleInputChange('deadlift', 'weight', value)}
                placeholder="Weight"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
              <TextInput
                style={styles.input}
                value={exerciseData.deadlift.reps}
                onChangeText={(value) => handleInputChange('deadlift', 'reps', value)}
                placeholder="Reps"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
            </View>

            {/* 5. Barbell Overhead Press */}
            <View style={styles.exerciseContainer}>
              <Text style={styles.exerciseTitle}>Barbell Overhead Press</Text>
              <TextInput
                style={styles.input}
                value={exerciseData.overheadPress.weight}
                onChangeText={(value) => handleInputChange('overheadPress', 'weight', value)}
                placeholder="Weight"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
              <TextInput
                style={styles.input}
                value={exerciseData.overheadPress.reps}
                onChangeText={(value) => handleInputChange('overheadPress', 'reps', value)}
                placeholder="Reps"
                placeholderTextColor="#8496A6"
                keyboardType="numeric"
              />
            </View>

            {/* Next Button */}
            <TouchableOpacity 
              style={[styles.nextButton, isSaving && { opacity: 0.7 }]} 
              onPress={handleNext}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.nextButtonText}>&gt;</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingTop: screenHeight * 0.05,
    paddingBottom: screenHeight * 0.05,
    paddingHorizontal: screenWidth * 0.06,
  },
  exerciseContainer: {
    marginBottom: screenHeight * 0.04,
  },
  exerciseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseTitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.042,
    fontWeight: '600',
    marginBottom: screenHeight * 0.01,
  },
  input: {
    width: '100%', 
    alignSelf: 'flex-start',
    borderBottomWidth: 0.5,
    borderBottomColor: '#BFC9D1',
    color: '#FFFFFF',
    fontSize: screenWidth * 0.04,
    paddingVertical: 8,
    marginVertical: 4,
  },
  nextButton: {
    backgroundColor: '#C7312B',
    minWidth: screenWidth * 0.18,
    height: screenHeight * 0.055,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: screenHeight * 0.03,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.07,
    fontWeight: '800',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.05,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 10,
  },
});