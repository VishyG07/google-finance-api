const express = require('express');
const cors = require('cors');
const path = require('path');
const scraper = require('./scraper');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Serve static dashboard files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.get('/api/stock/:ticker', async (req, res) => {
  const { ticker } = req.params;
  try {
    const data = await scraper.scrapeStock(ticker);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error(`Error scraping stock details for ${ticker}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get('/api/historical/:ticker', async (req, res) => {
  const { ticker } = req.params;
  try {
    const data = await scraper.scrapeHistorical(ticker);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error(`Error scraping historical chart for ${ticker}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get('/api/news/:ticker', async (req, res) => {
  const { ticker } = req.params;
  try {
    const data = await scraper.scrapeNews(ticker);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error(`Error scraping news for ${ticker}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Handle wildcard route to serve client dashboard
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start listening
app.listen(PORT, () => {
  console.log(`Google Finance API server is running on http://localhost:${PORT}`);
});
