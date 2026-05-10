const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const socketIo = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: '*'
  }
});

app.use(express.json());
app.use(express.static('public', { index: false }));

const stateFile = path.join(__dirname, 'gameState.json');
function loadJSON(filePath, defaultValue) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    return defaultValue;
  }
}

const savedState = loadJSON(stateFile, { buildings: [], users: {}, houseDesigns: [], profiles: [] });
const buildings = savedState.buildings || [];
const users = savedState.users || {};
const houseDesigns = savedState.houseDesigns || [];
const profiles = savedState.profiles || [];

function saveState() {
  fs.writeFileSync(stateFile, JSON.stringify({ buildings, users, houseDesigns, profiles }, null, 2));
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'HomeScreen.html'));
});

app.get('/house-editor', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'HouseEditor.html'));
});

app.get('/game', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'game.html'));
});

app.get('/api/house-designs', (req, res) => {
  res.json(houseDesigns);
});

app.post('/api/save-house-design', (req, res) => {
  const { name, owner, layout } = req.body;
  if (!name || !owner || !layout) {
    return res.status(400).json({ error: 'Invalid design' });
  }
  const bedCount = layout.filter(item => item.type === 'bed').length;
  const chestCount = layout.filter(item => item.type === 'chest').length;
  if (bedCount < 1 || chestCount < 1) {
    return res.status(400).json({ error: 'Design requires at least one bed and one chest.' });
  }
  houseDesigns.push({ id: Date.now().toString(), name, owner, layout, savedAt: new Date().toISOString() });
  saveState();
  res.json({ success: true });
});

app.post('/api/signup', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required.' });
  }
  const badWords = ['bad', 'nasty', 'ugly', 'xxx', 'shit', 'fuck'];
  if (badWords.some(word => username.toLowerCase().includes(word))) {
    return res.status(400).json({ error: 'Username contains inappropriate language.' });
  }
  if (users[username]) {
    return res.status(400).json({ error: 'Username already exists.' });
  }
  users[username] = { username, password, type: 'weatherAnimals', createdAt: new Date().toISOString() };
  profiles.push({ username, type: 'Weather Animals', joinedAt: new Date().toISOString() });
  saveState();
  res.json({ username });
});

app.post('/api/signin', (req, res) => {
  const { username, password } = req.body;
  const user = users[username];
  if (!user || user.password !== password) {
    return res.status(400).json({ error: 'Invalid username or password.' });
  }
  res.json({ username });
});

app.post('/api/google-signin', (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email required.' });
  }
  const username = email.split('@')[0];
  if (!users[username]) {
    users[username] = { username, email, type: 'google', createdAt: new Date().toISOString() };
    profiles.push({ username, type: 'Google', joinedAt: new Date().toISOString() });
    saveState();
  }
  res.json({ username });
});

app.get('/api/profiles', (req, res) => {
  res.json(profiles);
});

const players = {};
let weatherState = { isRaining: false, timeToRain: 600 };

function getRandomSpawn() {
  const radius = 60;
  const angle = Math.random() * Math.PI * 2;
  return {
    x: Math.cos(angle) * (radius * 0.7 + Math.random() * radius * 0.3),
    y: 0.5,
    z: Math.sin(angle) * (radius * 0.7 + Math.random() * radius * 0.3)
  };
}

function getBuildCost(type) {
  const costs = {
    tower: { wood: 10, stone: 5, metal: 0 },
    house: { wood: 15, stone: 10, metal: 0 },
    crafting: { wood: 8, stone: 4, metal: 2 },
    blacksmith: { wood: 10, stone: 15, metal: 5 },
    farm: { wood: 12, stone: 8, metal: 1 },
    mine: { wood: 20, stone: 20, metal: 10 }
  };
  return costs[type] || { wood: 0, stone: 0, metal: 0 };
}

function canAfford(resources, cost) {
  return resources.wood >= cost.wood && resources.stone >= cost.stone && resources.metal >= cost.metal && (resources.gold || 0) >= (cost.gold || 0);
}

io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  players[socket.id] = {
    id: socket.id,
    animal: 'dog',
    position: getRandomSpawn(),
    resources: { wood: 0, stone: 0, metal: 0, gold: 0 },
    buildings: [],
    health: 100,
    kills: 0,
    attackPower: 15
  };

  socket.emit('gameState', { players, weatherState, buildings, profiles });

  socket.on('joinGame', (data) => {
    if (!players[socket.id]) return;
    players[socket.id].animal = data.animal || 'dog';
    players[socket.id].username = data.username || 'Guest';
    socket.broadcast.emit('playerJoined', players[socket.id]);
  });

  socket.on('updatePosition', (position) => {
    if (players[socket.id]) {
      players[socket.id].position = position;
      socket.broadcast.emit('playerMoved', { id: socket.id, position });
    }
  });

  socket.on('toggleWeatherPower', (data) => {
    if (data.active) {
      weatherState.timeToRain = Math.max(8, weatherState.timeToRain - 70);
      io.emit('weatherUpdate', weatherState);
    }
  });

  socket.on('gatherResource', (data) => {
    if (!players[socket.id]) return;
    if (!['wood', 'stone', 'metal', 'gold'].includes(data.type)) return;
    players[socket.id].resources[data.type] += 1;
    io.emit('resourceUpdate', { id: socket.id, resources: players[socket.id].resources });
  });

  socket.on('attackPlayer', ({ targetId }) => {
    if (!players[socket.id] || !players[targetId] || targetId === socket.id) return;
    if (!weatherState.isRaining) return;
    const attacker = players[socket.id];
    const target = players[targetId];
    const dx = attacker.position.x - target.position.x;
    const dz = attacker.position.z - target.position.z;
    const distance = Math.sqrt(dx * dx + dz * dz);
    if (distance > 4) return;

    target.health = Math.max(0, target.health - attacker.attackPower);
    io.emit('playerDamaged', { targetId, newHealth: target.health, attackerId: socket.id });

    if (target.health === 0) {
      attacker.kills += 1;
      io.emit('playerKilled', { targetId, attackerId: socket.id });
      setTimeout(() => {
        if (players[targetId]) {
          players[targetId].health = 100;
          players[targetId].position = getRandomSpawn();
          io.to(targetId).emit('respawn', { position: players[targetId].position, health: 100 });
          io.emit('playerMoved', { id: targetId, position: players[targetId].position });
        }
      }, 3000);
    }
  });

  socket.on('buildStructure', (payload) => {
    if (!players[socket.id]) return;
    const cost = getBuildCost(payload.type);
    if (!canAfford(players[socket.id].resources, cost) || weatherState.isRaining) return;

    players[socket.id].resources.wood -= cost.wood;
    players[socket.id].resources.stone -= cost.stone;
    players[socket.id].resources.metal -= cost.metal;
    if (cost.gold) players[socket.id].resources.gold -= cost.gold;

    const building = {
      id: `${socket.id}-${Date.now()}`,
      owner: socket.id,
      username: players[socket.id]?.username || 'Guest',
      type: payload.type,
      position: payload.position,
      createdAt: new Date().toISOString()
    };
    buildings.push(building);
    players[socket.id].buildings.push(building);
    saveState();

    io.emit('buildingBuilt', { playerId: socket.id, building, resources: players[socket.id].resources });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    delete players[socket.id];
    io.emit('playerLeft', socket.id);
  });
});

setInterval(() => {
  weatherState.timeToRain -= 1;
  if (weatherState.timeToRain <= 0) {
    weatherState.isRaining = !weatherState.isRaining;
    weatherState.timeToRain = weatherState.isRaining ? 60 : 600;
    io.emit('weatherUpdate', weatherState);
  }
}, 1000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});