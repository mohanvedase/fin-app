"use client";
import React, { useEffect, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
// Fixed casing to match your file system
import Navigation from "../../components/shared/Navigation";

// Verified API Base
const API_BASE_URL = "http://192.168.0.101:8000";

interface Comment {
  id: string;
  userEmail: string;
  message: string;
  timestamp: Date;
  isRead: boolean;
  sender: "client" | "cymron";
  urgent: boolean;
  userName?: string;
}

const CommentsContent = () => {
  const router = useRouter();
  const [showNav, setShowNav] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [comments, setComments] = useState<Comment[]>([]);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // --- DATA SYNC: FETCH ALL MESSAGES FROM SQLITE ---
  const fetchAllMessages = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/messages/all`);
      if (!res.ok) throw new Error("SQLite fetch failed");
      const data = await res.json();
      
      const mapped = data.map((m: any) => ({
        id: m.id,
        userEmail: m.receiver_id === "admin" ? m.sender_id : m.receiver_id,
        message: m.content,
        timestamp: new Date(m.timestamp),
        isRead: m.is_read || false,
        sender: m.sender_id === "admin" ? "cymron" : "client",
        urgent: m.is_urgent || false,
        userName: m.sender_name || (m.sender_id ? m.sender_id.split("@")[0] : "User")
      }));
      setComments(mapped);
    } catch (err) {
      console.error("Audit Sync Error:", err);
    }
  };

  useEffect(() => {
    fetchAllMessages();
    const interval = setInterval(fetchAllMessages, 8000);
    return () => clearInterval(interval);
  }, []);

  // --- DATA SYNC: SEND RESPONSE TO SQLITE ---
  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedUser) return;

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/messages/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender_id: "admin",
          receiver_id: selectedUser,
          content: newMessage.trim(),
          is_urgent: false
        }),
      });

      if (res.ok) {
        setNewMessage("");
        fetchAllMessages(); // Refresh UI
      }
    } catch (error) {
      console.error("Send Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // --- UI LOGIC: GROUPING USERS ---
  const groupedComments = comments.reduce((acc, comment) => {
    if (!acc[comment.userEmail]) {
      acc[comment.userEmail] = {
        userEmail: comment.userEmail,
        userName: comment.userName || "User",
        lastMessage: comment.message,
        lastTimestamp: comment.timestamp,
      };
    }
    return acc;
  }, {} as Record<string, any>);

  const usersList = Object.values(groupedComments);

  return (
    <div className="min-h-screen bg-[#0B1F35] text-white flex flex-col">
      {/* 1. Integrated Navigation Component */}
      <Navigation 
        title="Urgent Comments" 
        email="admin@nutrition.local" 
        userName="Admin" 
      />

      {/* 2. Main Chat Container */}
      <div className="flex-1 max-w-7xl mx-auto w-full p-4 md:p-6 flex flex-col overflow-hidden">
        <div className="flex flex-1 rounded-2xl overflow-hidden border border-white/10 bg-[#142437] shadow-2xl">
          
          {/* Sidebar: Users List */}
          <div className="w-64 md:w-80 border-r border-white/10 bg-[#1A2C43] overflow-y-auto">
            <div className="p-4 border-b border-white/5 bg-black/20">
              <h2 className="text-xs font-bold uppercase tracking-widest text-white/50">Client Audits</h2>
            </div>
            {usersList.length === 0 ? (
              <div className="p-10 text-center opacity-30 text-xs">No local messages found</div>
            ) : (
              usersList.map((user: any) => (
                <button 
                  key={user.userEmail} 
                  onClick={() => setSelectedUser(user.userEmail)}
                  className={`w-full p-4 text-left border-b border-white/5 hover:bg-white/5 transition-colors ${selectedUser === user.userEmail ? "bg-[#DD3333]/10 border-l-4 border-l-[#DD3333]" : ""}`}
                >
                  <p className="font-bold text-sm truncate">{user.userName}</p>
                  <p className="text-[10px] opacity-40 truncate">{user.lastMessage}</p>
                </button>
              ))
            )}
          </div>
          
          {/* Main Chat Window */}
          <div className="flex-1 flex flex-col bg-[#142437]">
            {selectedUser ? (
              <>
                <div className="p-4 border-b border-white/5 bg-black/10 flex justify-between items-center">
                  <span className="text-sm font-bold">{selectedUser}</span>
                </div>
                
                <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-[url('/grid.svg')] bg-repeat">
                  {comments.filter(c => c.userEmail === selectedUser).map((c) => (
                    <div key={c.id} className={`flex ${c.sender === "cymron" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${c.sender === "cymron" ? "bg-[#DD3333] text-white shadow-lg" : "bg-white/10 text-gray-200 border border-white/5"}`}>
                        {c.message}
                        <div className="text-[9px] opacity-40 mt-1 text-right">
                          {c.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-4 border-t border-white/10 bg-[#1A2C43]">
                  <div className="flex gap-2">
                    <input 
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-[#DD3333] transition-all text-sm" 
                      placeholder="Audit response..." 
                      value={newMessage}
                      onKeyDown={handleKeyPress}
                      onChange={(e) => setNewMessage(e.target.value)}
                    />
                    <button 
                      onClick={handleSendMessage}
                      disabled={loading || !newMessage.trim()}
                      className="bg-[#DD3333] p-3 rounded-xl hover:bg-[#ff4444] disabled:opacity-50 transition-colors"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center opacity-30">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mb-4"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                <p className="text-sm tracking-widest uppercase">Select a client thread</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// --- EXPORT WITH SUSPENSE BOUNDARY ---
export default function FinalCommentsPage() {
  return (
    <Suspense fallback={<div className="bg-[#0B1F35] min-h-screen text-white flex items-center justify-center font-bold tracking-widest animate-pulse">LOADING AUDIT...</div>}>
      <CommentsContent />
    </Suspense>
  );
}