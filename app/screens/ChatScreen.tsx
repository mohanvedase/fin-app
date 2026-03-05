/**
 * ChatScreen.tsx — React Native (Client App)
 *
 * Features:
 * - Conversation list view
 * - Full message thread view
 * - Real-time via WebSocket
 * - Unread badges
 * - Works with your existing useAuth + apiClient setup
 *
 * Usage in App.tsx / navigator:
 *   <Stack.Screen name="Chat" component={ChatScreen} />
 *   <Stack.Screen name="ChatThread" component={ChatThreadScreen} />
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';
import Navbar from '../components/navbar';
import { Animated } from 'react-native';

// ─── Config ───────────────────────────────────────────────────────────────────
// Change this to your backend URL (same as your apiClient base URL but ws://)
const WS_BASE = 'ws://192.168.0.101:8000';   // ← update to your IP

// ─── Types ────────────────────────────────────────────────────────────────────
interface Conversation {
  email       : string;
  full_name   : string;
  last_message: string;
  last_time   : string;
  unread_count: number;
}

interface Message {
  id         : number;
  sender_id  : string;
  receiver_id: string;
  message    : string;
  is_read    : number;
  created_at : string;
}

// ─────────────────────────────────────────────────────────────────────────────
//  CONVERSATION LIST SCREEN
// ─────────────────────────────────────────────────────────────────────────────
export function ChatScreen({ navigation }: any) {
  const { user }                            = useAuth();
  const [conversations, setConversations]   = useState<Conversation[]>([]);
  const [loading, setLoading]               = useState(true);
  const navOpacity                          = useRef(new Animated.Value(1)).current;
  const navbarRef                           = useRef<any>(null);
  const wsRef                               = useRef<WebSocket | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user?.email) return;
    try {
      const res = await apiClient.get(`/messages/${encodeURIComponent(user.email)}`);
      setConversations(res.data || []);
    } catch (e) {
      console.warn('[Chat] Failed to load conversations:', e);
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  // Connect WebSocket — refresh conversation list when a new message arrives
  useEffect(() => {
    if (!user?.email) return;
    loadConversations();

    const ws = new WebSocket(`${WS_BASE}/ws/${encodeURIComponent(user.email)}`);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.type === 'new_message') {
          loadConversations(); // refresh list
        }
      } catch (_) {}
    };

    ws.onopen  = () => ws.send(JSON.stringify({ type: 'ping' }));
    ws.onerror = (e) => console.warn('[Chat] WS error:', e);

    const keepAlive = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
    }, 30_000);

    return () => {
      clearInterval(keepAlive);
      ws.close();
    };
  }, [user?.email]);

  const formatTime = (ts: string) => {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    return isToday
      ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const renderConversation = ({ item }: { item: Conversation }) => (
    <TouchableOpacity
      style={styles.convRow}
      onPress={() => navigation.navigate('ChatThread', {
        otherEmail: item.email,
        otherName : item.full_name,
      })}
      activeOpacity={0.7}
    >
      {/* Avatar */}
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {(item.full_name || item.email)[0].toUpperCase()}
        </Text>
      </View>

      {/* Content */}
      <View style={styles.convContent}>
        <View style={styles.convTop}>
          <Text style={styles.convName} numberOfLines={1}>{item.full_name || item.email}</Text>
          <Text style={styles.convTime}>{formatTime(item.last_time)}</Text>
        </View>
        <View style={styles.convBottom}>
          <Text style={styles.convPreview} numberOfLines={1}>{item.last_message}</Text>
          {item.unread_count > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.unread_count}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#C7312B" style={{ marginTop: 60 }} />
      ) : conversations.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="chatbubbles-outline" size={64} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>No messages yet</Text>
          <Text style={styles.emptyBody}>Your trainer will reach out to you here.</Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.email}
          renderItem={renderConversation}
          contentContainerStyle={{ paddingBottom: 120 }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          onRefresh={loadConversations}
          refreshing={loading}
        />
      )}

      <Navbar ref={navbarRef} activeScreen="Chat" opacityValue={navOpacity} />
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  CHAT THREAD SCREEN
// ─────────────────────────────────────────────────────────────────────────────
export function ChatThreadScreen({ route, navigation }: any) {
  const { otherEmail, otherName } = route.params;
  const { user }                  = useAuth();

  const [messages, setMessages]   = useState<Message[]>([]);
  const [input,    setInput]      = useState('');
  const [sending,  setSending]    = useState(false);
  const [loading,  setLoading]    = useState(true);

  const flatListRef = useRef<FlatList>(null);
  const wsRef       = useRef<WebSocket | null>(null);
  const myEmail     = user?.email?.toLowerCase() || '';

  // Load history
  const loadHistory = useCallback(async () => {
    try {
      const res = await apiClient.get(
        `/messages/${encodeURIComponent(myEmail)}/${encodeURIComponent(otherEmail)}`
      );
      setMessages(res.data || []);
      // Mark as read
      await apiClient.put(
        `/messages/read/${encodeURIComponent(myEmail)}/${encodeURIComponent(otherEmail)}`
      );
    } catch (e) {
      console.warn('[ChatThread] Load history error:', e);
    } finally {
      setLoading(false);
    }
  }, [myEmail, otherEmail]);

  // WebSocket — append incoming messages in real time
  useEffect(() => {
    loadHistory();

    const ws = new WebSocket(`${WS_BASE}/ws/${encodeURIComponent(myEmail)}`);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.type === 'new_message') {
          const isThisConversation =
            (payload.sender_id   === otherEmail && payload.receiver_id === myEmail) ||
            (payload.sender_id   === myEmail    && payload.receiver_id === otherEmail);

          if (isThisConversation) {
            setMessages(prev => [...prev, payload]);
            // Mark read immediately if we're the receiver
            if (payload.receiver_id === myEmail) {
              apiClient.put(
                `/messages/read/${encodeURIComponent(myEmail)}/${encodeURIComponent(otherEmail)}`
              ).catch(() => {});
            }
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
          }
        }
      } catch (_) {}
    };

    ws.onopen = () => ws.send(JSON.stringify({ type: 'ping' }));

    const keepAlive = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
    }, 30_000);

    return () => {
      clearInterval(keepAlive);
      ws.close();
    };
  }, [myEmail, otherEmail]);

  // Auto-scroll when messages load
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [loading]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || sending) return;

    setSending(true);
    setInput('');
    try {
      await apiClient.post('/messages/send', {
        sender_id  : myEmail,
        receiver_id: otherEmail,
        message    : text,
      });
    } catch (e) {
      setInput(text); // restore on failure
      console.warn('[ChatThread] Send error:', e);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (ts: string) => {
    if (!ts || ts === 'now') return 'Just now';
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const isMine    = item.sender_id === myEmail;
    const prevItem  = messages[index - 1];
    const showDate  = !prevItem || new Date(item.created_at).toDateString() !== new Date(prevItem.created_at).toDateString();

    return (
      <>
        {showDate && (
          <View style={styles.dateDivider}>
            <Text style={styles.dateDividerText}>
              {item.created_at === 'now' ? 'Today' : new Date(item.created_at).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
          </View>
        )}
        <View style={[styles.msgWrapper, isMine ? styles.msgWrapperMine : styles.msgWrapperTheirs]}>
          <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
            <Text style={[styles.bubbleText, isMine ? styles.bubbleTextMine : styles.bubbleTextTheirs]}>
              {item.message}
            </Text>
          </View>
          <Text style={[styles.msgTime, isMine ? { textAlign: 'right' } : { textAlign: 'left' }]}>
            {formatTime(item.created_at)}
            {isMine && (
              <Text style={{ color: item.is_read ? '#4ADE80' : '#94A3B8' }}>
                {item.is_read ? '  ✓✓' : '  ✓'}
              </Text>
            )}
          </Text>
        </View>
      </>
    );
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Header */}
      <View style={styles.threadHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.threadHeaderAvatar}>
          <Text style={styles.avatarText}>{(otherName || otherEmail)[0].toUpperCase()}</Text>
        </View>
        <View style={styles.threadHeaderInfo}>
          <Text style={styles.threadHeaderName}>{otherName || otherEmail}</Text>
          <Text style={styles.threadHeaderSub}>Tap to view profile</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <ActivityIndicator size="large" color="#C7312B" style={{ marginTop: 60 }} />
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, i) => `${item.id}-${i}`}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Type a message…"
            placeholderTextColor="#94A3B8"
            multiline
            maxLength={1000}
            onSubmitEditing={sendMessage}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
            onPress={sendMessage}
            disabled={!input.trim() || sending}
          >
            {sending
              ? <ActivityIndicator size="small" color="#fff" />
              : <Ionicons name="send" size={20} color="#fff" />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F9FC' },

  // Header
  header: {
    backgroundColor:         '#081A2F',
    paddingTop:              44,
    paddingBottom:           20,
    paddingHorizontal:       20,
    borderBottomLeftRadius:  30,
    borderBottomRightRadius: 30,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#fff' },

  threadHeader: {
    backgroundColor:   '#081A2F',
    flexDirection:     'row',
    alignItems:        'center',
    paddingTop:        44,
    paddingBottom:     16,
    paddingHorizontal: 16,
  },
  backBtn:           { marginRight: 12, padding: 4 },
  threadHeaderAvatar: {
    width: 40, height: 40,
    borderRadius:    20,
    backgroundColor: '#C7312B',
    alignItems:      'center',
    justifyContent:  'center',
    marginRight:     10,
  },
  threadHeaderInfo:  { flex: 1 },
  threadHeaderName:  { fontSize: 17, fontWeight: '700', color: '#fff' },
  threadHeaderSub:   { fontSize: 12, color: '#94A3B8', marginTop: 1 },

  // Conversation list
  convRow: {
    flexDirection:     'row',
    alignItems:        'center',
    paddingHorizontal: 16,
    paddingVertical:   14,
    backgroundColor:   '#fff',
  },
  avatar: {
    width:           50, height: 50,
    borderRadius:    25,
    backgroundColor: '#081A2F',
    alignItems:      'center',
    justifyContent:  'center',
    marginRight:     14,
  },
  avatarText:   { color: '#fff', fontWeight: '700', fontSize: 18 },
  convContent:  { flex: 1 },
  convTop:      { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  convName:     { fontSize: 16, fontWeight: '700', color: '#081A2F', flex: 1, marginRight: 8 },
  convTime:     { fontSize: 12, color: '#94A3B8' },
  convBottom:   { flexDirection: 'row', alignItems: 'center' },
  convPreview:  { flex: 1, fontSize: 14, color: '#64748B', marginRight: 8 },
  badge: {
    backgroundColor: '#C7312B',
    borderRadius:    10,
    minWidth:        20,
    height:          20,
    alignItems:      'center',
    justifyContent:  'center',
    paddingHorizontal: 5,
  },
  badgeText:  { color: '#fff', fontSize: 11, fontWeight: '700' },
  separator:  { height: 1, backgroundColor: '#F1F5F9', marginLeft: 80 },

  // Empty state
  empty:      { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#334155', marginTop: 16, marginBottom: 8 },
  emptyBody:  { fontSize: 15, color: '#64748B', textAlign: 'center' },

  // Message thread
  messageList: { padding: 16, paddingBottom: 8 },

  dateDivider: { alignItems: 'center', marginVertical: 16 },
  dateDividerText: {
    fontSize:        12,
    color:           '#94A3B8',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical:   4,
    borderRadius:    12,
  },

  msgWrapper:      { marginBottom: 4, maxWidth: '80%' },
  msgWrapperMine:  { alignSelf: 'flex-end', alignItems: 'flex-end' },
  msgWrapperTheirs:{ alignSelf: 'flex-start', alignItems: 'flex-start' },

  bubble: {
    borderRadius:  18,
    paddingVertical:   10,
    paddingHorizontal: 14,
    elevation:     1,
  },
  bubbleMine:   { backgroundColor: '#C7312B', borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: '#fff', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#E2E8F0' },

  bubbleText:       { fontSize: 15, lineHeight: 21 },
  bubbleTextMine:   { color: '#fff' },
  bubbleTextTheirs: { color: '#1E293B' },

  msgTime: { fontSize: 11, color: '#94A3B8', marginTop: 3, marginHorizontal: 4 },

  // Input bar
  inputBar: {
    flexDirection:     'row',
    alignItems:        'flex-end',
    paddingHorizontal: 12,
    paddingVertical:   10,
    backgroundColor:   '#fff',
    borderTopWidth:    1,
    borderTopColor:    '#E2E8F0',
  },
  input: {
    flex:              1,
    backgroundColor:   '#F1F5F9',
    borderRadius:      24,
    paddingHorizontal: 16,
    paddingVertical:   10,
    fontSize:          15,
    color:             '#1E293B',
    maxHeight:         120,
    marginRight:       10,
  },
  sendBtn: {
    width:           44,
    height:          44,
    borderRadius:    22,
    backgroundColor: '#C7312B',
    alignItems:      'center',
    justifyContent:  'center',
    elevation:       2,
  },
  sendBtnDisabled: { backgroundColor: '#CBD5E1' },
});

export default ChatScreen;