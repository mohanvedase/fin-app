import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, TextInput, FlatList, ActivityIndicator,
  Alert, StyleSheet, SafeAreaView, TouchableOpacity,
  KeyboardAvoidingView, Platform
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import Navbar from '../components/navbar';

WebBrowser.maybeCompleteAuthSession();

const SLACK_CLIENT_ID     = process.env.EXPO_PUBLIC_SLACK_CLIENT_ID!;
const SLACK_CLIENT_SECRET = process.env.EXPO_PUBLIC_SLACK_CLIENT_SECRET!;
const COACH_EMAIL         = process.env.EXPO_PUBLIC_COACH_EMAIL!;

const SLACK_AUTH_URL  = 'https://slack.com/oauth/v2/authorize';
const SLACK_TOKEN_URL = 'https://slack.com/api/oauth.v2.access';

export default function SlackDMScreen() {
  const [slackToken,   setSlackToken]   = useState<string | null>(null);
  const [dmChannelId,  setDmChannelId]  = useState<string>('');
  const [messages,     setMessages]     = useState<any[]>([]);
  const [input,        setInput]        = useState('');
  const [initializing, setInitializing] = useState(false);
  const [waitingForCode, setWaitingForCode] = useState(false);
  
  const flatListRef = useRef<FlatList>(null);
  const pollRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const navbarRef   = useRef(null);

  // 1. DYNAMICALLY GENERATE THE CORRECT DEEP LINK FOR YOUR DEVICE
  const redirectUri = AuthSession.makeRedirectUri();

  useEffect(() => {
    // This prints your exact Redirect URL to your VS Code terminal!
    console.log("\n\n=========================================================");
    console.log("🛑 ADD THIS EXACT URL TO YOUR SLACK DASHBOARD REDIRECTS:");
    console.log(redirectUri);
    console.log("=========================================================\n\n");
  }, [redirectUri]);

  // ── On mount: restore stored token ──────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const token = await SecureStore.getItemAsync('slackUserToken');
      if (token) {
        setSlackToken(token);
        await initDM(token);
      }
    })();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // ── Start polling when DM channel is ready ──────────────────────────────────
  useEffect(() => {
    if (!dmChannelId || !slackToken) return;
    fetchMessages(slackToken, dmChannelId);
    pollRef.current = setInterval(() => fetchMessages(slackToken, dmChannelId), 8000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [dmChannelId]);

  // ── Open Slack OAuth in browser ─────────────────────────────────────────────
  const handleLogin = async () => {
    try {
      setWaitingForCode(true);

      const authUrl =
        `${SLACK_AUTH_URL}` +
        `?client_id=${encodeURIComponent(SLACK_CLIENT_ID)}` +
        `&scope=chat:write,channels:history,channels:read,im:read,im:write,im:history,users:read,users:read.email` +
        `&user_scope=chat:write,im:read,im:history,im:write,users:read,users:read.email` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&state=slackauth`;

      // Pass the dynamic redirectUri as the returnUrl
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);
      
      console.log('WebBrowser result:', JSON.stringify(result));

      if (result.type === 'success' && result.url) {
        const url   = new URL(result.url);
        const code  = url.searchParams.get('code');
        const error = url.searchParams.get('error');

        if (error) {
          Alert.alert('Login Failed', `Slack error: ${error}`);
        } else if (code) {
          await exchangeToken(code);
        }
      } else if (result.type === 'cancel' || result.type === 'dismiss') {
        setWaitingForCode(false);
      }
    } catch (e: any) {
      Alert.alert('Login Error', e.message || 'Could not open Slack login');
    } finally {
      // Only disable waiting state here if we didn't start the token exchange
      // (The token exchange sets it to false when finished)
    }
  };

  // ── Exchange code for token ─────────────────────────────────────────────────
  const exchangeToken = async (code: string) => {
    try {
      const body = new URLSearchParams({
        client_id:     SLACK_CLIENT_ID,
        client_secret: SLACK_CLIENT_SECRET,
        code,
        redirect_uri:  redirectUri, // Must match exactly what we sent
      }).toString();

      const res  = await fetch(SLACK_TOKEN_URL, {
        method:  'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const data = await res.json();

      console.log('Token response:', JSON.stringify(data));

      if (!data.ok) {
        Alert.alert('Login Failed', data.error || 'Token exchange failed');
        setWaitingForCode(false);
        return;
      }

      const token = data.authed_user?.access_token || data.access_token;
      if (!token) {
        Alert.alert('Login Failed', 'No user token in response. Check user_scope in Slack app settings.');
        setWaitingForCode(false);
        return;
      }

      setSlackToken(token);
      await SecureStore.setItemAsync('slackUserToken', token);
      await initDM(token);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Token exchange failed');
    } finally {
      setWaitingForCode(false);
    }
  };

  // ── Find coach and open DM channel ──────────────────────────────────────────
  const initDM = async (token: string) => {
    setInitializing(true);
    try {
      const coachRes  = await fetch(
        `https://slack.com/api/users.lookupByEmail?email=${encodeURIComponent(COACH_EMAIL)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const coachData = await coachRes.json();

      if (!coachData.ok || !coachData.user?.id) {
        Alert.alert('Coach Not Found', `Could not find ${COACH_EMAIL} in the Slack workspace.`);
        return;
      }

      const dmRes  = await fetch('https://slack.com/api/conversations.open', {
        method:  'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body:  JSON.stringify({ users: coachData.user.id }),
      });
      const dmData = await dmRes.json();

      if (!dmData.ok) {
        Alert.alert('Error', `Could not open DM: ${dmData.error}`);
        return;
      }

      setDmChannelId(dmData.channel.id);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to initialize DM');
    } finally {
      setInitializing(false);
    }
  };

  // ── Fetch messages ──────────────────────────────────────────────────────────
  const fetchMessages = async (token: string, channel: string) => {
    try {
      const res  = await fetch(
        `https://slack.com/api/conversations.history?channel=${channel}&limit=50`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.ok) {
        const sorted = (data.messages || []).sort(
          (a: any, b: any) => parseFloat(a.ts) - parseFloat(b.ts)
        );
        setMessages(sorted);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (e) {
      console.error('Fetch error:', e);
    }
  };

  // ── Send message ────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    if (!input.trim() || !slackToken || !dmChannelId) return;
    const text = input.trim();
    setInput('');
    try {
      const res  = await fetch('https://slack.com/api/chat.postMessage', {
        method:  'POST',
        headers: { Authorization: `Bearer ${slackToken}`, 'Content-Type': 'application/json' },
        body:    JSON.stringify({ channel: dmChannelId, text }),
      });
      const data = await res.json();
      if (data.ok) {
        await fetchMessages(slackToken, dmChannelId);
      } else {
        Alert.alert('Send Failed', data.error);
        setInput(text);
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
      setInput(text);
    }
  };

  // ── Logout ──────────────────────────────────────────────────────────────────
  const handleLogout = async () => {
    if (pollRef.current) clearInterval(pollRef.current);
    await SecureStore.deleteItemAsync('slackUserToken');
    setSlackToken(null);
    setDmChannelId('');
    setMessages([]);
  };

  const clearTokenAndRetry = async () => {
    await handleLogout();
    Alert.alert('Cleared', 'Token cleared. Try logging in again.');
  };

  // ── Screens ──────────────────────────────────────────────────────────────────

  if (!slackToken) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loginContainer}>
          <Text style={styles.loginTitle}>Connect with your Coach</Text>
          <Text style={styles.loginSubtitle}>Login with Slack to message your coach directly</Text>
          {waitingForCode ? (
            <>
              <ActivityIndicator size="large" color="#DD3333" style={{ marginBottom: 16 }} />
              <Text style={styles.loginSubtitle}>Waiting for Slack authorization...</Text>
            </>
          ) : (
            <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
              <Text style={styles.loginButtonText}>Login with Slack</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={clearTokenAndRetry} style={styles.clearButton}>
            <Text style={styles.clearButtonText}>Clear Stored Token & Retry</Text>
          </TouchableOpacity>
        </View>
        <Navbar ref={navbarRef} activeScreen="SlackDM" />
      </SafeAreaView>
    );
  }

  if (initializing) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#DD3333" />
          <Text style={styles.loadingText}>Connecting to coach...</Text>
        </View>
        <Navbar ref={navbarRef} activeScreen="SlackDM" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Coach DM</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        {messages.length === 0 ? (
          <View style={styles.centerContainer}>
            <Text style={styles.emptyText}>No messages yet. Say hi to your coach!</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.ts}
            contentContainerStyle={styles.messagesList}
            renderItem={({ item }) => {
              const isCoach = !!item.bot_id || !!item.subtype;
              return (
                <View style={[styles.messageBubble, isCoach ? styles.coachBubble : styles.userBubble]}>
                  {isCoach && <Text style={styles.coachLabel}>Coach</Text>}
                  <Text style={[styles.messageText, isCoach ? styles.coachText : styles.userText]}>{item.text}</Text>
                  <Text style={styles.timestamp}>
                    {new Date(parseFloat(item.ts) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              );
            }}
          />
        )}

        <View style={styles.inputContainer}>
          <TextInput
            value={input} onChangeText={setInput} placeholder="Message your coach..."
            placeholderTextColor="#999" style={styles.textInput} multiline maxLength={1000}
          />
          <TouchableOpacity style={[styles.sendButton, !input.trim() && styles.sendButtonDisabled]} onPress={sendMessage} disabled={!input.trim()}>
            <Text style={styles.sendButtonText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
      <Navbar ref={navbarRef} activeScreen="SlackDM" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1F35' },
  flex: { flex: 1 },
  loginContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  loginTitle: { fontSize: 24, fontWeight: 'bold', color: '#fff', marginBottom: 12 },
  loginSubtitle: { fontSize: 15, color: '#aaa', textAlign: 'center', marginBottom: 16 },
  loginButton: { backgroundColor: '#DD3333', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 10, marginBottom: 8 },
  loginButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  clearButton: { marginTop: 20, padding: 10 },
  clearButtonText: { color: '#DD3333', fontSize: 13, textDecorationLine: 'underline' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#aaa', marginTop: 12 },
  emptyText: { color: '#aaa', fontSize: 14, textAlign: 'center', paddingHorizontal: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1e3252' },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  logoutText: { color: '#DD3333', fontSize: 14 },
  messagesList: { padding: 16, paddingBottom: 8 },
  messageBubble: { maxWidth: '80%', borderRadius: 12, padding: 10, marginBottom: 8 },
  userBubble: { backgroundColor: '#DD3333', alignSelf: 'flex-end', borderBottomRightRadius: 2 },
  coachBubble: { backgroundColor: '#1e3252', alignSelf: 'flex-start', borderBottomLeftRadius: 2 },
  coachLabel: { color: '#aaa', fontSize: 11, marginBottom: 3 },
  messageText: { fontSize: 15 },
  userText: { color: '#fff' },
  coachText: { color: '#e0e0e0' },
  timestamp: { color: 'rgba(255,255,255,0.5)', fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
  inputContainer: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, borderTopWidth: 1, borderTopColor: '#1e3252', backgroundColor: '#0B1F35' },
  textInput: { flex: 1, backgroundColor: '#142437', color: '#fff', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10, maxHeight: 100, fontSize: 15, borderWidth: 1, borderColor: '#22364F' },
  sendButton: { backgroundColor: '#DD3333', borderRadius: 20, paddingHorizontal: 18, paddingVertical: 10, marginLeft: 8 },
  sendButtonDisabled: { opacity: 0.4 },
  sendButtonText: { color: '#fff', fontWeight: 'bold' },
});