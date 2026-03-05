import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function OtherExercise({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};
  const scrollViewRef = useRef<ScrollView>(null);
  
  // Note: We keep formData for compatibility, but mainly use specific state
  const [formData, setFormData] = useState<any>({});
  const [otherExercise, setOtherExercise] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    const loadFormData = async () => {
      if (!user?.email) return;

      try {
        setIsLoading(true);
        // 1. CORRECT API CALL: Use 'get' to fetch existing data
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (data) {
          setFormData(data);
          // Backend column is 'other_exercises'
          setOtherExercise(data.other_exercises || '');
        }
      } catch (error) {
        console.error('Error loading form data:', error);
        if (!(error instanceof Error && error.message.includes('404'))) {
          Alert.alert('Error', 'Could not load your data. Please try again.');
        }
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
      setIsLoading(true);

      // 2. NEW API CALL: Use saveTrainingPreferences
      // This maps to the 'training_preferences' table in the backend
      await intakeFormApi.saveTrainingPreferences(user.email.toLowerCase(), {
        other_exercises: otherExercise,
        // The backend automatically sets 'other_exercise_completed' to true when this is called
      });

      navigation.navigate('DedicationLevel', {
        ...previousParams,
        otherExercise,
      });
    } catch (error) {
      console.error('Error saving form data:', error);
      Alert.alert('Error', 'Could not save your data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.34} barHeight={8} style={{}} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 20}>
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}>
          <View style={styles.contentContainer}>
            <Text style={styles.mainTitle}>
              Will you be performing any other form of exercise alongside strength training (e.g.
              running, football, yoga)?*
            </Text>

            <TextInput
              style={styles.input}
              value={otherExercise}
              onChangeText={setOtherExercise}
              multiline
              // Optional: Add auto-focus or return key type
            />

            <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
              <Text style={styles.nextButtonText}>&gt;</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    paddingHorizontal: screenWidth * 0.07,
    marginTop: screenHeight * 0.25,
    paddingBottom: screenHeight * 0.1,
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.048,
    fontWeight: '600',
    marginBottom: screenHeight * 0.05,
    lineHeight: screenWidth * 0.065,
  },
  input: {
    width: '100%',
    borderBottomWidth: 0.5,
    borderBottomColor: '#BFC9D1',
    color: '#FFFFFF',
    fontSize: screenWidth * 0.04,
    paddingVertical: 12,
    marginBottom: screenHeight * 0.025,
  },
  nextButton: {
    backgroundColor: '#C7312B',
    minWidth: screenWidth * 0.25,
    height: screenHeight * 0.055,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: screenHeight * 0.08,
    marginBottom: screenHeight * 0.02,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.07,
    fontWeight: '800',
    fontFamily: 'Texta',
    textAlign: 'center',
  },
});