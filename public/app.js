// App Controller state management
let chartInstance = null;
let currentSymbol = "GOOG:NASDAQ";
let activeTab = "tab-stock";
let currentStockData = null;
let currentHistoricalData = null;
let currentNewsData = null;

// DOM Elements
const searchForm = document.getElementById("search-form");
const tickerInput = document.getElementById("ticker-input");
const chips = document.querySelectorAll(".chip");
const loadingSpinner = document.getElementById("loading-spinner");
const errorCard = document.getElementById("error-card");
const errorMessage = document.getElementById("error-message");
const dashboard = document.getElementById("dashboard");

// Overview Elements
const stockExchange = document.getElementById("stock-exchange");
const stockName = document.getElementById("stock-name");
const stockSymbol = document.getElementById("stock-symbol");
const stockCurrency = document.getElementById("stock-currency");
const stockPrice = document.getElementById("stock-price");
const priceChangePill = document.getElementById("price-change-pill");
const priceChangeArrow = document.getElementById("price-change-arrow");
const priceChangeVal = document.getElementById("price-change-val");

// After hours
const afterHoursContainer = document.getElementById("after-hours-container");
const ahPrice = document.getElementById("ah-price");
const ahChange = document.getElementById("ah-change");

// Profile
const profileDesc = document.getElementById("profile-desc");
const profileCeo = document.getElementById("profile-ceo");
const profileIndustry = document.getElementById("profile-industry");
const profileEmployees = document.getElementById("profile-employees");
const profileHq = document.getElementById("profile-hq");
const profileWeb = document.getElementById("profile-web");

// Stats Grid Elements
const statOpen = document.getElementById("stat-open");
const statHigh = document.getElementById("stat-high");
const statLow = document.getElementById("stat-low");
const statMarketCap = document.getElementById("stat-market-cap");
const statVolume = document.getElementById("stat-volume");
const statAvgVolume = document.getElementById("stat-avg-volume");
const statPe = document.getElementById("stat-pe");
const statDiv = document.getElementById("stat-div");
const stat52High = document.getElementById("stat-52-high");
const stat52Low = document.getElementById("stat-52-low");
const statEps = document.getElementById("stat-eps");
const statBeta = document.getElementById("stat-beta");

// Related Stocks & News Lists
const relatedStocksList = document.getElementById("related-stocks-list");
const newsList = document.getElementById("news-list");

// API Explorer Elements
const tabButtons = document.querySelectorAll(".tab-btn");
const apiEndpointUrlInput = document.getElementById("api-endpoint-url");
const btnCopyUrl = document.getElementById("btn-copy-url");
const btnTestApi = document.getElementById("btn-test-api");
const apiResponseCode = document.getElementById("api-response-code");
const responseStatus = document.getElementById("response-status");

// Helper function to format numbers (e.g. 4349914331640 -> 4.35T, 30514545 -> 30.51M)
function formatLargeNumber(num) {
  if (!num) return "-";
  const n = parseFloat(num);
  if (n >= 1e12) return (n / 1e12).toFixed(2) + "T";
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(2) + "K";
  return n.toLocaleString();
}

// Helper to format values or return fallback dashes
function valOrDash(val, formatFn = null) {
  if (val === null || val === undefined || val === '') return "-";
  return formatFn ? formatFn(val) : val;
}

// Copy URL logic
btnCopyUrl.addEventListener("click", () => {
  const path = apiEndpointUrlInput.value;
  // Get host details
  const fullUrl = window.location.origin + path;
  navigator.clipboard.writeText(fullUrl).then(() => {
    const originalText = btnCopyUrl.innerText;
    btnCopyUrl.innerText = "Copied!";
    btnCopyUrl.classList.add("btn-success");
    setTimeout(() => {
      btnCopyUrl.innerText = originalText;
      btnCopyUrl.classList.remove("btn-success");
    }, 2000);
  });
});

// Update API Playground input fields
function updatePlaygroundEndpoint(symbol) {
  let path = `/api/stock/${symbol}`;
  if (activeTab === "tab-historical") {
    path = `/api/historical/${symbol}`;
  } else if (activeTab === "tab-news") {
    path = `/api/news/${symbol}`;
  }
  apiEndpointUrlInput.value = path;
  
  // Set default playground JSON view indicating ready to trigger
  apiResponseCode.innerText = JSON.stringify({
    info: `Select 'Send Request' to query endpoint: ${path}`
  }, null, 2);
  responseStatus.innerText = "Ready";
  responseStatus.style.color = "var(--text-secondary)";
}

// Send request in API Explorer
btnTestApi.addEventListener("click", async () => {
  const endpoint = apiEndpointUrlInput.value;
  responseStatus.innerText = "Sending...";
  responseStatus.style.color = "var(--text-secondary)";
  
  try {
    const res = await fetch(endpoint);
    responseStatus.innerText = `${res.status} ${res.statusText}`;
    if (res.ok) {
      responseStatus.style.color = "var(--emerald)";
    } else {
      responseStatus.style.color = "var(--rose)";
    }
    const json = await res.json();
    apiResponseCode.innerText = JSON.stringify(json, null, 2);
  } catch (err) {
    responseStatus.innerText = "Error";
    responseStatus.style.color = "var(--rose)";
    apiResponseCode.innerText = JSON.stringify({ error: err.message }, null, 2);
  }
});

// Setup tabs in playground
tabButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    tabButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeTab = btn.getAttribute("data-tab");
    updatePlaygroundEndpoint(currentSymbol);
  });
});

// Event listeners for example chips
chips.forEach(chip => {
  chip.addEventListener("click", () => {
    const symbol = chip.getAttribute("data-symbol");
    tickerInput.value = symbol;
    fetchStockData(symbol);
  });
});

// Handle search form
searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const ticker = tickerInput.value.trim();
  if (ticker) {
    fetchStockData(ticker);
  }
});

// Main fetching controller
async function fetchStockData(ticker) {
  // Reset UI
  loadingSpinner.classList.remove("hidden");
  errorCard.classList.add("hidden");
  dashboard.classList.add("hidden");
  
  try {
    // 1. Fetch main quote data
    const quoteRes = await fetch(`/api/stock/${encodeURIComponent(ticker)}`);
    const quoteData = await quoteRes.json();
    
    if (!quoteData.success) {
      throw new Error(quoteData.error || "Failed to fetch stock information.");
    }
    
    currentStockData = quoteData.data;
    currentSymbol = currentStockData.symbol; // Resolved full ticker name
    
    // Update active state parameter
    updatePlaygroundEndpoint(currentSymbol);

    // 2. Fetch historical details
    const histRes = await fetch(`/api/historical/${encodeURIComponent(currentSymbol)}`);
    const histData = await histRes.json();
    currentHistoricalData = histData.success ? histData.data.historical : [];

    // Render Dashboard UI
    renderOverview(currentStockData);
    renderStats(currentStockData.keyStats);
    renderProfile(currentStockData.companyProfile);
    renderRelated(currentStockData.relatedStocks);
    renderNews(currentStockData.news);
    renderChart(currentHistoricalData);

    // Show Dashboard
    dashboard.classList.remove("hidden");
  } catch (err) {
    errorMessage.innerText = err.message;
    errorCard.classList.remove("hidden");
  } finally {
    loadingSpinner.classList.add("hidden");
  }
}

// Render stock overview
function renderOverview(data) {
  stockExchange.innerText = data.exchange || "STOCK";
  stockName.innerText = data.companyName || "-";
  stockSymbol.innerText = data.ticker || "-";
  stockCurrency.innerText = data.currency || "";
  
  // Set price values
  const currPriceVal = valOrDash(data.price.current, p => `${data.currency === 'USD' ? '$' : ''}${p.toFixed(2)}`);
  stockPrice.innerText = currPriceVal;
  
  const change = data.price.change;
  const changePercent = data.price.changePercent;
  
  if (change !== null && changePercent !== null) {
    const isPositive = change >= 0;
    priceChangePill.className = `price-change-pill ${isPositive ? 'positive' : 'negative'}`;
    priceChangeArrow.innerText = isPositive ? '▲' : '▼';
    priceChangeVal.innerText = `${isPositive ? '+' : ''}${change.toFixed(2)} (${isPositive ? '+' : ''}${changePercent.toFixed(2)}%)`;
  } else {
    priceChangePill.className = "price-change-pill hidden";
  }

  // After Hours Block
  if (data.price.afterHours && data.price.afterHours.current) {
    afterHoursContainer.classList.remove("hidden");
    const ah = data.price.afterHours;
    ahPrice.innerText = `${data.currency === 'USD' ? '$' : ''}${ah.current.toFixed(2)}`;
    
    const isAhPos = ah.change >= 0;
    ahChange.className = `ah-change ${isAhPos ? 'positive' : 'negative'}`;
    ahChange.innerText = `${isAhPos ? '+' : ''}${ah.change.toFixed(2)} (${isAhPos ? '+' : ''}${ah.changePercent.toFixed(2)}%)`;
  } else {
    afterHoursContainer.classList.add("hidden");
  }
}

// Render key statistics
function renderStats(stats) {
  if (!stats) return;
  statOpen.innerText = valOrDash(stats.open, v => `$${v.toFixed(2)}`);
  statHigh.innerText = valOrDash(stats.high, v => `$${v.toFixed(2)}`);
  statLow.innerText = valOrDash(stats.low, v => `$${v.toFixed(2)}`);
  statMarketCap.innerText = valOrDash(stats.marketCap, formatLargeNumber);
  statVolume.innerText = valOrDash(stats.volume, formatLargeNumber);
  statAvgVolume.innerText = valOrDash(stats.avgVolume, formatLargeNumber);
  statPe.innerText = valOrDash(stats.peRatio, v => v.toFixed(2));
  statDiv.innerText = valOrDash(stats.dividendYield, v => `${v.toFixed(2)}%`);
  stat52High.innerText = valOrDash(stats.yearHigh, v => `$${v.toFixed(2)}`);
  stat52Low.innerText = valOrDash(stats.yearLow, v => `$${v.toFixed(2)}`);
  statEps.innerText = valOrDash(stats.eps, v => `$${v.toFixed(2)}`);
  statBeta.innerText = valOrDash(stats.beta, v => v.toFixed(2));
}

// Render company profile details
function renderProfile(profile) {
  if (!profile) return;
  profileDesc.innerText = profile.description || "No description available for this stock listing.";
  profileCeo.innerText = valOrDash(profile.ceo);
  profileIndustry.innerText = valOrDash(profile.industry);
  profileEmployees.innerText = valOrDash(profile.employees, formatLargeNumber);
  profileHq.innerText = valOrDash(profile.headquarters);
  
  if (profile.website) {
    profileWeb.innerText = profile.website.replace(/https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    profileWeb.href = profile.website;
    profileWeb.classList.remove("hidden");
  } else {
    profileWeb.innerText = "-";
    profileWeb.removeAttribute("href");
  }
}

// Render related Stocks badges
function renderRelated(related) {
  relatedStocksList.innerHTML = "";
  if (!related || related.length === 0) {
    relatedStocksList.innerHTML = "<p class='subtitle'>No related stocks found.</p>";
    return;
  }
  
  related.forEach(stock => {
    const isPos = !stock.changePercent.includes('-');
    const cleanChange = stock.changePercent.trim();
    
    const card = document.createElement("div");
    card.className = "related-stock-card";
    card.setAttribute("data-symbol", stock.ticker);
    
    card.innerHTML = `
      <div class="related-info">
        <span class="related-symbol">${stock.ticker.split(':')[0]}</span>
        <span class="related-name">${stock.name}</span>
      </div>
      <div class="related-market">
        <span class="related-price">${stock.price}</span>
        <span class="related-change ${isPos ? 'positive' : 'negative'}">${cleanChange}</span>
      </div>
    `;
    
    // Add click handler to navigate to related stock
    card.addEventListener("click", () => {
      tickerInput.value = stock.ticker;
      fetchStockData(stock.ticker);
    });
    
    relatedStocksList.appendChild(card);
  });
}

// Render News cards
function renderNews(news) {
  newsList.innerHTML = "";
  if (!news || news.length === 0) {
    newsList.innerHTML = "<p class='subtitle'>No news articles found for this symbol.</p>";
    return;
  }
  
  news.slice(0, 6).forEach(item => {
    const card = document.createElement("a");
    card.href = item.url;
    card.target = "_blank";
    card.className = "news-item-card";
    
    const thumbnailHtml = item.thumbnail
      ? `<div class="news-thumb-wrapper"><img src="${item.thumbnail}" class="news-thumb" alt="${item.title}"></div>`
      : `<div class="news-thumb-wrapper"><div class="news-thumb" style="display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.03);color:var(--text-secondary);font-size:1.5rem;">📰</div></div>`;
      
    card.innerHTML = `
      ${thumbnailHtml}
      <div class="news-content">
        <div>
          <div class="news-publisher-row">
            <span>${item.publisher}</span>
          </div>
          <h4 class="news-title">${item.title}</h4>
        </div>
        <span class="news-time">${item.time}</span>
      </div>
    `;
    
    newsList.appendChild(card);
  });
}

// Draw chart using Chart.js
function renderChart(historical) {
  if (chartInstance) {
    chartInstance.destroy();
  }
  
  if (!historical || historical.length === 0) {
    const ctx = document.getElementById('historicalChart').getContext('2d');
    ctx.clearRect(0, 0, 400, 250);
    return;
  }

  // Sort chronological order (oldest to newest)
  const sorted = [...historical].sort((a, b) => new Date(a.date) - new Date(b.date));
  
  const labels = sorted.map(bar => {
    const dateObj = new Date(bar.date);
    return dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  });
  
  const data = sorted.map(bar => bar.close);
  
  const ctx = document.getElementById('historicalChart').getContext('2d');
  
  // Create color gradients
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, 'rgba(99, 102, 241, 0.35)');
  gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');
  
  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Closing Price',
        data: data,
        borderColor: '#6366f1',
        borderWidth: 2,
        pointBackgroundColor: '#a855f7',
        pointBorderColor: '#060913',
        pointHoverRadius: 6,
        backgroundColor: gradient,
        fill: true,
        tension: 0.2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          backgroundColor: 'rgba(13, 20, 38, 0.95)',
          titleFont: { family: 'Outfit', size: 13, weight: 'bold' },
          bodyFont: { family: 'Inter', size: 12 },
          borderColor: 'rgba(255, 255, 255, 0.1)',
          borderWidth: 1,
          displayColors: false,
          callbacks: {
            label: function(context) {
              return `Close: $${context.parsed.y.toFixed(2)}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: {
            color: 'rgba(255, 255, 255, 0.03)',
            tickColor: 'transparent'
          },
          ticks: {
            font: { family: 'Inter', size: 10 },
            color: '#64748b',
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 8
          }
        },
        y: {
          grid: {
            color: 'rgba(255, 255, 255, 0.03)',
            tickColor: 'transparent'
          },
          ticks: {
            font: { family: 'Inter', size: 10 },
            color: '#64748b',
            callback: function(value) {
              return '$' + value;
            }
          }
        }
      }
    }
  });
}

// Initial fetch on page load
window.addEventListener("DOMContentLoaded", () => {
  fetchStockData(currentSymbol);
});
