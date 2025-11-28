const express = require('express');
const cors = require('cors');
const axios = require('axios');
const http = require('http');
const socketIo = require('socket.io');
const cheerio = require('cheerio');
const NodeCache = require('node-cache');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Store connected ESP32 devices
const connectedDevices = new Map();

// Cache for coffee prices (1 hour TTL)
const cache = new NodeCache({ stdTTL: 3600 });

// Fallback Hungarian coffee database
const hungarianCoffeeDatabase = [
  { name: 'Nescafé Gold Instant Kávé 200g', price: 1890, brand: 'Nescafé', source: 'Tesco' },
  { name: 'Lavazza Qualità Oro Kávé 250g', price: 2490, brand: 'Lavazza', source: 'Carrefour' },
  { name: 'Jacobs Monarch Instant Kávé 190g', price: 1650, brand: 'Jacobs', source: 'Auchan' },
  { name: 'Tchibo Exclusive Kávé 250g', price: 2150, brand: 'Tchibo', source: 'Tesco' },
  { name: 'Illy Espresso Kávé 250g', price: 3290, brand: 'Illy', source: 'Carrefour' },
  { name: 'Segafredo Zanetti Kávé 250g', price: 2890, brand: 'Segafredo', source: 'Auchan' },
  { name: 'Dallmayr Prodomo Kávé 500g', price: 3450, brand: 'Dallmayr', source: 'Tesco' },
  { name: 'Piacetto Espresso Kávé 250g', price: 1290, brand: 'Piacetto', source: 'Auchan' },
  { name: 'Melitta Bella Crema Kávé 1kg', price: 4890, brand: 'Melitta', source: 'Carrefour' },
  { name: 'Paulig Kulta Kávé 400g', price: 2650, brand: 'Paulig', source: 'Tesco' },
  { name: 'Kimbo Espresso Kávé 250g', price: 2390, brand: 'Kimbo', source: 'Auchan' },
  { name: 'Carte Noire Kávé 250g', price: 2790, brand: 'Carte Noire', source: 'Carrefour' }
];

// Fetch coffee prices from Open Prices API (nyílt adatbázis)
async function fetchFromOpenPrices() {
  try {
    console.log('Fetching from Open Prices API...');
    
    // Search for coffee products in Hungary
    const response = await axios.get('https://prices.openfoodfacts.org/api/v0/products', {
      params: {
        q: 'kávé',
        country: 'Hungary',
        limit: 50
      },
      timeout: 10000
    });

    if (response.data && response.data.products) {
      const coffees = response.data.products
        .filter(p => p.price && p.product_name)
        .map(p => ({
          name: p.product_name,
          price: Math.round(p.price),
          brand: p.brands || 'Unknown',
          source: p.store || 'Open Prices'
        }))
        .sort((a, b) => a.price - b.price)
        .slice(0, 10);

      console.log('Open Prices API returned:', coffees.length, 'products');
      return coffees;
    }
    return [];
  } catch (error) {
    console.error('Open Prices API failed:', error.message);
    return [];
  }
}

// Fetch from Ár.hu (Hungarian price comparison site)
async function fetchFromArHu() {
  try {
    console.log('Fetching from Ár.hu...');
    
    const response = await axios.get('https://ar.hu/search', {
      params: {
        q: 'kávé'
      },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000
    });

    const $ = cheerio.load(response.data);
    const coffees = [];

    $('.product-item').each((i, elem) => {
      if (coffees.length >= 10) return;

      const name = $(elem).find('.product-name').text().trim();
      const priceText = $(elem).find('.product-price').text().trim();
      const price = parseFloat(priceText.replace(/[^\d,]/g, '').replace(',', '.'));
      const store = $(elem).find('.product-store').text().trim();

      if (name && price) {
        coffees.push({
          name: name,
          price: Math.round(price),
          brand: name.split(' ')[0],
          source: store || 'Ár.hu'
        });
      }
    });

    console.log('Ár.hu returned:', coffees.length, 'products');
    return coffees;
  } catch (error) {
    console.error('Ár.hu fetch failed:', error.message);
    return [];
  }
}

// Fetch from Tesco API
async function fetchFromTesco() {
  try {
    console.log('Fetching from Tesco...');
    
    const response = await axios.get('https://www.tesco.hu/api/groceries/search', {
      params: {
        q: 'kávé',
        limit: 20
      },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      timeout: 10000
    });

    if (response.data && response.data.products) {
      const coffees = response.data.products
        .filter(p => p.price && p.name)
        .map(p => ({
          name: p.name,
          price: Math.round(p.price),
          brand: p.brand || 'Tesco',
          source: 'Tesco'
        }))
        .slice(0, 10);

      console.log('Tesco returned:', coffees.length, 'products');
      return coffees;
    }
    return [];
  } catch (error) {
    console.error('Tesco fetch failed:', error.message);
    return [];
  }
}

// Fetch cheapest coffees from all sources
async function getCheapestCoffees() {
  try {
    // Check cache first
    const cached = cache.get('cheapestCoffees');
    if (cached) {
      console.log('Returning cached coffee data');
      return cached;
    }

    console.log('Fetching fresh coffee data from all sources...');
    
    // Fetch from all sources in parallel
    const [openPricesResults, arHuResults, tescoResults] = await Promise.all([
      fetchFromOpenPrices(),
      fetchFromArHu(),
      fetchFromTesco()
    ]);

    // Combine all results
    let allCoffees = [
      ...openPricesResults,
      ...arHuResults,
      ...tescoResults
    ];

    // If API fetching failed, use fallback database
    if (allCoffees.length === 0) {
      console.log('API fetching failed, using fallback database');
      allCoffees = hungarianCoffeeDatabase;
    }

    // Remove duplicates and get 2 cheapest coffees
    const uniqueCoffees = Array.from(
      new Map(allCoffees.map(c => [c.name.toLowerCase(), c])).values()
    );

    const cheapest = uniqueCoffees
      .sort((a, b) => a.price - b.price)
      .slice(0, 2)
      .map(coffee => ({
        name: coffee.name,
        price: coffee.price,
        brand: coffee.brand,
        source: coffee.source
      }));

    // Cache the result
    cache.set('cheapestCoffees', cheapest);
    
    console.log('Fetched cheapest coffees:', cheapest);
    return cheapest;
  } catch (error) {
    console.error('Error fetching coffee data:', error.message);
    
    // Return cached data if available
    const cached = cache.get('cheapestCoffees');
    if (cached) {
      return cached;
    }
    
    // Return fallback data
    return hungarianCoffeeDatabase
      .sort((a, b) => a.price - b.price)
      .slice(0, 2);
  }
}

// API endpoint for getting cheapest coffees
app.get('/api/cheapest-coffees', async (req, res) => {
  try {
    const coffees = await getCheapestCoffees();
    res.json({
      success: true,
      data: coffees,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API endpoint for ESP32 device registration
app.post('/api/esp32/register', (req, res) => {
  const { deviceId, location } = req.body;
  
  if (!deviceId) {
    return res.status(400).json({ error: 'Device ID required' });
  }

  connectedDevices.set(deviceId, {
    location: location || 'Unknown',
    connectedAt: new Date(),
    lastUpdate: new Date()
  });

  res.json({
    success: true,
    message: 'Device registered',
    deviceId
  });
});

// API endpoint for ESP32 to send sensor data
app.post('/api/esp32/data', (req, res) => {
  const { deviceId, temperature, humidity, location } = req.body;

  if (!deviceId) {
    return res.status(400).json({ error: 'Device ID required' });
  }

  const device = connectedDevices.get(deviceId);
  if (device) {
    device.lastUpdate = new Date();
    device.temperature = temperature;
    device.humidity = humidity;
    device.location = location || device.location;
  }

  // Broadcast to all connected clients
  io.emit('esp32-update', {
    deviceId,
    temperature,
    humidity,
    location,
    timestamp: new Date().toISOString()
  });

  res.json({ success: true });
});

// WebSocket connection for real-time updates
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('request-coffee-data', async () => {
    const coffees = await getCheapestCoffees();
    socket.emit('coffee-data', coffees);
  });

  socket.on('request-devices', () => {
    const devices = Array.from(connectedDevices.entries()).map(([id, data]) => ({
      id,
      ...data
    }));
    socket.emit('devices-list', devices);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    connectedDevices: connectedDevices.size,
    timestamp: new Date().toISOString()
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('WebSocket server ready for ESP32 connections');
});
