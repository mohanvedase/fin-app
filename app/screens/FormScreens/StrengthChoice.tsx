import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function StrengthChoice({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};
  const [formData, setFormData] = useState<any>({});
  const [strengthExperience, setStrengthExperience] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    const loadFormData = async () => {
      if (!user?.email) return;

      try {
        // 1. CORRECT API CALL: Use 'get' to fetch data
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (data) {
          setFormData(data);
          // Backend column: 'strength_training_experience'
          setStrengthExperience(data.strength_training_experience || '');
        }
      } catch (error) {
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
  // Inside StrengthChoice.tsx

  // Inside StrengthChoice.tsx

const handleSelect = async (hasExperience: boolean) => {
  if (!user?.email) return;

  const experienceValue = hasExperience ? 'Intermediate' : 'Beginner';
  setStrengthExperience(experienceValue);

  try {
    console.log("🔹 Saving choice:", experienceValue);

    // 1. Save the Answer (To Training Preferences Table)
    // We use 'experience_level' because that is what the DB column is named
    await intakeFormApi.saveTrainingPreferences(user.email.toLowerCase(), {
      experience_level: experienceValue, 
    });

    // 2. Update the Flag (To Intake Forms Table)
    // We use 'strength2_completed' because that is the column in your DB schema
    await intakeFormApi.updateIntakeForm(user.email.toLowerCase(), {
      strength2_completed: true
    });

    // Navigation Logic
    if (hasExperience) {
      navigation.navigate('Strength1', { ...previousParams, strengthExperience: hasExperience });
    } else {
      navigation.navigate('Goals', { ...previousParams, strengthExperience: hasExperience });
    }

  } catch (error) {
    console.error('Error saving form data:', error);
    Alert.alert('Error', 'Could not save data. Check your connection.');
  }
};

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.16} barHeight={8} style={{}} />
      <View style={styles.contentContainer}>
        <Text style={styles.mainTitle}>Experience in Strength{'\n'}Training?</Text>

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.choiceButton} onPress={() => handleSelect(true)}>
            <Text style={styles.buttonText}>Yes</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.choiceButton} onPress={() => handleSelect(false)}>
            <Text style={styles.buttonText}>No</Text>
          </TouchableOpacity>
        </View>
      </View>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: screenWidth * 0.07,
    marginTop: -screenHeight * 0.05,
  },
  mainTitle: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontFamily: 'Texta',
    fontSize: screenWidth * 0.064,
    fontWeight: '700',
    lineHeight: screenWidth * 0.09,
    marginBottom: screenHeight * 0.08,
    maxWidth: '95%',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    gap: screenWidth * 0.08,
    marginBottom: 32,
  },
  choiceButton: {
    width: screenWidth * 0.4,
    height: screenHeight * 0.053,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontFamily: 'Poppins',
    fontSize: screenWidth * 0.036,
    fontWeight: '600',
    lineHeight: screenWidth * 0.041,
  },
});