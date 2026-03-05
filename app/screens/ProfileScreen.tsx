import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  SafeAreaView,
  TouchableOpacity,
  Animated,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Feather } from '@expo/vector-icons';
import Navbar from '../components/navbar';
import { LinearGradient } from 'expo-linear-gradient';

// ✅ CONFIG: Your Computer's IP
const API_BASE_URL = 'http://192.168.0.103:8000';

// Import assets
const UserImage = require('../assets/Male.jpg');
const EditIcon = require('../assets/edit.png');

export default function ProfileScreen() {
  const navigation = useNavigation();
  const { isDarkMode } = useTheme();
  const { user, logout } = useAuth();
  
  // --- STATE ---
  const [loading, setLoading] = useState(true);
  const [userFullName, setUserFullName] = useState('');
  const [userData, setUserData] = useState(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  
  // Animations
  const navbarRef = React.useRef(null);
  const navOpacity = React.useRef(new Animated.Value(1)).current;

  // --- FETCH DATA FROM SQLITE BACKEND ---
  const fetchUserData = async () => {
    if (!user?.email) return;

    try {
      // Fetch user data from your Python Backend
      const response = await fetch(`${API_BASE_URL}/intake/${encodeURIComponent(user.email)}`);
      
      if (response.ok) {
        const data = await response.json();
        // Map backend fields to UI state
        setUserFullName(data.full_name); 
        setUserData(data);
      } else {
        console.log("User not found in SQL database");
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setLoading(false);
    }
  };

  // ✅ USE FOCUS EFFECT: Refreshes data every time you visit the screen
  useFocusEffect(
    useCallback(() => {
      fetchUserData();
    }, [user?.email])
  );

  // --- LOGOUT LOGIC ---
  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    try {
      setShowLogoutModal(false);
      setTimeout(async () => {
        await logout();
      }, 150);
    } catch (error) {
      console.error('Error logging out:', error);
      Alert.alert('Error', 'Failed to log out. Please try again.');
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <Text style={styles.headerTitle}>Profile</Text>
      
      <View style={styles.avatarContainer}>
        {/* You can update this to use userData.avatar_url if you add that feature later */}
        <Image source={UserImage} style={styles.userAvatar} />
        <TouchableOpacity style={styles.editIconContainer}>
          <Image source={EditIcon} style={styles.editIcon} />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading && !userFullName) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading Profile...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollViewContent}>
        
        {renderHeader()}
        
        <View style={styles.profileContainer}>
          {/* ✅ DYNAMIC NAME FROM DB */}
          <Text style={styles.userName}>{userFullName || user?.displayName || 'User'}</Text> 
          
          {/* Settings Menu */}
          <View style={styles.settingsContainer}>
            <TouchableOpacity style={styles.settingsItem}>
              <Text style={styles.settingsText}>Account Settings</Text>
              <Feather name="chevron-right" size={20} color="#9E9E9E" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.settingsItem}>
              <Text style={styles.settingsText}>Notifications</Text>
              <Feather name="chevron-right" size={20} color="#9E9E9E" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.settingsItem}>
              <Text style={styles.settingsText}>Connect Apple Health</Text>
              <Feather name="chevron-right" size={20} color="#9E9E9E" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.settingsItem}>
              <Text style={styles.settingsText}>About</Text>
              <Feather name="chevron-right" size={20} color="#9E9E9E" />
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.settingsItem}>
              <Text style={styles.settingsText}>Privacy Policy</Text>
              <Feather name="chevron-right" size={20} color="#9E9E9E" />
            </TouchableOpacity>
            
            {/* Logout button */}
            <TouchableOpacity 
              style={styles.settingsItem} 
              onPress={handleLogout}
            >
              <Text style={styles.logoutText}>Logout</Text>
              <Feather name="log-out" size={20} color="#FF3B30" />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
      
      <Navbar 
        ref={navbarRef} 
        activeScreen="Profile" // Updated to highlight Profile tab
        opacityValue={navOpacity} 
      />
      
      {/* Logout Modal */}
      <Modal
        visible={showLogoutModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <LinearGradient
              colors={['#081A2F', '#0D2A4C', '#195295']}
              style={styles.modalHeader}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={styles.modalTitle}>Logout</Text>
            </LinearGradient>
            
            <View style={styles.modalBody}>
              <Text style={styles.modalMessage}>Are you sure you want to logout?</Text>
              
              <View style={styles.modalButtons}>
                <Pressable 
                  style={[styles.modalButton, styles.cancelButton]}
                  onPress={() => setShowLogoutModal(false)}
                  android_ripple={{ color: 'rgba(0,0,0,0.1)' }}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </Pressable>
                
                <Pressable 
                  style={[styles.modalButton, styles.logoutButton]}
                  onPress={confirmLogout}
                  android_ripple={{ color: 'rgba(255,255,255,0.1)' }}
                >
                  <Text style={styles.logoutButtonText}>Logout</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffff',
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    paddingBottom: 100,
  },
  headerContainer: {
    backgroundColor: '#081A2F',
    paddingTop: 81,
    paddingBottom: 81,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 50,
    borderBottomRightRadius: 50,
    alignItems: 'center',
    position: 'relative',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 30,
    fontWeight: 'bold',
    marginBottom: 40,
  },
  avatarContainer: {
    position: 'absolute',
    bottom: -40,
    alignSelf: 'center',
    zIndex: 10,
  },
  userAvatar: {
    width: 132,
    height: 132,
    borderRadius: 100,
    borderWidth: 5,
    borderColor: '#fff',
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#D9D9D9',
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  editIcon: {
    width: 16,
    height: 16,
    tintColor: 'black',
  },
  profileContainer: {
    paddingTop: 50,
    paddingHorizontal: 20,
    flex: 1,
    paddingBottom: 10,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
    marginBottom: 20,
  },
  settingsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    marginTop: 20,
    paddingVertical: 5,
  },
  settingsItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  settingsText: {
    fontSize: 16,
    color: '#333333',
  },
  logoutText: {
    fontSize: 16,
    color: '#FF3B30',
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#081A2F',
  },
  loadingText: {
    color: '#fff',
    fontSize: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '90%',
    maxWidth: 340,
    backgroundColor: 'white',
    borderRadius: 15,
    overflow: 'hidden',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  modalHeader: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  modalBody: {
    padding: 20,
  },
  modalMessage: {
    fontSize: 16,
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  cancelButton: {
    backgroundColor: '#E0E0E0',
  },
  logoutButton: {
    backgroundColor: '#C7312B',
  },
  cancelButtonText: {
    color: '#333',
    fontWeight: '600',
    fontSize: 16,
  },
  logoutButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 16,
  },
});