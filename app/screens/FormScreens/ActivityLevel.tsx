import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Dimensions, 
  ScrollView, 
  Alert,
  ActivityIndicator 
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function ActivityLevel({ route }: any) { 
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};

  const [formData, setFormData] = useState<any>({});
  const [isLoading, setIsLoading] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);

  const activityLevels = [
    {
      id: 'sedentary',
      text: 'Sedentary (e.g. office job), below 7,500 steps/day',
    },
    {
      id: 'lightly_active',
      text: 'Somewhat active (e.g. you walk your dog several times a day or you commute by bicycle/on foot), 7,500 - 9,999 steps/day',
    },
    {
      id: 'moderately_active',
      text: 'Active (e.g. full-time PT, literally on your feet most of the day), 10,000 - 12,500 steps/day',
    },
    {
      id: 'very_active',
      text: 'Very active (e.g. involved in physical labour), over 12,500 steps/day with intensive movement',
    },
  ];

  // --- LOAD DATA (GET) ---
  useEffect(() => {
    const loadFormData = async () => {
      if (!user?.email) {
        setIsLoading(false);
        return;
      }

      try {
        // 1. CORRECT API CALL: Use 'get' to fetch data
        const data = await intakeFormApi.getIntakeForm(user.email.toLowerCase());
        
        if (data) {
          setFormData(data);

          // Populate form field with existing data
          if (data.activity_level) {
            setSelectedLevel(data.activity_level);
          }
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
  const handleSelection = (levelId : string) => {
    setSelectedLevel(levelId);
  };

  const handleNext = async () => {
    if (selectedLevel && user?.email) {
      try {
        setIsLoading(true);

        // 2. NEW API CALL: Use saveLifestyle
        // This maps data to the 'lifestyle_health' table
        await intakeFormApi.saveLifestyle(user.email.toLowerCase(), {
            activity_level: selectedLevel,
            // Backend handles 'activity_level_completed' automatically
        });

        // Navigate to next screen with updated params
        navigation.navigate('StressLevel', {
            ...previousParams,
            activityLevel: selectedLevel,
        });
      } catch (error) {
        console.error('Error saving form data:', error);
        Alert.alert('Error', 'Could not save your data. Please try again.');
        setIsLoading(false); // Only stop loading on error, otherwise nav happens
      }
    }
  };

  if (isLoading) {
    return (
      <BackgroundWrapper>
        <ProgressBar progress={0.54} barHeight={8} style={{ width: '100%' }}/>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </BackgroundWrapper>
    );
  }

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.54} barHeight={8} style={{ width: '100%' }}/>
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.contentContainer}>
          <Text style={styles.mainTitle}>
            Which of the following options best describes your activity level?
          </Text>
          <Text style={styles.descriptionText}>(this does NOT include exercise)</Text>

          <View style={styles.optionsContainer}>
            {activityLevels.map((level) => (
              <TouchableOpacity
                key={level.id}
                style={[styles.optionCard, selectedLevel === level.id && styles.selectedCard]}
                onPress={() => handleSelection(level.id)}>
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
      </ScrollView>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    paddingHorizontal: screenWidth * 0.04,
    marginTop: screenHeight * 0.1,
    paddingBottom: screenHeight * 0.05,
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.05,
    fontWeight: '700',
    marginBottom: screenHeight * 0.01,
    lineHeight: screenWidth * 0.09,
  },
  descriptionText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.03,
    marginBottom: screenHeight * 0.04,
    opacity: 0.8,
  },
  optionsContainer: {
    width: '100%',
    gap: screenHeight * 0.006,
  },
  optionCard: {
    width: '100%',
    backgroundColor: '#081A2F', 
    borderRadius: 12,
    padding: screenWidth * 0.05,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: screenHeight * 0.02, 
  },
  selectedCard: {
    backgroundColor: '#C7312B', 
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  optionText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.03,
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
    marginTop: 'auto',
    marginBottom: 20,
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.07,
    fontWeight: '800',
    fontFamily: 'Texta',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.045,
  },
});