import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ScrollView,
  TextInput,
  Image,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function CurrentProgram({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const previousParams = route?.params || {};

  const [formData, setFormData] = useState<any>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [dietDescription, setDietDescription] = useState('');
  const [trainingProgram, setTrainingProgram] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  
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
          setFormData(data);
          if (data.diet_description) setDietDescription(data.diet_description);
          if (data.training_program) setTrainingProgram(data.training_program);
          // Note: We don't load existing photos back into the uploader state
          // because typically we want users to just add *new* current photos.
        }
      } catch (error) {
        console.error('Error loading form data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadFormData();
  }, [user?.email]);

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera roll permissions are required.');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.6,
      selectionLimit: 4 - photos.length, // Limit total to 4
    });

    if (!result.canceled) {
      const newPhotos = result.assets.map((asset) => asset.uri);
      setPhotos([...photos, ...newPhotos].slice(0, 4));
    }
  };

  const handleNext = async () => {
    if (!user?.email) return;
    setIsSaving(true);

    try {
      // 1. SAVE TEXT DATA
      // Uses the new saveCurrentProgram endpoint
      await intakeFormApi.saveCurrentProgram(user.email.toLowerCase(), {
        diet_description: dietDescription,
        training_program: trainingProgram,
        current_program_completed: true,
        // We mark the text portion of the intake as complete here
        intake_form_completed: true, 
      });
      
      // 2. UPLOAD PHOTOS (One by one)
      if (photos.length > 0) {
        for (const photoUri of photos) {
            const formData = new FormData();
            
            // Extract file info
            const uriParts = photoUri.split('.');
            const fileType = uriParts[uriParts.length - 1];
            const fileName = `body_photo_${Date.now()}_${Math.random()}.${fileType}`;

            formData.append('file', {
                uri: photoUri,
                name: fileName,
                type: `image/${fileType}`,
            } as any);

            // Upload using the specific endpoint
            await intakeFormApi.uploadBodyPhoto(user.email.toLowerCase(), formData);
        }
      }

      // 3. Navigate to Next Screen
      navigation.navigate('UploadVideo', {
          ...previousParams
      });

    } catch (error) {
      console.error('Submission failed:', error);
      Alert.alert('Error', 'Failed to save progress. Please try again.');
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
      <ProgressBar progress={0.95} barHeight={8} style={{}} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow: 1}}>
          <View style={styles.contentContainer}>
            <View style={styles.inputContainer}>
              <Text style={styles.labelText}>Diet Description</Text>
              <TextInput
                style={styles.inputField}
                value={dietDescription}
                onChangeText={setDietDescription}
                multiline
                placeholder="Describe snack intake and alcohol..."
                placeholderTextColor="rgba(255, 255, 255, 0.4)"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.labelText}>Current Training Program</Text>
              <TextInput
                style={styles.inputField}
                value={trainingProgram}
                onChangeText={setTrainingProgram}
                multiline
                placeholder="Describe your current routine..."
                placeholderTextColor="rgba(255, 255, 255, 0.4)"
              />
            </View>

            <View style={styles.photoSectionContainer}>
              <Text style={styles.labelText}>Progress Photos</Text>
              <TouchableOpacity style={styles.uploadButton} onPress={pickImages}>
                <Ionicons name="camera" size={24} color="#FFFFFF" />
                <Text style={styles.uploadButtonText}>Select up to 4 Photos</Text>
              </TouchableOpacity>
              
              <View style={styles.photoThumbnailsContainer}>
                {photos.map((uri, index) => (
                  <View key={index} style={styles.thumbnailContainer}>
                    <Image source={{ uri }} style={styles.thumbnail} />
                    <TouchableOpacity style={styles.removePhotoButton} onPress={() => setPhotos(photos.filter((_, i) => i !== index))}>
                      <Ionicons name="close-circle" size={24} color="#C7312B" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.buttonContainer}>
              <TouchableOpacity 
                style={[styles.nextButton, isSaving && { opacity: 0.7 }]} 
                onPress={handleNext}
                disabled={isSaving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.nextButtonText}>Next</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: { 
    paddingHorizontal: screenWidth * 0.05, 
    paddingTop: screenHeight * 0.05,
    paddingBottom: screenHeight * 0.05,
  },
  inputContainer: { marginBottom: 30 },
  photoSectionContainer: { marginBottom: 20 },
  labelText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold', marginBottom: 10 },
  inputField: { 
    borderBottomWidth: 1, 
    borderBottomColor: '#8496A6', 
    color: '#FFFFFF', 
    minHeight: 80, 
    textAlignVertical: 'top',
    fontSize: 16,
    paddingVertical: 10
  },
  uploadButton: { 
    backgroundColor: 'rgba(255, 255, 255, 0.1)', 
    flexDirection: 'row', 
    padding: 15, 
    borderRadius: 10, 
    alignItems: 'center', 
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)'
  },
  uploadButtonText: { color: '#FFFFFF', marginLeft: 10, fontWeight: 'bold' },
  photoThumbnailsContainer: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 15 },
  thumbnailContainer: { marginRight: 15, marginBottom: 15, position: 'relative' },
  thumbnail: { width: 80, height: 80, borderRadius: 8 },
  removePhotoButton: { position: 'absolute', top: -10, right: -10, backgroundColor: '#000', borderRadius: 12 },
  buttonContainer: { marginTop: 20, alignItems: 'center', marginBottom: 40 },
  nextButton: { backgroundColor: '#C7312B', paddingVertical: 15, paddingHorizontal: 60, borderRadius: 10, minWidth: 200, alignItems: 'center' },
  nextButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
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