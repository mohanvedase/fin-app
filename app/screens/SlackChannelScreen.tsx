import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, TextInput, FlatList, ActivityIndicator,
  StyleSheet, SafeAreaView, TouchableOpacity, KeyboardAvoidingView, Platform
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import Navbar from '../components/navbar';

const PUBLIC_CHANNEL_ID = process.env.PUBLIC_CHANNEL_ID!;

export default function SlackChannelScreen() {
  const [slackToken, setSlackToken] = useState<string | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const flatListRef = useRef<FlatList>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const navbarRef = useRef(null);

  useEffect(() => {
    (async () => {
      // Reuse the token stored during DM login
      const token = await SecureStore.getItemAsync('slackUserToken');
      if (token) {
        setSlackToken(token);
        fetchMessages(token);
        pollRef.current = setInterval(() => fetchMessages(token), 8000);
      }
      setLoading(false);
    })();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const fetchMessages = async (token: string) => {
    try {
      const res = await fetch(
        `https://slack.com/api/conversations.history?channel=${PUBLIC_CHANNEL_ID}&limit=50`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (data.ok) {
        // Resolve usernames
        const userCache: Record<string, string> = {};
        const withNames = await Promise.all(
          (data.messages || []).map(async (msg: any) => {
            if (!msg.user) return { ...msg, username: 'System' };
            if (userCache[msg.user]) return { ...msg, username: userCache[msg.user] };
            try {
              const uRes = await fetch(
                `https://slack.com/api/users.info?user=${msg.user}`,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              const uData = await uRes.json();
              const name = uData.user?.real_name || uData.user?.name || 'Unknown';
              userCache[msg.user] = name;
              return { ...msg, username: name };
            } catch {
              return { ...msg, username: 'Unknown' };
            }
          })
        );
        const sorted = withNames.sort(
          (a: any, b: any) => parseFloat(a.ts) - parseFloat(b.ts)
        );
        setMessages(sorted);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    } catch (e) {
      console.error('Channel fetch error:', e);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !slackToken) return;
    const text = input.trim();
    setInput('');
    try {
      const res = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${slackToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ channel: PUBLIC_CHANNEL_ID, text }),
      });
      const data = await res.json();
      if (data.ok) {
        await fetchMessages(slackToken);
      }
    } catch (e: any) {
      console.error('Send error:', e);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator style={styles.loader} color="#DD3333" />
        <Navbar ref={navbarRef} activeScreen="SlackChannel" />
      </SafeAreaView>
    );
  }

  if (!slackToken) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.noTokenText}>
            Please login via the DM screen first
          </Text>
        </View>
        <Navbar ref={navbarRef} activeScreen="SlackChannel" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}># Team Channel</Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.ts}
          contentContainerStyle={styles.messagesList}
          renderItem={({ item }) => (
            <View style={styles.messageRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(item.username || 'U').charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.messageContent}>
                <View style={styles.messageHeader}>
                  <Text style={styles.username}>{item.username || 'Unknown'}</Text>
                  <Text style={styles.timestamp}>
                    {new Date(parseFloat(item.ts) * 1000).toLocaleTimeString([], {
                      hour: '2-digit', minute: '2-digit'
                    })}
                  </Text>
                </View>
                <Text style={styles.messageText}>{item.text}</Text>
              </View>
            </View>
          )}
        />

        <View style={styles.inputContainer}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Message the team..."
            placeholderTextColor="#999"
            style={styles.textInput}
            multiline
            maxLength={1000}
          />
          <TouchableOpacity
            style={[styles.sendButton, !input.trim() && styles.sendButtonDisabled]}
            onPress={sendMessage}
            disabled={!input.trim()}
          >
            <Text style={styles.sendButtonText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Navbar ref={navbarRef} activeScreen="SlackChannel" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1F35' },
  flex: { flex: 1 },
  loader: { flex: 1 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  noTokenText: { color: '#aaa', fontSize: 16 },
  header: {
    padding: 16, borderBottomWidth: 1, borderBottomColor: '#1e3252'
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  messagesList: { padding: 16 },
  messageRow: { flexDirection: 'row', marginBottom: 16 },
  avatar: {
    width: 36, height: 36, borderRadius: 8,
    backgroundColor: '#DD3333', justifyContent: 'center',
    alignItems: 'center', marginRight: 10, flexShrink: 0
  },
  avatarText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  messageContent: { flex: 1 },
  messageHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  username: { color: '#fff', fontWeight: 'bold', fontSize: 14, marginRight: 8 },
  timestamp: { color: '#666', fontSize: 11 },
  messageText: { color: '#ccc', fontSize: 14, lineHeight: 20 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'flex-end',
    padding: 12, borderTopWidth: 1, borderTopColor: '#1e3252'
  },
  textInput: {
    flex: 1, backgroundColor: '#142437', color: '#fff',
    borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10,
    maxHeight: 100, fontSize: 15, borderWidth: 1, borderColor: '#22364F'
  },
  sendButton: {
    backgroundColor: '#DD3333', borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 10, marginLeft: 8
  },
  sendButtonDisabled: { opacity: 0.4 },
  sendButtonText: { color: '#fff', fontWeight: 'bold' },
});