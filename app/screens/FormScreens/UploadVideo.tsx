import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import ProgressBar from '../../components/ProgressBar';
import BackgroundWrapper from '../../components/BackgroundWrapper';
import { useAuth } from '../../context/AuthContext';
import { intakeFormApi } from '../../api/client';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function UploadVideo({ route }: any) {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  
  const [isLoading, setIsLoading] = useState(false);
  const [videoUri, setVideoUri] = useState<string | null>(null);

  const pickVideo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera roll permissions are required.');
      return;
    }

    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true,
      quality: 0.5, // Keep quality low to avoid huge uploads
    });

    if (!result.canceled) {
      setVideoUri(result.assets[0].uri);
    }
  };

  const finalizeIntake = async () => {
     // Helper to mark flags as complete via the Current Program endpoint
     // (which updates the main hub status on the backend)
     if (!user?.email) return;
     await intakeFormApi.saveCurrentProgram(user.email.toLowerCase(), {
        upload_video_completed: true,
        intake_form_completed: true, // Ensure final flag is set
     });
  };

  const handleNext = async () => {
    if (!user?.email) return;
    setIsLoading(true);

    try {
      // 1. Upload Video if selected
      if (videoUri) {
        const formData = new FormData();
        const uriParts = videoUri.split('.');
        const fileType = uriParts[uriParts.length - 1];
        const fileName = `intake_video_${Date.now()}.${fileType}`;

        formData.append('file', {
          uri: videoUri,
          name: fileName,
          type: `video/${fileType}`,
        } as any);

        // NEW API CALL: Use the specific video upload endpoint
        await intakeFormApi.uploadVideo(user.email.toLowerCase(), formData);
      }

      // 2. Finalize flags
      await finalizeIntake();

      // 3. Navigate to Welcome/Success Screen
      navigation.reset({
        index: 0,
        routes: [{ name: 'Welcome' }], 
      });

    } catch (error) {
      console.error('Error submitting form:', error);
      Alert.alert('Error', 'Failed to upload video. You can try skipping for now.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = async () => {
    if (!user?.email) return;
    
    try {
        setIsLoading(true);
        // Mark as complete even if skipped
        await finalizeIntake();
        
        navigation.reset({
            index: 0,
            routes: [{ name: 'Welcome' }], 
        });
    } catch (error) {
        console.error('Error skipping:', error);
        // Fallback navigation if API fails
        navigation.navigate('Welcome');
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <BackgroundWrapper>
      <ProgressBar progress={1.0} barHeight={8} style={{}} />
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <Text style={styles.title}>Upload a Video (Optional)</Text>
        <Text style={styles.subtitle}>
          If you have a video of your current training or physique check-in, please upload it here.
        </Text>

        <TouchableOpacity style={styles.uploadButton} onPress={pickVideo}>
          <Ionicons name="videocam" size={40} color="#FFFFFF" />
          <Text style={styles.uploadButtonText}>
            {videoUri ? 'Video Selected' : 'Select Video'}
          </Text>
        </TouchableOpacity>

        {videoUri && (
          <View style={styles.selectedContainer}>
            <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            <Text style={styles.selectedText}>Ready to upload</Text>
          </View>
        )}

        <View style={styles.buttonContainer}>
          {isLoading ? (
            <ActivityIndicator size="large" color="#FFFFFF" />
          ) : (
            <>
              <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
                <Text style={styles.nextButtonText}>Finish</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
                <Text style={styles.skipButtonText}>Skip</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </BackgroundWrapper>
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    flexGrow: 1,
    padding: screenWidth * 0.05,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.07,
    fontWeight: '700',
    marginBottom: screenHeight * 0.02,
    textAlign: 'center',
  },
  subtitle: {
    color: '#FFFFFF',
    fontSize: screenWidth * 0.04,
    opacity: 0.8,
    marginBottom: screenHeight * 0.05,
    textAlign: 'center',
  },
  uploadButton: {
    width: screenWidth * 0.4,
    height: screenWidth * 0.4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#C7312B',
    borderStyle: 'dashed',
    marginBottom: screenHeight * 0.03,
  },
  uploadButtonText: {
    color: '#FFFFFF',
    marginTop: 10,
    fontWeight: '600',
  },
  selectedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: screenHeight * 0.05,
  },
  selectedText: {
    color: '#FFFFFF',
    marginLeft: 10,
    fontSize: 16,
  },
  buttonContainer: {
    width: '100%',
    alignItems: 'center',
    gap: 15,
  },
  nextButton: {
    backgroundColor: '#C7312B',
    width: '80%',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  skipButton: {
    padding: 10,
  },
  skipButtonText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 16,
  },
});