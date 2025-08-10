import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2, Users, Wifi, MessageCircle, Send } from 'lucide-react';
import io from 'socket.io-client';

const AudioSyncApp = () => {
  // Audio and playback state
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  
  // Socket and sync state
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [userCount, setUserCount] = useState(0);
  const [latency, setLatency] = useState(0);
  
  // Chat state
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [showChat, setShowChat] = useState(false);
  const messagesEndRef = useRef(null);
  
  // Waveform animation state
  const [waveformBars, setWaveformBars] = useState(Array(50).fill(0.1));

  // Initialize socket connection and audio
  useEffect(() => {
    // Connect to WebSocket
    socketRef.current = io('http://localhost:3000');
    
    socketRef.current.on('connect', () => {
      setIsConnected(true);
      setUserCount(prev => prev + 1);
    });
    
    socketRef.current.on('disconnect', () => {
      setIsConnected(false);
    });
    
    // Handle sync events from server
    socketRef.current.on('sync', (roomState) => {
      const now = Date.now();
      const timeDiff = (now - roomState.lastUpdate) / 1000;
      const adjustedPosition = roomState.position + (roomState.isPlaying ? timeDiff : 0);
      
      setIsPlaying(roomState.isPlaying);
      
      // Only sync if difference is significant (>200ms)
      if (Math.abs(position - adjustedPosition) > 0.2) {
        setPosition(adjustedPosition);
        if (audioRef.current) {
          audioRef.current.currentTime = adjustedPosition;
        }
      }
      
      setLatency(Date.now() - roomState.lastUpdate);
    });
    
    // Handle chat messages
    socketRef.current.on('new-message', (message) => {
      setMessages(prev => [...prev, message]);
    });
    
    // Initialize audio element
    if (audioRef.current) {
      audioRef.current.src = 'http://localhost:3000/stream';
      audioRef.current.volume = volume;
      
      audioRef.current.addEventListener('loadedmetadata', () => {
        setDuration(audioRef.current.duration);
      });
      
      audioRef.current.addEventListener('timeupdate', () => {
        setPosition(audioRef.current.currentTime);
      });
    }
    
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  // Waveform animation effect
  useEffect(() => {
    let animationFrame;
    
    const animateWaveform = () => {
      if (isPlaying) {
        setWaveformBars(bars => bars.map(() => 
          0.1 + Math.random() * (0.3 + Math.sin(Date.now() * 0.001) * 0.2)
        ));
      }
      animationFrame = requestAnimationFrame(animateWaveform);
    };
    
    if (isPlaying) {
      animateWaveform();
    }
    
    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }
    };
  }, [isPlaying]);

  // Scroll chat to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Control handlers
  const handlePlayPause = () => {
    if (isPlaying) {
      socketRef.current?.emit('pause');
      audioRef.current?.pause();
    } else {
      socketRef.current?.emit('play');
      audioRef.current?.play().catch(e => console.log("Playback failed:", e));
    }
  };

  const handleSeek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newPosition = (clickX / rect.width) * duration;
    
    socketRef.current?.emit('seek', newPosition);
    if (audioRef.current) {
      audioRef.current.currentTime = newPosition;
    }
    setPosition(newPosition);
  };

  const handleVolumeChange = (e) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (audioRef.current) {
      audioRef.current.volume = newVolume;
    }
  };

  const sendMessage = () => {
    if (inputMessage.trim() && socketRef.current) {
      socketRef.current.emit('send-message', inputMessage);
      setInputMessage('');
    }
  };

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getUserColor = (userId) => {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD'];
    const hash = userId.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
    return colors[hash % colors.length];
  };

  return (
    <div className="min-h-screen bg-spotify-black text-white relative overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-spotify-green/5 to-transparent" />
      
      {/* Header */}
      <div className="relative z-10 p-6">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-r from-spotify-green to-spotify-green-hover flex items-center justify-center shadow-glow">
              <Wifi className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Muse Sync</h1>
              <p className="text-white/60 text-sm">Synchronized Audio Experience</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Connection Status */}
            <div className="glass flex items-center gap-2 px-3 py-2 rounded-full shadow-glass">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-spotify-green animate-pulse-gentle' : 'bg-red-500'}`} />
              <span className="text-sm">{isConnected ? 'Connected' : 'Disconnected'}</span>
            </div>
            
            {/* User Count */}
            <div className="glass flex items-center gap-2 px-3 py-2 rounded-full shadow-glass">
              <Users className="w-4 h-4" />
              <span className="text-sm">{userCount}</span>
            </div>
            
            {/* Latency */}
            <div className="glass px-3 py-2 rounded-full shadow-glass">
              <span className="text-sm">{latency}ms</span>
            </div>
          </div>
        </div>

        {/* Main Player Card */}
        <div className="max-w-4xl mx-auto">
          <div className="glass-strong rounded-3xl p-8 shadow-glass">
            {/* Track Info */}
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-white to-spotify-light-gray bg-clip-text text-transparent">
                default.mp3
              </h2>
              <p className="text-white/60">Synchronized Audio Stream</p>
            </div>

            {/* Waveform Visualization */}
            <div className="flex items-end justify-center gap-1 mb-8 h-20">
              {waveformBars.map((height, i) => (
                <div
                  key={i}
                  className="bg-gradient-to-t from-spotify-green to-spotify-green-hover rounded-full transition-all duration-75"
                  style={{
                    width: '3px',
                    height: `${height * 100}%`,
                    opacity: isPlaying ? 0.8 : 0.3
                  }}
                />
              ))}
            </div>

            {/* Progress Bar */}
            <div className="mb-6">
              <div 
                className="w-full h-2 bg-white/10 rounded-full cursor-pointer relative overflow-hidden group"
                onClick={handleSeek}
              >
                <div 
                  className="h-full bg-gradient-to-r from-spotify-green to-spotify-green-hover rounded-full transition-all duration-300"
                  style={{ width: `${duration ? (position / duration) * 100 : 0}%` }}
                />
                <div 
                  className="absolute top-1/2 w-4 h-4 bg-white rounded-full shadow-lg transform -translate-y-1/2 transition-all duration-300 group-hover:scale-110"
                  style={{ left: `calc(${duration ? (position / duration) * 100 : 0}% - 8px)` }}
                />
              </div>
              <div className="flex justify-between text-sm text-white/60 mt-2">
                <span>{formatTime(position)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-8 mb-6">
              <button
                onClick={handlePlayPause}
                className="w-16 h-16 bg-gradient-to-r from-spotify-green to-spotify-green-hover rounded-full flex items-center justify-center hover:scale-105 transition-all duration-200 shadow-glow hover:shadow-xl"
              >
                {isPlaying ? <Pause className="w-8 h-8" /> : <Play className="w-8 h-8 ml-1" />}
              </button>
            </div>

            {/* Volume Control */}
            <div className="flex items-center justify-center gap-4">
              <Volume2 className="w-5 h-5 text-white/60" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={handleVolumeChange}
                className="w-32 h-1 bg-white/10 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #1DB954 0%, #1DB954 ${volume * 100}%, rgba(255,255,255,0.1) ${volume * 100}%, rgba(255,255,255,0.1) 100%)`
                }}
              />
              <span className="text-sm text-white/60 w-8">{Math.round(volume * 100)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Chat Toggle Button */}
      <button
        onClick={() => setShowChat(!showChat)}
        className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-r from-spotify-green to-spotify-green-hover rounded-full flex items-center justify-center shadow-glow hover:scale-105 transition-all duration-200 z-50"
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      {/* Chat Panel */}
      <div className={`fixed right-0 top-0 h-full w-80 bg-black/50 backdrop-blur-xl border-l border-white/10 transform transition-transform duration-300 z-40 ${showChat ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="p-4 border-b border-white/10 bg-white/5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Live Chat</h3>
            <div className="text-sm text-white/60">{messages.length} messages</div>
          </div>
        </div>
        
        <div className="flex-1 p-4 h-[calc(100vh-140px)] overflow-y-auto">
          {messages.length === 0 ? (
            <div className="text-center text-white/40 mt-8">
              <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No messages yet. Start the conversation!</p>
            </div>
          ) : (
            messages.map((msg, i) => (
              <div key={i} className="mb-4 animate-fade-in">
                <div className="flex items-center gap-2 mb-1">
                  <div 
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: getUserColor(msg.user) }}
                  />
                  <span className="text-sm text-white/60">{msg.user}</span>
                  <span className="text-xs text-white/40">
                    {new Date(msg.time).toLocaleTimeString()}
                  </span>
                </div>
                <div className="bg-white/10 rounded-lg p-3 ml-5 hover:bg-white/15 transition-colors">
                  <p className="text-sm">{msg.text}</p>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
        
        <div className="p-4 border-t border-white/10 bg-white/5">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
              placeholder="Type a message..."
              className="flex-1 bg-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-spotify-green placeholder-white/40 transition-all"
            />
            <button
              onClick={sendMessage}
              disabled={!inputMessage.trim()}
              className="w-10 h-10 bg-spotify-green rounded-lg flex items-center justify-center hover:bg-spotify-green-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Audio Element */}
      <audio
        ref={audioRef}
        preload="metadata"
        crossOrigin="anonymous"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />
    </div>
  );
};

export default AudioSyncApp;