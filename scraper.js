const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:109.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
];

function getRandomUserAgent() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

const KNOWN_TICKERS = {
  'AAPL': 'AAPL:NASDAQ',
  'GOOG': 'GOOG:NASDAQ',
  'GOOGL': 'GOOGL:NASDAQ',
  'MSFT': 'MSFT:NASDAQ',
  'AMZN': 'AMZN:NASDAQ',
  'TSLA': 'TSLA:NASDAQ',
  'NVDA': 'NVDA:NASDAQ',
  'META': 'META:NASDAQ',
  'NFLX': 'NFLX:NASDAQ',
  'AMD': 'AMD:NASDAQ',
  'INTC': 'INTC:NASDAQ',
  'BABA': 'BABA:NYSE',
  'INFY': 'INFY:NSE',
  'TCS': 'TCS:NSE',
  'RELIANCE': 'RELIANCE:NSE',
  'BTC': 'BTC-USD',
  'ETH': 'ETH-USD'
};

async function getSpellCorrection(query, retries = 1) {
  const url = `https://suggestqueries.google.com/complete/search?client=chrome&hl=en&gl=us&q=${encodeURIComponent(query)}`;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': getRandomUserAgent()
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json[1] && json[1].length > 0) {
          return json[1][0];
        }
      } else {
        console.warn(`getSpellCorrection status warning (attempt ${attempt + 1}): ${res.status}`);
      }
    } catch (e) {
      console.error(`getSpellCorrection error (attempt ${attempt + 1}):`, e.message);
    }
    if (attempt < retries) {
      await new Promise(r => setTimeout(r, 200));
    }
  }
  return query;
}

async function searchYahooFinance(query, retries = 1) {
  const url = `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}`;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': getRandomUserAgent()
        }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.quotes && json.quotes.length > 0) {
          return json.quotes;
        }
      } else {
        console.warn(`searchYahooFinance status warning (attempt ${attempt + 1}): ${res.status}`);
      }
    } catch (e) {
      console.error(`searchYahooFinance error (attempt ${attempt + 1}):`, e.message);
    }
    if (attempt < retries) {
      await new Promise(r => setTimeout(r, 200));
    }
  }
  return [];
}

function mapYahooToGoogleTicker(yahooSymbol, exchange) {
  if (!yahooSymbol) return null;
  if (yahooSymbol.includes('-')) return yahooSymbol;
  
  let ticker = yahooSymbol;
  let googleExchange = '';
  
  if (yahooSymbol.includes('.')) {
    const parts = yahooSymbol.split('.');
    ticker = parts[0];
    const suffix = parts[1];
    
    if (suffix === 'NS') googleExchange = 'NSE';
    else if (suffix === 'BO') googleExchange = 'BSE';
    else if (suffix === 'L') googleExchange = 'LON';
    else if (suffix === 'T') googleExchange = 'TYO';
    else if (suffix === 'HK') googleExchange = 'HKG';
    else if (suffix === 'DE') googleExchange = 'FRA';
    else if (suffix === 'SA') googleExchange = 'BVMF';
  } else {
    if (exchange === 'NMS' || exchange === 'NGM') googleExchange = 'NASDAQ';
    else if (exchange === 'NYQ') googleExchange = 'NYSE';
    else if (exchange === 'ASE') googleExchange = 'AMEX';
  }
  
  return googleExchange ? `${ticker}:${googleExchange}` : ticker;
}

function scoreQuote(quote, query) {
  let score = 0;
  const symbol = quote.symbol.toUpperCase();
  const q = query.toUpperCase();
  const cleanSymbol = symbol.split('.')[0];
  const name = (quote.shortname || quote.longname || '').toUpperCase();
  
  // 1. Symbol matching
  if (cleanSymbol === q) {
    score += (quote.quoteType === 'EQUITY') ? 1000 : 300;
  } else if (cleanSymbol.startsWith(q)) {
    score += 500;
  } else if (cleanSymbol.includes(q)) {
    score += 200;
  }
  
  // 2. Name matching
  if (name.includes(q)) {
    score += 300;
    if (name.startsWith(q)) {
      score += 200;
    }
  }
  
  // 3. Asset type mapping - Equity is highly preferred
  if (quote.quoteType === 'EQUITY') {
    score += 850;
  } else if (quote.quoteType === 'ETF') {
    score += 100;
  }
  
  // 4. Exchange preference
  const exchange = (quote.exchange || '').toUpperCase();
  if (['NMS', 'NGM', 'NYQ'].includes(exchange)) {
    score += 100;
  } else if (exchange === 'NSI') {
    score += 105;
  } else if (['BSE', 'LSE'].includes(exchange)) {
    score += 100;
  }
  
  // 5. Tie breaker using Yahoo's relevance score
  score += (quote.score || 0) / 100000;
  
  return score;
}

async function resolveTicker(ticker) {
  if (ticker.includes(':') || ticker.includes('-')) {
    return ticker;
  }
  
  const upper = ticker.toUpperCase();
  if (KNOWN_TICKERS[upper]) {
    return KNOWN_TICKERS[upper];
  }
  
  let quotes = await searchYahooFinance(ticker);
  let bestQueryUsed = ticker;
  
  if (quotes.length === 0) {
    const correctedQuery = await getSpellCorrection(ticker);
    if (correctedQuery && correctedQuery.toLowerCase() !== ticker.toLowerCase()) {
      quotes = await searchYahooFinance(correctedQuery);
      bestQueryUsed = correctedQuery;
    }
  }
  
  if (quotes.length > 0) {
    quotes.sort((a, b) => scoreQuote(b, bestQueryUsed) - scoreQuote(a, bestQueryUsed));
    const bestQuote = quotes[0];
    const googleTicker = mapYahooToGoogleTicker(bestQuote.symbol, bestQuote.exchange);
    if (googleTicker) {
      console.log(`Smart resolved query "${ticker}" to ticker "${googleTicker}"`);
      return googleTicker;
    }
  }
  
  return upper;
}

function extractDataset(html, key) {
  const regex = new RegExp(`key:\\s*'${key}'[\\s\\S]*?data:\\s*([\\s\\S]*?)\\s*,\\s*sideChannel:`, 'i');
  const match = regex.exec(html);
  if (!match) {
    const fallbackRegex = new RegExp(`key:\\s*'${key}'[\\s\\S]*?data:\\s*([\\s\\S]*?)\\s*\\}\\s*\\)\\s*;`, 'i');
    const fallbackMatch = fallbackRegex.exec(html);
    if (!fallbackMatch) return null;
    return evaluateData(fallbackMatch[1]);
  }
  return evaluateData(match[1]);
}

function evaluateData(dataStr) {
  try {
    const fn = new Function(`return ${dataStr}`);
    return fn();
  } catch (e) {
    return null;
  }
}

function extractSimilarStocks(html) {
  const regex = /<a[^>]*href="(?:\.\/quote\/|\/finance\/quote\/)([A-Z0-9_\-\.]+:[A-Z0-9_\-\.]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let match;
  const seen = new Set();
  const similar = [];
  while ((match = regex.exec(html)) !== null) {
    const ticker = match[1];
    const content = match[2];
    
    const nameMatch = /<bdi[^>]*>([^<]+)<\/bdi>|<div class="Xc5F3b">[^<]*<bdi[^>]*>([^<]+)<\/bdi>/i.exec(content);
    const priceMatch = /jsname="Pdsbrc"[^>]*><span>([^<]+)</i.exec(content);
    const changePercentMatch = /jsname="vY9t3b"[^>]*>[\s\S]*?<span>([^<]+)</i.exec(content) || /jsname="vY9t3b"[^>]*><span[^>]*>([^<]+)</i.exec(content);
    
    const name = nameMatch ? (nameMatch[1] || nameMatch[2]).trim() : '';
    const price = priceMatch ? priceMatch[1].trim() : '';
    const changePercent = changePercentMatch ? changePercentMatch[1].trim() : '';
    
    if (price && name) {
      const entry = { ticker, name, price, changePercent };
      const key = `${ticker}:${price}`;
      if (!seen.has(key)) {
        seen.add(key);
        similar.push(entry);
      }
    }
  }
  return similar;
}

async function scrapeStock(rawTicker) {
  const symbol = await resolveTicker(rawTicker);
  const url = `https://www.google.com/finance/quote/${symbol}`;
  const userAgent = getRandomUserAgent();
  
  const res = await fetch(url, {
    headers: {
      'User-Agent': userAgent,
      'Accept-Language': 'en-US,en;q=0.9'
    }
  });
  
  if (!res.ok) {
    throw new Error(`Google Finance returned HTTP status ${res.status}`);
  }
  
  const html = await res.text();
  
  // Extract Quote and Company Info from ds:2
  const ds2 = extractDataset(html, 'ds:2') || extractDataset(html, 'ds:15');
  const quoteEntry = ds2 && ds2[0] && ds2[0][0] && ds2[0][0][0];
  
  if (!quoteEntry) {
    throw new Error(`Could not parse stock quotes for symbol ${symbol}. Check if symbol exists.`);
  }
  
  const ticker = quoteEntry[1] ? quoteEntry[1][0] : '';
  const exchange = quoteEntry[1] ? quoteEntry[1][1] : '';
  const companyName = quoteEntry[2] || '';
  const currency = quoteEntry[4] || '';
  
  // Price details
  const priceDetails = quoteEntry[5] || [];
  const currentPrice = priceDetails[0] || null;
  const priceChange = priceDetails[1] || null;
  const priceChangePercent = priceDetails[2] || null;
  
  // After hours details (index 16)
  const afterHoursDetails = quoteEntry[16] || [];
  const afterHoursPrice = afterHoursDetails[0] || null;
  const afterHoursChange = afterHoursDetails[1] || null;
  const afterHoursChangePercent = afterHoursDetails[2] || null;
  
  // Extract Stats & Profile from ds:3
  const ds3 = extractDataset(html, 'ds:3');
  const companyInfo = ds3 && ds3[0] && ds3[0][0];
  
  let companyProfile = {};
  let keyStats = {};
  
  if (companyInfo) {
    companyProfile = {
      description: companyInfo[2] || '',
      headquarters: companyInfo[3] ? companyInfo[3].filter(Boolean).join(', ') : '',
      founded: companyInfo[4] ? companyInfo[4].filter(x => x !== null).join('-') : '',
      ceo: companyInfo[5] || '',
      employees: companyInfo[6] || null,
      website: companyInfo[22] || '',
      wikipedia: companyInfo[30] || '',
      industry: companyInfo[71] || ''
    };
    
    keyStats = {
      marketCap: companyInfo[7] || null,
      prevClose: companyInfo[8] || null,
      open: companyInfo[9] || null,
      high: companyInfo[10] || null,
      low: companyInfo[11] || null,
      yearHigh: companyInfo[12] || null,
      yearLow: companyInfo[13] || null,
      volume: companyInfo[14] || null,
      peRatio: companyInfo[16] || null,
      dividendYield: companyInfo[17] || null,
      avgVolume: companyInfo[18] || null,
      eps: companyInfo[19] || null,
      beta: companyInfo[20] || null,
      sharesOutstanding: companyInfo[21] || null,
      exDividendDate: companyInfo[70] ? companyInfo[70].filter(x => x !== null && typeof x !== 'object').join('-') : ''
    };
  }
  
  // Extract Related Stocks
  const relatedStocks = extractSimilarStocks(html);
  
  // Extract News from ds:18
  const ds18 = extractDataset(html, 'ds:18');
  const news = [];
  if (ds18 && ds18[0]) {
    for (const item of ds18[0]) {
      news.push({
        url: item[0],
        title: item[1],
        publisher: item[2],
        thumbnail: item[3] || null,
        time: item[4] || ''
      });
    }
  }
  
  return {
    symbol,
    ticker,
    exchange,
    companyName,
    currency,
    price: {
      current: currentPrice,
      change: priceChange,
      changePercent: priceChangePercent,
      afterHours: afterHoursPrice ? {
        current: afterHoursPrice,
        change: afterHoursChange,
        changePercent: afterHoursChangePercent
      } : null
    },
    keyStats,
    companyProfile,
    relatedStocks,
    news
  };
}

async function scrapeHistorical(rawTicker) {
  const symbol = await resolveTicker(rawTicker);
  const url = `https://www.google.com/finance/quote/${symbol}`;
  const userAgent = getRandomUserAgent();
  
  const res = await fetch(url, { headers: { 'User-Agent': userAgent, 'Accept-Language': 'en-US,en;q=0.9' } });
  if (!res.ok) {
    throw new Error(`Google Finance returned HTTP status ${res.status}`);
  }
  
  const html = await res.text();
  const ds13 = extractDataset(html, 'ds:13');
  const bars = ds13 && ds13[0] && ds13[0][0] && ds13[0][0][3] && ds13[0][0][3][0] && ds13[0][0][3][0][2];
  
  const historical = [];
  if (bars) {
    for (const bar of bars) {
      historical.push({
        open: bar[0],
        close: bar[1],
        high: bar[2],
        low: bar[3],
        date: bar[4],
        volume: bar[5]
      });
    }
  }
  
  return {
    symbol,
    historical
  };
}

async function scrapeNews(rawTicker) {
  const symbol = await resolveTicker(rawTicker);
  const url = `https://www.google.com/finance/quote/${symbol}`;
  const userAgent = getRandomUserAgent();
  
  const res = await fetch(url, { headers: { 'User-Agent': userAgent, 'Accept-Language': 'en-US,en;q=0.9' } });
  if (!res.ok) {
    throw new Error(`Google Finance returned HTTP status ${res.status}`);
  }
  
  const html = await res.text();
  const ds18 = extractDataset(html, 'ds:18');
  const news = [];
  if (ds18 && ds18[0]) {
    for (const item of ds18[0]) {
      news.push({
        url: item[0],
        title: item[1],
        publisher: item[2],
        thumbnail: item[3] || null,
        time: item[4] || ''
      });
    }
  }
  
  return {
    symbol,
    news
  };
}

module.exports = {
  scrapeStock,
  scrapeHistorical,
  scrapeNews,
  resolveTicker
};
