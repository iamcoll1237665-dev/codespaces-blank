# Weather Animals

A 3D multiplayer .io game where cats and dogs control the weather and build fortresses.

## Features

- Choose between Dog or Cat (more animals coming soon)
- 3D multiplayer gameplay
- Weather control mechanics
- Build fortresses when no rain (10-minute cycles)
- Gather materials to build towers, houses, crafting tables, and blacksmiths

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the server:
   ```bash
   npm start
   ```

3. Open your browser and go to `http://localhost:3000`

4. To publish as a real `.io` game, deploy this app to a cloud host and point your domain to the server.

## Gameplay

- **Controls**: WASD or Arrow keys to move, B to build (when not raining)
- **Weather Cycle**: Sunny for 10 minutes, then raining for 1 minute
- **Building**: Requires 10 materials, can only build during sunny periods
- **Materials**: Gathered automatically over time
- **Multiplayer**: Real-time with other players

## Features Implemented

- Realistic island map with beaches, jungle, taiga, mountains, and snow peaks
- 3D multiplayer with Socket.io
- Weather system with sunny/rain cycles
- Cute cat and dog character models
- Resource gathering and building system
- Real-time player positions, buildings, and map data
- Water ocean, tropical forest, and ranged biome zones

## Implemented Enhancements

- Dog and Cat player types with improved voxel-style character models
- Detailed building types: towers, houses, crafting tables, blacksmiths, farms, and mines
- Expanded island archipelago with duplicate island terrain for a massive world
- Real-time multiplayer combat with health, kills, respawn, and player damage
- Click-to-gather resources from trees and resource nodes
- Weather cycles with rainstorms and a weather power toggle
- Biome-specific zones with jungle, forest, taiga, desert, mountains, and snow
- Dynamic UI showing selected build mode, health, kills, score, and weather state
- Larger, more immersive 3D world with expanded vegetation and resource distribution
- Improved camera control: pointer-facing movement and right-drag rotation
