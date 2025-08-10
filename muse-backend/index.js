const express = require('express');
const cors = require('cors');
const { createServer } = require('http');
const { Server } = require('socket.io');
const path = require('fs');
const fs = require('fs');

const app = express();
const server = createServer(app);

// Configuration
const AUDIO_FILE = './audio/default.mp3'; // Replace with your file
const AUDIO_TYPE = 'audio/mpeg'; // Change if using .wav/.ogg

// Middleware
app.use(cors({ origin: 'http://localhost:5173' }));

// Audio Streaming Endpoint
app.get('/stream', (req, res) => {
  const stat = fs.statSync(AUDIO_FILE);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize-1;
    const chunkSize = end - start + 1;
    const file = fs.createReadStream(AUDIO_FILE, { start, end });
    
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': AUDIO_TYPE
    });
    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': AUDIO_TYPE
    });
    fs.createReadStream(AUDIO_FILE).pipe(res);
  }
});

// Real-Time Sync System
const io = new Server(server, {
  cors: { origin: 'http://localhost:5173' }
});

const roomState = {
  isPlaying: false,
  position: 0,
  lastUpdate: Date.now()
};

setInterval(() => {
  if (roomState.isPlaying) {
    roomState.position += (Date.now() - roomState.lastUpdate) / 1000;
    roomState.lastUpdate = Date.now();
  }
}, 500);

io.on('connection', (socket) => {
  // Send current state to new user
  socket.emit('sync', roomState);

  // Control handlers
  socket.on('play', () => {
    roomState.isPlaying = true;
    roomState.lastUpdate = Date.now();
    io.emit('sync', roomState);
  });

  socket.on('pause', () => {
    roomState.isPlaying = false;
    roomState.position += (Date.now() - roomState.lastUpdate) / 1000;
    io.emit('sync', roomState);
  });

  socket.on('seek', (position) => {
    roomState.position = position;
    roomState.lastUpdate = Date.now();
    io.emit('sync', roomState);
  });

  // Chat system (unchanged)
  socket.on('send-message', (msg) => {
    io.emit('new-message', {
      user: socket.id.slice(0, 6),
      text: msg,
      time: new Date()
    });
  });
});

server.listen(3000, () => console.log(`
  Server running!
  Audio: http://localhost:3000/stream
  WS: ws://localhost:3000
`));