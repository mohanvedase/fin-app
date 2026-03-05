import './global.css';
import React from 'react';
import * as WebBrowser from 'expo-web-browser';  // ADD THIS
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ModalProvider, useModal } from './context/ModalContext';
import AuthNavigator from './navigation/AuthNavigator';
import TrackingOptionsModal from './components/TrackingOptionsModal';

// ADD THIS LINE — must be called at module level
WebBrowser.maybeCompleteAuthSession();

function AppContent() {
  const { showTrackingModal, setShowTrackingModal } = useModal();
  const navigationRef = useNavigationContainerRef();

  return (
    <>
      <NavigationContainer ref={navigationRef}>
        <AuthNavigator />
      </NavigationContainer>
      <TrackingOptionsModal
        visible={showTrackingModal}
        onClose={() => setShowTrackingModal(false)}
        navigation={navigationRef.current}
      />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <SafeAreaProvider>
          <ModalProvider>
            <AppContent />
          </ModalProvider>
        </SafeAreaProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}