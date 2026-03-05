import axios from 'axios';
import { Platform } from 'react-native';
import API_URL from '../config'; // ← change IP in config.ts, not here

// Create the Axios Client
const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000, // 15 seconds timeout
});

// --- API FUNCTIONS ---

export const userApi = {
  // Check if user exists
  checkUserStatus: async (email: string) => {
    try {
      const response = await apiClient.get(`/users/${email}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Create a new user
  createUser: async (userData: any) => {
    try {
      const response = await apiClient.post('/users/create', userData);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  // Get User Address
  getUserAddress: async (email: string) => {
    try {
      const response = await apiClient.get(`/intake/${email}/address`);
      return response.data;
    } catch (error) {
      return null;
    }
  },

  getUserByEmail: async (email: string) => {
    try {
      const response = await apiClient.get(`/users/${email}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching user details:', error);
      throw error;
    }
  },

  login: async (credentials: any) => {
    const formData = new FormData();
    formData.append('username', credentials.username);
    formData.append('password', credentials.password);
    try {
      const response = await apiClient.post('/token', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (error) {
      console.error('Login API Error:', error);
      throw error;
    }
  },
};

export const intakeFormApi = {
  initializeForm: async (email: string) => {
    try {
      const response = await apiClient.post('/intake/initialize', { email: email });
      return response.data;
    } catch (error) {
      console.error('Error initializing form:', error);
      throw error;
    }
  },

  checkIntakeStatus: async (email: string) => {
    try {
      const response = await apiClient.get(`/intake/${email}/status`);
      return response.data;
    } catch (error) {
      return { is_complete: false };
    }
  },

  getIntakeForm: async (email: string) => {
    try {
      const response = await apiClient.get(`/intake/${email}`);
      return response.data;
    } catch (error) {
      console.error('GET Error:', error);
      return null;
    }
  },

  getUserAddress: async (email: string) => {
    try {
      const response = await apiClient.get(`/intake/${email}/address`);
      return response.data;
    } catch (error) {
      console.error('Error fetching address:', error);
      throw error;
    }
  },

  saveUserProfile: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/profile`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  saveAddress: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/address`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  saveLifestyle: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/lifestyle`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  saveTrainingPreferences: async (email: string, data: any) => {
    try {
      console.log('SENDING TO BACKEND:', data);
      const response = await apiClient.post(`/intake/${email}/training`, data);
      return response.data;
    } catch (error) {
      console.error('SAVE Error:', error);
      throw error;
    }
  },

  saveBodyMeasurements: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/body-measurements`, data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  saveGymEquipment: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/gym-equipment`, data);
      return response.data;
    } catch (error) {
      console.error('Error saving gym equipment:', error);
      throw error;
    }
  },

  saveCardioEquipment: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/cardio-equipment`, data);
      return response.data;
    } catch (error) {
      console.error('Error saving cardio equipment:', error);
      throw error;
    }
  },

  saveUserDumbbellInfo: async (email: string, data: any) => {
    return (await apiClient.post(`/intake/${email}/dumbbell-info`, data)).data;
  },

  uploadPhoto: async (email: string, photo: any) => {
    const formData = new FormData();
    formData.append('file', {
      uri: Platform.OS === 'ios' ? photo.uri.replace('file://', '') : photo.uri,
      name: photo.name,
      type: photo.type || 'image/jpeg',
    } as any);
    return (
      await apiClient.post(`/intake/${email}/upload-photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ).data;
  },

  uploadVideo: async (email: string, formData: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/upload-video`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (error) {
      console.error('Error uploading video:', error);
      throw error;
    }
  },

  saveGeneticsData: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/genetics`, data);
      return response.data;
    } catch (error) {
      console.error('Error saving genetics:', error);
      throw error;
    }
  },

  saveCurrentProgram: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/current-program`, data);
      return response.data;
    } catch (error) {
      console.error('Error saving current program:', error);
      throw error;
    }
  },

  uploadBodyPhoto: async (email: string, formData: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/upload-photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    } catch (error) {
      console.error('Error uploading photo:', error);
      throw error;
    }
  },

  saveStrengthMeasurements: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/strength-measurements`, data);
      return response.data;
    } catch (error) {
      console.error('Error saving strength measurements:', error);
      throw error;
    }
  },

  saveOtherExercise: async (email: string, data: any) => {
    try {
      const response = await apiClient.post(`/intake/${email}/other-exercise`, data);
      return response.data;
    } catch (error) {
      console.error('Error saving other exercise:', error);
      throw error;
    }
  },

  updateIntakeForm: async (email: string, data: any) => {
    return apiClient.post(`/intake/${email}/update-flags`, data);
  },
};

export default apiClient;