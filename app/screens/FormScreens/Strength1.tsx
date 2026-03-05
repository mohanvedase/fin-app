import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Alert,
  ActivityIndicator
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import Slider from '@react-native-community/slider';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function Strength1({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};
  const [formData, setFormData] = useState<any>({});
  
  // Default to 0.5 (Intermediate) if no data
  const [competencyLevel, setCompetencyLevel] = useState(0.5); 
  const [comments, setComments] = useState('');
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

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
          
          // Restore slider position from saved text or value
          const savedCompetency = data.strength_competency;
          const savedValue = data.strength_competency_value;

          if (savedValue !== undefined && savedValue !== null) {
            setCompetencyLevel(parseFloat(savedValue));
          } else if (savedCompetency === 'Novice') {
            setCompetencyLevel(0.2);
          } else if (savedCompetency === 'Intermediate') {
            setCompetencyLevel(0.5);
          } else if (savedCompetency === 'Advanced') {
            setCompetencyLevel(0.8);
          }

          if (data.strength_competency_comments) {
            setComments(data.strength_competency_comments);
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

  // Helper to get text label
  const getCompetencyText = () => {
    if (competencyLevel < 0.33) return 'Novice';
    if (competencyLevel < 0.67) return 'Intermediate';
    return 'Advanced';
  };

  // --- SAVE DATA (POST) ---
  const handleNext = async () => {
    if (!user?.email) return;

    const competencyText = getCompetencyText();

    try {
      setIsSaving(true);

      // 2. NEW API CALL: Use saveTrainingPreferences
      // This maps to the 'training_preferences' table
      await intakeFormApi.saveTrainingPreferences(user.email.toLowerCase(), {
        strength_competency: competencyText,
        strength_competency_value: competencyLevel,
        strength_competency_comments: comments,
        // Backend handles 'strength1_completed' automatically if configured, or passed here
        strength1_completed: true,
      });

      navigation.navigate('Strength2', {
        ...previousParams,
        competencyLevel: competencyText, 
        trainingComments: comments,
      });
    } catch (error) {
      console.error('Error saving form data:', error);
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
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </BackgroundWrapper>
    );
  }

  return (
    <BackgroundWrapper>
      <ProgressBar progress={0.2} barHeight={8} style={{}} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 20}>
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled">
          <View style={styles.contentContainer}>
            <Text style={styles.mainTitle}>
              How would you rate your competency on the mentioned exercises?
            </Text>

            <View style={styles.sliderContainer}>
              <Slider
                style={styles.slider}
                minimumValue={0}
                maximumValue={1}
                value={competencyLevel}
                onValueChange={setCompetencyLevel}
                minimumTrackTintColor="#C7312B"
                maximumTrackTintColor="#FFFFFF"
                thumbTintColor="#C7312B"
              />

              <View style={styles.labelsContainer}>
                <Text style={styles.labelText}>
                  Novice{'\n'}(Questionable{'\n'}Technique)
                </Text>
                <Text style={styles.labelText}>
                  Intermediate{'\n'}(Reasonably{'\n'}Competent but could{'\n'}Improve)
                </Text>
                <Text style={styles.labelText}>
                  Advanced (Highly{'\n'}competent, with{'\n'}months/years of{'\n'}consistent{'\n'}
                  application)
                </Text>
              </View>
            </View>

            <View style={styles.commentsContainer}>
              <Text style={styles.commentsLabel}>
                Comments? (Add any context to your training history)
              </Text>
              <TextInput
                style={styles.commentsInput}
                value={comments}
                onChangeText={setComments}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholder="Add any context to your training history..."
                placeholderTextColor="rgba(255, 255, 255, 0.5)"
                editable={!isSaving}
              />
            </View>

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
      </KeyboardAvoidingView>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingHorizontal: screenWidth * 0.02,
    paddingTop: screenHeight * 0.15,
    paddingBottom: screenHeight * 0.1, 
    minHeight: screenHeight * 0.9, 
  },
  mainTitle: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontFamily: 'Texta',
    fontSize: screenWidth * 0.055,
    fontWeight: '700',
    lineHeight: screenWidth * 0.075,
    marginBottom: screenHeight * 0.05,
    maxWidth: '95%',
  },
  sliderContainer: {
    width: '100%',
    marginBottom: screenHeight * 0.05,
    paddingHorizontal: screenWidth * 0.01, 
  },
  slider: {
    width: '100%',
    height: 40,
  },
  labelsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 8,
  },
  labelText: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.028,
    textAlign: 'center',
    opacity: 0.8,
    width: '33%',
  },
  commentsContainer: {
    width: '100%',
    marginBottom: screenHeight * 0.04,
    marginTop: screenHeight * 0.03,
  },
  commentsLabel: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.034,
    fontWeight: '600',
    marginBottom: 10,
  },
  commentsInput: {
    borderBottomWidth: 1,
    borderBottomColor: '#BFC9D1',
    color: '#FFFFFF',
    fontSize: screenWidth * 0.036,
    paddingVertical: 20,
    fontFamily: 'Texta',
    minHeight: screenHeight * 0.08, 
    maxHeight: screenHeight * 0.15, 
  },
  nextButton: {
    backgroundColor: '#C7312B',
    minWidth: screenWidth * 0.28,
    height: screenHeight * 0.055,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginTop: screenHeight * 0.04,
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
    marginTop: 10,
  },
});