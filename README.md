# Google Finance API & Web Dashboard

An unofficial, high-fidelity Google Finance REST API and client dashboard built in Node.js. It leverages public Google Finance dataset structures to retrieve real-time stocks, indexes, after-hours quotes, key statistics, company profile summaries, related tickers, historical monthly chart bars, and business news articles without needing commercial API keys.

## Features

- **Real-Time Market Quotes**: Live pricing, currency indicators, point change, and percentage changes.
- **After-Hours / Pre-Market Tracking**: Extracted details for after-hours trades (price, change, percentage).
- **Comprehensive Key Stats**: Grid metadata including Open, High, Low, Market Cap, Volume, Avg Volume, P/E Ratio, Dividend Yield, Beta, EPS, 52-Week High, 52-Week Low, and Shares Outstanding.
- **Company Profiles**: CEO name, employee count, industry sector, headquarters location, website link, and Wikipedia references.
- **Similar Stock Recommendations**: "People Also Search For" ticker grids with pricing updates.
- **Interactive Daily Charts**: Fluid, animated chart rendering representing monthly price trends (using Chart.js).
- **Business News Feed**: List of articles with thumbnails, publishers, titles, and publication times.
- **Interactive API Explorer Playground**: Dynamic code sandbox to query, test, and preview JSON payloads.
- **Automatic Ticker Resolver**: Symbol resolution mapping input strings (like `AAPL`) to full format `AAPL:NASDAQ` across common default exchanges (NASDAQ, NYSE, NSE, BSE, INDEXSP, etc.).

## Technology Stack

- **Backend**: Node.js, Express, CORS
- **Scraper Engine**: Custom Javascript dataset parser targeting wiz-framework datasets (`AF_initDataCallback`)
- **Frontend**: HTML5, Vanilla JavaScript, CSS3 (Glassmorphism & Neon Cyberpunk Dark Theme)
- **Charts**: Chart.js loaded via CDN

## Installation & Setup

1. Clone or copy this repository:
   ```bash
   cd google-finance-api
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Open in browser:
   Visit `http://localhost:3000` to access the interactive web dashboard.

## API Documentation

### 1. Get Stock Details
Returns real-time prices, metrics, profile, related stocks, and news.

- **Endpoint**: `/api/stock/:ticker`
- **Method**: `GET`
- **Example**: `/api/stock/GOOG:NASDAQ` or `/api/stock/INFY:NSE`
- **Response Format**:
  ```json
  {
    "success": true,
    "data": {
      "symbol": "GOOG:NASDAQ",
      "ticker": "GOOG",
      "exchange": "NASDAQ",
      "companyName": "Alphabet Inc Class C",
      "currency": "USD",
      "price": {
        "current": 356.65,
        "change": 22.97,
        "changePercent": 6.8838,
        "afterHours": {
          "current": 354.25,
          "change": -2.40,
          "changePercent": -0.6729
        }
      },
      "keyStats": {
        "marketCap": 4349914331640.625,
        "open": 340.07,
        "high": 358.88,
        "low": 339.16,
        "peRatio": 17.91,
        "dividendYield": 0.25,
        "eps": 19.90,
        "beta": 1.23
        // ...additional stats
      },
      "companyProfile": {
        "ceo": "Sundar Pichai",
        "description": "Alphabet Inc. is an American multinational conglomerate...",
        "website": "https://abc.xyz/",
        "industry": "Interactive media"
      },
      "relatedStocks": [
        { "ticker": "AMZN:NASDAQ", "name": "Amazon.com Inc", "price": "$271.58", "changePercent": "+15.32%" }
        // ...additional entries
      ],
      "news": [
        {
          "url": "https://www.benzinga.com/...",
          "title": "Wonder Boy Blowup Sparks Massive Semiconductor Rally...",
          "publisher": "Benzinga",
          "thumbnail": "https://...",
          "time": "3 hours ago"
        }
      ]
    }
  }
  ```

### 2. Get Historical Chart Points
Returns daily chart prices for the current 1-month period.

- **Endpoint**: `/api/historical/:ticker`
- **Method**: `GET`
- **Example**: `/api/historical/AAPL:NASDAQ`
- **Response Format**:
  ```json
  {
    "success": true,
    "data": {
      "symbol": "AAPL:NASDAQ",
      "historical": [
        {
          "open": 310.22,
          "close": 308.91,
          "high": 312.45,
          "low": 306.12,
          "date": "2026-07-31T16:00:00-04:00",
          "volume": 28456100
        }
        // ...daily entries
      ]
    }
  }
  ```

### 3. Get Stock News Articles
Returns news feed entries for the given stock symbol.

- **Endpoint**: `/api/news/:ticker`
- **Method**: `GET`
- **Example**: `/api/news/TSLA:NASDAQ`

## Disclaimer
This project is for educational and personal reference usage only. Since it relies on scraping public website assets, it should be used in compliance with Google's Terms of Service and robot crawler polite constraints.
