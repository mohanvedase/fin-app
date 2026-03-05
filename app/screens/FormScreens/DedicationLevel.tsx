import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function DedicationLevel({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};
  const [formData, setFormData] = useState<any>({});
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    const loadFormData = async () => {
      if (!user?.email) return;

      try {
        setIsLoading(true);
        // 1. CORRECT API CALL: Use 'get' to fetch data
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (data) {
          setFormData(data);
          
          // Map backend value (minimum/moderate/maximum) to frontend ID (steady/balanced/maximum)
          // Note: If you haven't added 'dedication_level' column to training_preferences yet, 
          // this might default to null, which is fine for now.
          let dedicationValue = null;
          
          // Check both locations just in case (legacy vs new)
          const backendValue = data.dedication_level || data.dedicationLevel;

          if (backendValue === 'minimum') {
            dedicationValue = 'steady';
          } else if (backendValue === 'moderate') {
            dedicationValue = 'balanced';
          } else if (backendValue === 'maximum') {
            dedicationValue = 'maximum';
          }
          
          setSelectedLevel(dedicationValue);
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

      // Map frontend ID back to SQL enum value
      let dedicationValue = null;
      if (selectedLevel === 'steady') {
        dedicationValue = 'minimum';
      } else if (selectedLevel === 'balanced') {
        dedicationValue = 'moderate';
      } else if (selectedLevel === 'maximum') {
        dedicationValue = 'maximum';
      }
      
      // 2. NEW API CALL: Use saveTrainingPreferences
      // This sends the data to the training_preferences table
      await intakeFormApi.saveTrainingPreferences(user.email.toLowerCase(), {
        dedication_level: dedicationValue, 
        dedication_level_completed: true,
      });

      navigation.navigate('TrainingFrequency', {
        ...previousParams,
        dedicationLevel: selectedLevel,
      });
    } catch (error) {
      console.error('Error saving form data:', error);
      Alert.alert('Error', 'Could not save your data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const dedicationLevels = [
    {
      id: 'steady',
      text: "Steady and sustainability is most important to me. As long as I'm moving in the right direction, I don't mind about the rate of progress.",
    },
    {
      id: 'balanced',
      text: 'I want to achieve results at a good pace whilst maintaining a balanced lifestyle.',
    },
    {
      id: 'maximum',
      text: 'I will do whatever it takes to achieve maximum results without compromising my health.',
    },
  ];

  const handleSelect = (levelId: string) => {
    setSelectedLevel(levelId);
  };

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.38} barHeight={8} style={{}} />
      <View style={styles.contentContainer}>
        <Text style={styles.mainTitle}>What's your dedication{'\n'}level?</Text>

        <View style={styles.optionsContainer}>
          {dedicationLevels.map((level) => (
            <TouchableOpacity
              key={level.id}
              style={[styles.optionCard, selectedLevel === level.id && styles.selectedCard]}
              onPress={() => handleSelect(level.id)}>
              <Text style={styles.optionText}>{level.text}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {selectedLevel && (
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>&gt;</Text>
          </TouchableOpacity>
        )}
      </View>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    paddingHorizontal: screenWidth * 0.05,
    marginTop: screenHeight * 0.1,
    paddingBottom: screenHeight * 0.05,
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.065,
    fontWeight: '700',
    marginBottom: screenHeight * 0.04,
    lineHeight: screenWidth * 0.09,
  },
  optionsContainer: {
    width: '100%',
    gap: screenHeight * 0.02,
  },
  optionCard: {
    width: '100%',
    backgroundColor: '#081A2F', 
    borderRadius: 12,
    padding: screenWidth * 0.05,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  selectedCard: {
    backgroundColor: '#C7312B', 
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  optionText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.035,
    lineHeight: screenWidth * 0.058,
  },
  nextButton: {
    backgroundColor: '#C7312B',
    minWidth: screenWidth * 0.25,
    height: screenHeight * 0.055,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: screenHeight * 0.05,
    marginBottom: 20,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.07,
    fontWeight: '800',
    fontFamily: 'Texta',
    textAlign: 'center',
  },
});