/* app.js */

// Global State
const state = {
  activeView: 'dashboard',
  totalDeposits: 4821450000,
  netFlow: -1420000,
  flightRiskAccounts: [
    { id: 1, name: "Apex Logistics Corp", rm: "Sarah Jenkins", balance: 18400000, riskScore: 92, driver: "Citibank 4.85% APY Match", destination: "Citibank", status: "Active Risk" },
    { id: 2, name: "Vanguard Tech Ventures", rm: "Michael Chang", balance: 32100000, riskScore: 85, driver: "JPMorgan CD Promo Yield", destination: "JPMorgan Chase", status: "Active Risk" },
    { id: 3, name: "Zenith Healthcare", rm: "Sarah Jenkins", balance: 14200000, riskScore: 78, driver: "Fidelity Money Market Alternative", destination: "Fidelity", status: "Active Risk" },
    { id: 4, name: "Beacon Maritime Group", rm: "Lisa Rogers", balance: 8700000, riskScore: 64, driver: "Local PNC Relationship Pricing", destination: "PNC Bank", status: "Active Risk" },
    { id: 5, name: "Summit Investments", rm: "Lisa Rogers", balance: 27500000, riskScore: 88, driver: "Marcus Yield Differential (+120bps)", destination: "Marcus", status: "Active Risk" },
    { id: 6, name: "Novus Logistics", rm: "Michael Chang", balance: 11500000, riskScore: 52, driver: "BofA Sweep Account Offer", destination: "Bank of America", status: "Active Risk" },
    { id: 7, name: "Horizon Retail Group", rm: "Michael Chang", balance: 6300000, riskScore: 42, driver: "Capital One High Yield Business Sav", destination: "Capital One", status: "Active Risk" },
    { id: 8, name: "Apex Residential", rm: "Lisa Rogers", balance: 12900000, riskScore: 31, driver: "Citi Escrow Pricing Mismatch", destination: "Citibank", status: "Active Risk" }
  ],
  liveAlerts: [
    { type: 'outflow', company: 'Apex Logistics Corp', desc: 'Outbound wire to Citibank (Yield Alert)', amount: 1200000, time: 'Just now' },
    { type: 'outflow', company: 'Vanguard Tech Ventures', desc: 'Sweep Outflow to JPMorgan Chase', amount: 2500000, time: '2 mins ago' },
    { type: 'inflow', company: 'Beacon Maritime Group', desc: 'Deposit Inflow from Wells Fargo', amount: 850000, time: '5 mins ago' },
    { type: 'outflow', company: 'Zenith Healthcare', desc: 'Redemption to Fidelity Money Market', amount: 600000, time: '12 mins ago' }
  ],
  charts: {},
  activation: {
    activeSurface: null,
    embeddedSignalActive: false,
    marketplaceSubscribed: {
      avenue: false,
      retentionbot: false,
      alco: false
    },
    decisionsApproved: {
      nassau: false,
      cd80: false
    }
  },
  selectedScenario: null,
  tabletop: {
    active: false,
    step1: false,
    step2: false,
    step3: false
  }
};

// Formatting Utilities
const formatCurrency = (val) => {
  if (Math.abs(val) >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (Math.abs(val) >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
  return `$${val.toLocaleString()}`;
};

// On-Page Notification System (Toast)
const showNotification = (message, type = 'info') => {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast-notification ${type}`;

  let icon = 'ℹ️';
  if (type === 'success') icon = '✔️';
  else if (type === 'warning') icon = '⚠️';
  else if (type === 'danger') icon = '⚡';

  toast.innerHTML = `<span style="font-weight:700;">${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);

  // Auto remove after 4.5 seconds
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.4s ease-out forwards';
    setTimeout(() => {
      toast.remove();
    }, 400);
  }, 4500);
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  initDashboardFeed();

  if (typeof Chart === 'undefined') {
    console.warn("Chart.js failed to load. Displaying offline placeholders.");
    handleChartFallback('overview-chart');
    handleChartFallback('runoff-chart');
    handleChartFallback('elasticity-chart');
  } else {
    try { renderDashboardCharts(); } catch (e) { console.error("Error loading Dashboard charts: ", e); }
    try { renderForecastingCharts(); } catch (e) { console.error("Error loading Forecasting charts: ", e); }
    try { renderPriceOptimizationCharts(); } catch (e) { console.error("Error loading Price Optimization charts: ", e); }
  }

  renderFlightRiskRegistry();
  setupEventListeners();
  initActivationEngine();
});

function handleChartFallback(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (canvas) {
    const parent = canvas.parentElement;
    if (parent) {
      parent.innerHTML = `
        <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; color:var(--text-muted); border:1px dashed rgba(255,255,255,0.1); border-radius:12px; padding:20px; text-align:center; background:rgba(0,0,0,0.2);">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="stroke:var(--warning); margin-bottom:12px;">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
          </svg>
          <span style="font-weight:600; color:#fff; font-size:0.9rem; margin-bottom:4px;">Chart Library Offline</span>
          <span style="font-size:0.75rem; max-width:280px; line-height:1.4;">Could not load visual assets. Interactive sliders will still work and update data metrics below.</span>
        </div>
      `;
    }
  }
}

// 1. Navigation & SPA Router
function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const viewPages = document.querySelectorAll('.view-page');
  const pageTitle = document.getElementById('page-display-title');

  function switchView(targetId) {
    // Update active nav link
    navItems.forEach(item => {
      if (item.getAttribute('data-target') === targetId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Toggle pages
    viewPages.forEach(page => {
      if (page.id === `${targetId}-view`) {
        page.classList.add('active');
      } else {
        page.classList.remove('active');
      }
    });

    // Tabletop checklist tracking: Step 1 completed for Scenario 3
    if (state.tabletop.active && state.selectedScenario === 'drain' && targetId === 'risk' && !state.tabletop.step1) {
      state.tabletop.step1 = true;
      const chk = document.getElementById('chk-step-1');
      if (chk) chk.checked = true;
      showNotification("Tabletop Step 1 Complete: Outflow destination routing analyzed.", "success");
    }

    // Tabletop checklist tracking: Step 1 completed for Scenario 4
    if (state.tabletop.active && state.selectedScenario === 'fraud' && targetId === 'risk' && !state.tabletop.step1) {
      state.tabletop.step1 = true;
      const chk = document.getElementById('chk-step-1');
      if (chk) chk.checked = true;
      showNotification("Tabletop Step 1 Complete: Consortium fraud mule destination patterns analyzed.", "success");
    }

    // Update Header title
    const titles = {
      dashboard: 'Executive Summary',
      forecasting: 'Runoff Forecasting & Stress Simulation',
      risk: 'Flight Risk scoring & Retentions',
      optimization: 'Dynamic Price Optimization',
      activation: 'Decision Activation Engine'
    };
    pageTitle.textContent = titles[targetId] || 'Deposit Intelligence';
    state.activeView = targetId;

    // Trigger chart refreshes on view change if needed
    if (state.charts[targetId]) {
      state.charts[targetId].update();
    }
  }

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const target = item.getAttribute('data-target');
      switchView(target);
      window.location.hash = target;
    });
  });

  // Handle Hash Routing
  if (window.location.hash) {
    const hashTarget = window.location.hash.substring(1);
    const validViews = ['dashboard', 'forecasting', 'risk', 'optimization', 'activation'];
    if (validViews.includes(hashTarget)) {
      switchView(hashTarget);
    }
  }
}

// 2. Dashboard Live Feed Simulator
function initDashboardFeed() {
  const feedContainer = document.getElementById('live-alert-feed');

  function renderFeed() {
    feedContainer.innerHTML = '';
    state.liveAlerts.forEach(alert => {
      const item = document.createElement('div');
      item.className = 'feed-item';

      const isOutflow = alert.type === 'outflow';
      const iconSVG = isOutflow
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"></polyline><polyline points="17 18 23 18 23 12"></polyline></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>`;

      item.innerHTML = `
        <div class="feed-icon ${alert.type}">
          ${iconSVG}
        </div>
        <div class="feed-content">
          <div class="feed-meta">
            <span class="feed-company">${alert.company}</span>
            <span class="feed-time">${alert.time}</span>
          </div>
          <span class="feed-desc">${alert.desc}</span>
        </div>
        <div class="feed-amount ${isOutflow ? 'negative' : 'positive'}">
          ${isOutflow ? '-' : '+'}${formatCurrency(alert.amount)}
        </div>
      `;
      feedContainer.appendChild(item);
    });
  }

  renderFeed();

  // Simulate new alerts incoming periodically
  const simulationCompanies = [
    { name: "Apex Logistics Corp", rm: "Sarah Jenkins", competitor: "Citibank", baseFlow: 800000 },
    { name: "Vanguard Tech Ventures", rm: "Michael Chang", competitor: "JPMorgan Chase", baseFlow: 1400000 },
    { name: "Zenith Healthcare", rm: "Sarah Jenkins", competitor: "Fidelity", baseFlow: 500000 },
    { name: "Beacon Maritime Group", rm: "Lisa Rogers", competitor: "PNC Bank", baseFlow: 900000 },
    { name: "Summit Investments", rm: "Lisa Rogers", competitor: "Marcus", baseFlow: 2100000 },
    { name: "Novus Logistics", rm: "Michael Chang", competitor: "Bank of America", baseFlow: 750000 }
  ];

  setInterval(() => {
    const randomCo = simulationCompanies[Math.floor(Math.random() * simulationCompanies.length)];
    const type = Math.random() > 0.35 ? 'outflow' : 'inflow';
    const amount = Math.floor(randomCo.baseFlow * (0.5 + Math.random()));
    const time = 'Just now';

    // Update old "just now" alerts
    state.liveAlerts.forEach(a => {
      if (a.time === 'Just now') a.time = '1 min ago';
      else if (a.time === '1 min ago') a.time = '5 mins ago';
      else if (a.time === '5 mins ago') a.time = '12 mins ago';
      else a.time = '20 mins ago';
    });

    const newAlert = {
      type: type,
      company: randomCo.name,
      desc: type === 'outflow'
        ? `Outbound transfer to ${randomCo.competitor} (Yield alert)`
        : `Deposited operational cash from treasury pool`,
      amount: amount,
      time: time
    };

    state.liveAlerts.unshift(newAlert);
    if (state.liveAlerts.length > 5) state.liveAlerts.pop();

    renderFeed();

    // Adjust top flow totals dynamically to keep UI alive
    const topFlow = document.getElementById('net-flow-top');
    const adjustment = type === 'outflow' ? -amount : amount;
    state.netFlow += adjustment;
    topFlow.textContent = `${state.netFlow >= 0 ? '+' : ''}${formatCurrency(state.netFlow)}`;
    topFlow.className = `stat-pill-val ${state.netFlow >= 0 ? 'up' : 'down'}`;

  }, 10000);
}

// 3. Render Dashboard Overview Charts
function renderDashboardCharts() {
  const ctx = document.getElementById('overview-chart').getContext('2d');

  // Create gradient background for the chart lines
  const cyanGrad = ctx.createLinearGradient(0, 0, 0, 300);
  cyanGrad.addColorStop(0, 'rgba(0, 242, 254, 0.2)');
  cyanGrad.addColorStop(1, 'rgba(0, 242, 254, 0)');

  const secondaryGrad = ctx.createLinearGradient(0, 0, 0, 300);
  secondaryGrad.addColorStop(0, 'rgba(157, 78, 221, 0.2)');
  secondaryGrad.addColorStop(1, 'rgba(157, 78, 221, 0)');

  state.charts.dashboard = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['May 15', 'May 20', 'May 25', 'May 30', 'Jun 04', 'Jun 09', 'Jun 14'],
      datasets: [
        {
          label: 'Total Deposits ($B)',
          data: [4.75, 4.78, 4.81, 4.79, 4.83, 4.80, 4.82],
          borderColor: '#00f2fe',
          borderWidth: 3,
          backgroundColor: cyanGrad,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#00f2fe',
          pointBorderColor: 'rgba(255,255,255,0.8)',
          pointHoverRadius: 7
        },
        {
          label: 'Stable Core Base ($B)',
          data: [4.20, 4.22, 4.25, 4.24, 4.28, 4.27, 4.30],
          borderColor: '#9d4edd',
          borderWidth: 2,
          borderDash: [5, 5],
          backgroundColor: secondaryGrad,
          fill: true,
          tension: 0.4,
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: {
            color: '#94a3b8',
            font: { family: 'Inter', size: 11 }
          }
        },
        tooltip: {
          backgroundColor: '#090e25',
          titleColor: '#fff',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(0, 242, 254, 0.2)',
          borderWidth: 1
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { color: '#94a3b8', font: { family: 'Inter', size: 10 } }
        },
        y: {
          min: 4.0,
          max: 5.0,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { color: '#94a3b8', font: { family: 'Inter', size: 10 } }
        }
      }
    }
  });

  const btn30d = document.getElementById('btn-flow-30d');
  const btn90d = document.getElementById('btn-flow-90d');

  if (btn30d && btn90d) {
    btn30d.addEventListener('click', () => {
      btn30d.classList.add('active');
      btn90d.classList.remove('active');

      let lastVal = 4.82;
      if (state.tabletop.active) {
        if (state.selectedScenario === 'shock') lastVal = 4.802;
        else if (state.selectedScenario === 'contagion') lastVal = 4.68;
      }

      state.charts.dashboard.data.labels = ['May 15', 'May 20', 'May 25', 'May 30', 'Jun 04', 'Jun 09', 'Jun 14'];
      state.charts.dashboard.data.datasets[0].data = [4.75, 4.78, 4.81, 4.79, 4.83, 4.80, lastVal];
      state.charts.dashboard.data.datasets[1].data = [4.20, 4.22, 4.25, 4.24, 4.28, 4.27, 4.30];
      state.charts.dashboard.update();
    });

    btn90d.addEventListener('click', () => {
      btn90d.classList.add('active');
      btn30d.classList.remove('active');

      let lastVal = 4.82;
      if (state.tabletop.active) {
        if (state.selectedScenario === 'shock') lastVal = 4.802;
        else if (state.selectedScenario === 'contagion') lastVal = 4.68;
      }

      state.charts.dashboard.data.labels = [
        'Mar 15', 'Mar 22', 'Mar 29', 'Apr 05', 'Apr 12', 'Apr 19', 'Apr 26',
        'May 03', 'May 10', 'May 17', 'May 24', 'May 31', 'Jun 07', 'Jun 14'
      ];
      state.charts.dashboard.data.datasets[0].data = [
        4.65, 4.68, 4.70, 4.72, 4.71, 4.74, 4.73,
        4.75, 4.76, 4.78, 4.81, 4.79, 4.83, lastVal
      ];
      state.charts.dashboard.data.datasets[1].data = [
        4.10, 4.12, 4.14, 4.16, 4.15, 4.18, 4.17,
        4.20, 4.21, 4.22, 4.25, 4.24, 4.28, 4.30
      ];
      state.charts.dashboard.update();
    });
  }
}

// 4. Render Runoff Forecasting Charts
function renderForecastingCharts() {
  const ctx = document.getElementById('runoff-chart').getContext('2d');

  // Baseline predictions for 12 months starting from current $4.82B
  const months = ['Jun 26', 'Jul 26', 'Aug 26', 'Sep 26', 'Oct 26', 'Nov 26', 'Dec 26', 'Jan 27', 'Feb 27', 'Mar 27', 'Apr 27', 'May 27'];
  const baselineData = [4.82, 4.80, 4.77, 4.75, 4.72, 4.71, 4.68, 4.66, 4.65, 4.64, 4.62, 4.61];
  const stressedData = [4.82, 4.75, 4.65, 4.54, 4.45, 4.38, 4.32, 4.27, 4.24, 4.22, 4.20, 4.18];

  const baseGrad = ctx.createLinearGradient(0, 0, 0, 400);
  baseGrad.addColorStop(0, 'rgba(0, 242, 254, 0.15)');
  baseGrad.addColorStop(1, 'rgba(0, 242, 254, 0)');

  const stressGrad = ctx.createLinearGradient(0, 0, 0, 400);
  stressGrad.addColorStop(0, 'rgba(255, 0, 127, 0.15)');
  stressGrad.addColorStop(1, 'rgba(255, 0, 127, 0)');

  state.charts.forecasting = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Baseline Projections ($B)',
          data: baselineData,
          borderColor: '#00f2fe',
          borderWidth: 3,
          backgroundColor: baseGrad,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#00f2fe'
        },
        {
          label: 'Stressed Runoff Scenario ($B)',
          data: stressedData,
          borderColor: '#ff007f',
          borderWidth: 3,
          backgroundColor: stressGrad,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#ff007f',
          hidden: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#94a3b8', font: { family: 'Inter', size: 12 } }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { color: '#94a3b8' }
        },
        y: {
          min: 3.8,
          max: 5.0,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { color: '#94a3b8' }
        }
      }
    }
  });
}

// 5. Flight Risk Score Registry Rendering
function renderFlightRiskRegistry() {
  const tableBody = document.getElementById('risk-table-body');
  tableBody.innerHTML = '';

  state.flightRiskAccounts.forEach(acc => {
    const tr = document.createElement('tr');
    tr.id = `risk-row-${acc.id}`;

    // Risk score coloring and display
    let scoreClass = 'low';
    if (acc.riskScore >= 75) scoreClass = 'high';
    else if (acc.riskScore >= 40) scoreClass = 'medium';

    tr.innerHTML = `
      <td style="font-weight: 600;">${acc.name}</td>
      <td>${acc.rm}</td>
      <td style="font-family: 'Outfit'; font-weight: 600;">${formatCurrency(acc.balance)}</td>
      <td>
        <span class="risk-tag ${scoreClass}">${acc.riskScore}/100</span>
      </td>
      <td>${acc.driver}</td>
      <td>
        <div class="destination-flow">
          <span>${acc.destination}</span>
          <span class="arrow-flow">➔</span>
        </div>
      </td>
      <td>
        ${acc.status === 'Mitigated'
        ? `<span style="color: var(--success); font-weight: 600; font-size: 0.8rem;">Mitigated</span>`
        : `<button class="action-btn" onclick="openRetentionOffer(${acc.id})">Retain Client</button>`
      }
      </td>
    `;
    tableBody.appendChild(tr);
  });
}

// 6. Price Optimization & NIM Curves
function renderPriceOptimizationCharts() {
  const ctx = document.getElementById('elasticity-chart').getContext('2d');

  // x-axis represents APY increase (0 to 150 bps)
  const xLabels = ['+0 bps', '+20 bps', '+40 bps', '+60 bps', '+80 bps', '+100 bps', '+120 bps', '+140 bps'];

  // Left axis (y1): Balance Retention Rate (%)
  // Right axis (y2): Net Margin Benefit ($ Millions)

  state.charts.optimization = new Chart(ctx, {
    type: 'line',
    data: {
      labels: xLabels,
      datasets: [
        {
          label: 'Retention Rate (%)',
          data: [90.0, 93.5, 96.8, 98.2, 99.0, 99.4, 99.6, 99.8],
          borderColor: '#00f2fe',
          borderWidth: 3,
          yAxisID: 'yRetention',
          tension: 0.3,
          pointBackgroundColor: '#00f2fe'
        },
        {
          label: 'Net Interest Margin Benefit ($M)',
          data: [0, 1.8, 4.21, 5.1, 4.8, 3.5, 1.5, -1.2],
          borderColor: '#9d4edd',
          borderWidth: 3,
          yAxisID: 'yNIM',
          tension: 0.3,
          pointBackgroundColor: '#9d4edd'
        }
      ]
    },
    plugins: [{
      id: 'verticalLine',
      afterDraw: (chart) => {
        const val = chart.options.plugins.verticalLine?.value;
        if (val === undefined) return;

        const xAxis = chart.scales.x;
        const yAxis = chart.scales.yRetention;

        // Translate slider value (0 to 150) to fractional index
        const index = val / 20;

        const leftIndex = Math.floor(index);
        const rightIndex = Math.min(chart.data.labels.length - 1, Math.ceil(index));
        const leftPixel = xAxis.getPixelForValue(chart.data.labels[leftIndex]);
        const rightPixel = xAxis.getPixelForValue(chart.data.labels[rightIndex]);
        const ratio = index - leftIndex;
        const xPixel = leftPixel + (rightPixel - leftPixel) * ratio;

        const ctx = chart.ctx;
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0, 242, 254, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.moveTo(xPixel, yAxis.top);
        ctx.lineTo(xPixel, yAxis.bottom);
        ctx.stroke();

        // Calculate current metric values matching slider math
        const baseRetention = 90.0;
        const computedRetention = Math.min(99.8, baseRetention + (val / 150) * 11.2);

        let computedMargin = 0;
        if (val <= 60) {
          computedMargin = (val / 60) * 5.2;
        } else {
          computedMargin = 5.2 - ((val - 60) / 90) * 6.5;
        }

        const yRetPixel = chart.scales.yRetention.getPixelForValue(computedRetention);
        const yNIMPixel = chart.scales.yNIM.getPixelForValue(computedMargin);

        // Draw active point overlays
        ctx.beginPath();
        ctx.fillStyle = '#00f2fe';
        ctx.shadowColor = 'rgba(0, 242, 254, 0.5)';
        ctx.shadowBlur = 6;
        ctx.arc(xPixel, yRetPixel, 6, 0, 2 * Math.PI);
        ctx.fill();

        ctx.beginPath();
        ctx.fillStyle = '#9d4edd';
        ctx.shadowColor = 'rgba(157, 78, 221, 0.5)';
        ctx.shadowBlur = 6;
        ctx.arc(xPixel, yNIMPixel, 6, 0, 2 * Math.PI);
        ctx.fill();

        ctx.restore();
      }
    }],
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        verticalLine: {
          value: 40 // Default slider starting APY
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: { color: '#94a3b8' }
        },
        yRetention: {
          type: 'linear',
          position: 'left',
          min: 85,
          max: 100,
          grid: { color: 'rgba(255,255,255,0.03)' },
          ticks: {
            color: '#00f2fe',
            callback: (val) => val + '%'
          }
        },
        yNIM: {
          type: 'linear',
          position: 'right',
          min: -3,
          max: 6,
          grid: { drawOnChartArea: false },
          ticks: {
            color: '#9d4edd',
            callback: (val) => `$${val}M`
          }
        }
      }
    }
  });
}

// 7. Event Listeners & Calculators logic
function setupEventListeners() {
  // Scenario stress sliders logic
  const fedSlider = document.getElementById('control-fed-rate');
  const compSlider = document.getElementById('control-comp-rate');
  const betaSlider = document.getElementById('control-beta');

  const fedVal = document.getElementById('val-fed-rate');
  const compVal = document.getElementById('val-comp-rate');
  const betaVal = document.getElementById('val-beta');

  function calculateStressScenario() {
    const fed = parseInt(fedSlider.value);
    const comp = parseInt(compSlider.value);
    const beta = parseInt(betaSlider.value) / 100;

    // Run custom runoff simulation math
    const declineMultiplier = 1 + (fed / 100) * 0.45 + (comp / 100) * 0.65 + (beta - 0.4) * 0.5;

    let simulatedDeposits = 4.82;
    const newData = [simulatedDeposits];

    for (let i = 1; i < 12; i++) {
      const decay = 0.004 * declineMultiplier * i;
      simulatedDeposits = 4.82 * Math.exp(-decay);
      newData.push(parseFloat(simulatedDeposits.toFixed(2)));
    }

    const chart = state.charts.forecasting;
    if (chart && chart.data && chart.data.datasets) {
      chart.data.datasets[1].data = newData;

      // Auto-toggle to show stress scenario
      const stressBtn = document.getElementById('scenario-stress-btn');
      if (stressBtn && !stressBtn.classList.contains('active')) {
        document.querySelectorAll('#forecasting-view .btn-pill').forEach(b => b.classList.remove('active'));
        stressBtn.classList.add('active');
        chart.setDatasetVisibility(1, true);
      }
      chart.update('none'); // Update without animation for smooth sliding

      // Tabletop checklist tracking: Step 1 completed for Scenario 1
      if (state.tabletop.active && state.selectedScenario === 'shock' && !state.tabletop.step1) {
        state.tabletop.step1 = true;
        const chk = document.getElementById('chk-step-1');
        if (chk) chk.checked = true;
        showNotification("Tabletop Step 1 Complete: Stressed runoff beta modeled.", "success");
      }

      // Tabletop checklist tracking: Step 2 completed for Scenario 2
      if (state.tabletop.active && state.selectedScenario === 'contagion' && !state.tabletop.step2) {
        state.tabletop.step2 = true;
        const chk = document.getElementById('chk-step-2');
        if (chk) chk.checked = true;
        showNotification("Tabletop Step 2 Complete: Panic runoff beta stress simulated.", "success");
      }
    }
  }

  fedSlider.addEventListener('input', () => {
    const val = parseInt(fedSlider.value);
    fedVal.textContent = `${val >= 0 ? '+' : ''}${val} bps`;
    calculateStressScenario();
  });

  compSlider.addEventListener('input', () => {
    const val = parseInt(compSlider.value);
    compVal.textContent = `+${val} bps`;
    calculateStressScenario();
  });

  betaSlider.addEventListener('input', () => {
    const val = parseInt(betaSlider.value);
    betaVal.textContent = `${val}%`;
    calculateStressScenario();
  });



  // Scenario Buttons on Forecasting Chart
  document.getElementById('scenario-baseline-btn').addEventListener('click', (e) => {
    document.querySelectorAll('#forecasting-view .btn-pill').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');

    // Toggle Stressed scenario off/on
    const chart = state.charts.forecasting;
    if (chart && typeof chart.setDatasetVisibility === 'function') {
      chart.setDatasetVisibility(1, false);
      chart.update();
    }
  });

  document.getElementById('scenario-stress-btn').addEventListener('click', (e) => {
    document.querySelectorAll('#forecasting-view .btn-pill').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');

    const chart = state.charts.forecasting;
    if (chart && typeof chart.setDatasetVisibility === 'function') {
      chart.setDatasetVisibility(1, true);
      chart.update();
    }
  });

  // Price Optimization Calculator
  const apySlider = document.getElementById('calc-apy-increase');
  const apyVal = document.getElementById('val-calc-apy');
  const retentionVal = document.getElementById('calc-retention-val');
  const marginVal = document.getElementById('calc-margin-val');
  const modeSelect = document.getElementById('pricing-sandbox-mode');
  const sliderLabel = document.getElementById('calc-label-slider');
  const retentionSub = document.getElementById('calc-retention-sub');
  const marginSub = document.getElementById('calc-margin-sub');
  const breachBadge = document.getElementById('calc-policy-breach-badge');
  const optimalBadge = document.getElementById('calc-optimal-badge');

  if (modeSelect) {
    modeSelect.addEventListener('change', () => {
      const mode = modeSelect.value;
      if (mode === 'global') {
        sliderLabel.textContent = "Proposed APY Increase";
        apySlider.min = 0;
        apySlider.max = 150;
        apySlider.step = 10;
        apySlider.value = 40;
        retentionSub.textContent = "Retained Balances: $4.71B";
        marginSub.textContent = "VS Static Rates";
        breachBadge.style.display = 'none';
        optimalBadge.style.display = 'none';
        apySlider.dispatchEvent(new Event('input'));
      } else {
        sliderLabel.textContent = "Defensive Rate APY";
        apySlider.min = 350;
        apySlider.max = 525;
        apySlider.step = 5;
        apySlider.value = 350; // start at Do Nothing
        marginSub.textContent = "Annualized Drag";
        apySlider.dispatchEvent(new Event('input'));

        // Tabletop checklist tracking: Step 2 completed for Scenario 1
        if (state.tabletop.active && state.selectedScenario === 'shock' && !state.tabletop.step2) {
          state.tabletop.step2 = true;
          const chk = document.getElementById('chk-step-2');
          if (chk) chk.checked = true;
          showNotification("Tabletop Step 2 Complete: APY retention tradeoffs analyzed.", "success");
        }
      }
    });
  }

  apySlider.addEventListener('input', () => {
    const mode = modeSelect ? modeSelect.value : 'global';
    const val = parseInt(apySlider.value);

    if (mode === 'global') {
      // 1. Standard Global Portfolio Mode calculations
      apyVal.textContent = `+${val} bps`;

      const baseRetention = 90.0;
      const computedRetention = Math.min(99.8, baseRetention + (val / 150) * 11.2).toFixed(1);
      retentionVal.textContent = `${computedRetention}%`;
      retentionSub.textContent = `Retained Balances: $${(4.82 * computedRetention / 100).toFixed(2)}B`;

      let computedMargin = 0;
      if (val <= 60) {
        computedMargin = (val / 60) * 5.2;
      } else {
        computedMargin = 5.2 - ((val - 60) / 90) * 6.5;
      }

      const isNegative = computedMargin < 0;
      marginVal.textContent = `${isNegative ? '-' : '+'}$${Math.abs(computedMargin).toFixed(2)}M`;
      marginVal.style.color = isNegative ? 'var(--danger)' : 'var(--success)';
      marginSub.textContent = "VS Static Rates";

      breachBadge.style.display = 'none';
      optimalBadge.style.display = 'none';

      // Update vertical line on optimization chart
      const chart = state.charts.optimization;
      if (chart && chart.options && chart.options.plugins) {
        if (!chart.options.plugins.verticalLine) {
          chart.options.plugins.verticalLine = {};
        }
        chart.options.plugins.verticalLine.value = val;
        chart.update('none');
      }
    } else {
      // 2. CRE Segment Sandbox Mode calculations (Physics simulation)
      const ratePercent = (val / 100).toFixed(2);
      apyVal.textContent = `${ratePercent}%`;

      const computedRetention = Math.min(100.0, 76.8 + ((val - 350) / 175) * 23.2).toFixed(1);
      retentionVal.textContent = `${computedRetention}%`;

      const retainedBal = (280 * computedRetention / 100).toFixed(1);
      const runoff = (280 - retainedBal).toFixed(1);
      retentionSub.textContent = `Retained: $${retainedBal}M | Runoff: $${runoff}M`;

      // OR-Tools Convex curve formulation
      let margin = 0;
      if (val <= 485) {
        margin = -1.24 - ((val - 350) / 135) * 0.86;
      } else {
        margin = -2.10 - ((val - 485) / 40) * 2.80;
      }

      marginVal.textContent = `-$${Math.abs(margin).toFixed(2)}M`;
      marginVal.style.color = 'var(--danger)'; // always a cost increase drag
      marginSub.textContent = "Annualized Drag";

      // Toggle Warnings/Badges
      if (val < 450) {
        // Liquidity policy breach (runoff exceeds threshold of $30M, which happens below 4.50% APY)
        breachBadge.style.display = 'block';
        optimalBadge.style.display = 'none';
      } else if (val === 485) {
        // Optimal clearing price sweet spot
        optimalBadge.style.display = 'block';
        breachBadge.style.display = 'none';
      } else {
        breachBadge.style.display = 'none';
        optimalBadge.style.display = 'none';
      }

      // Update vertical line on chart (mapped relative to increase: val - 3.50%)
      const chart = state.charts.optimization;
      if (chart && chart.options && chart.options.plugins) {
        if (!chart.options.plugins.verticalLine) {
          chart.options.plugins.verticalLine = {};
        }
        chart.options.plugins.verticalLine.value = val - 350; // map 350-525 ➔ 0-175 bps
        chart.update('none');
      }
    }
  });

  // Apply Optimized Rates publish action
  const applyBtn = document.getElementById('apply-optimized-rates');
  const makerModal = document.getElementById('maker-checker-modal');
  const makerCloseBtn = document.getElementById('maker-modal-close-btn');
  const makerApproveBtn = document.getElementById('maker-modal-approve-btn');
  const payloadBox = document.getElementById('maker-checker-payload');

  // Change button text dynamically depending on mode
  if (modeSelect) {
    modeSelect.addEventListener('change', () => {
      if (modeSelect.value === 'cre') {
        applyBtn.textContent = "Draft Exception Pricing Payload";
      } else {
        applyBtn.textContent = "Publish Rates to Core";
      }
    });
  }

  applyBtn.addEventListener('click', () => {
    const mode = modeSelect ? modeSelect.value : 'global';

    if (mode === 'global') {
      applyBtn.style.background = 'var(--success)';
      applyBtn.textContent = 'Rates Published to Core!';

      showNotification("Global deposit rates published successfully to Core ledger.", "success");

      setTimeout(() => {
        applyBtn.style.background = 'linear-gradient(135deg, var(--primary), #00b4d8)';
        applyBtn.textContent = 'Publish Rates to Core';
      }, 2000);
    } else {
      // Open Maker/Checker modal and build payload
      if (makerModal && payloadBox) {
        const defensiveRate = (parseInt(apySlider.value) / 100).toFixed(2) + '%';
        const payload = {
          workflow: "MakerCheckerExceptionPricing",
          targetCohort: "Nassau County CRE Anomaly",
          Maker: "E. Bernstein (CTO)",
          timestamp: new Date().toISOString(),
          pricingDetails: {
            exceptionRateAPY: defensiveRate,
            durationMonths: 12,
            totalImpactBalances: "$280,000,000"
          },
          affectedAccountsCount: 14,
          accounts: [
            "ACT-CRE-101 (Crestview Realty)",
            "ACT-CRE-102 (Broadstone CRE)",
            "ACT-CRE-103 (Summit Plaza)",
            "ACT-CRE-104 (Vanguard Logistics)",
            "ACT-CRE-105 (Oakridge CRE)",
            "ACT-CRE-106 (Titan Industrial)",
            "ACT-CRE-107 (Meridian Retail)",
            "ACT-CRE-108 (Core Plaza Office)",
            "ACT-CRE-109 (Bridgeport Warehouse)",
            "ACT-CRE-110 (Highline Development)",
            "ACT-CRE-111 (Apex Commercial)",
            "ACT-CRE-112 (Beacon CRE)",
            "ACT-CRE-113 (Riverview CRE)",
            "ACT-CRE-114 (Pinnacle CRE)"
          ]
        };

        payloadBox.textContent = JSON.stringify(payload, null, 2);
        makerModal.classList.add('active');
      }
    }
  });

  // Modal close
  if (makerCloseBtn && makerModal) {
    makerCloseBtn.addEventListener('click', () => {
      makerModal.classList.remove('active');
    });
  }

  // Maker/Checker VP Operations Approval simulation
  if (makerApproveBtn && makerModal) {
    makerApproveBtn.addEventListener('click', () => {
      // 1. Run core ledger Exception write-back
      const currentRate = (parseInt(apySlider.value) / 100).toFixed(2) + '%';

      // Update individual flight risk accounts (101 to 114)
      state.flightRiskAccounts.forEach(acc => {
        if (acc.id >= 101 && acc.id <= 114) {
          acc.status = 'Mitigated';
          acc.riskScore = 23; // risk score drops
          acc.driver = `Defensive CD Exception Applied (${currentRate})`;
          acc.destination = '-'; // cleared destination arrow
        }
      });

      // 2. Re-render Flight Risk Table
      renderFlightRiskRegistry();

      // 3. Clear search and show all rows
      const searchInput = document.getElementById('global-search');
      if (searchInput) searchInput.value = '';
      const rows = document.querySelectorAll('#risk-table-body tr');
      rows.forEach(row => {
        row.style.display = '';
        row.style.background = '';
      });

      // Tabletop checklist tracking: Step 3 completed for Scenario 1
      if (state.tabletop.active && state.selectedScenario === 'shock' && !state.tabletop.step3) {
        state.tabletop.step3 = true;
        const chk = document.getElementById('chk-step-3');
        if (chk) chk.checked = true;
        showNotification("Tabletop Step 3 Complete: Exceptions authorized to Core ledger.", "success");

        setTimeout(() => {
          showNotification("🏆 Tabletop Exercise Scenario 1 successfully mitigated! Balance runoff stopped and NIM impact minimized.", "success");
        }, 1000);
      }

      // 4. Close modal
      makerModal.classList.remove('active');

      // 5. Show toast notification on page
      showNotification(`Core Exception write-back complete! Exception rate of ${currentRate} applied to 14 CRE accounts. Relationship Managers notified.`, 'success');
    });
  }

  // Search filter
  document.getElementById('global-search').addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();

    // Switch to flight risk view if searching and query is substantial
    if (query.length > 2 && state.activeView !== 'risk') {
      const riskTab = document.querySelector('[data-target="risk"]');
      if (riskTab) riskTab.click();
    }

    // Filter table rows
    const rows = document.querySelectorAll('#risk-table-body tr');
    rows.forEach(row => {
      const text = row.innerText.toLowerCase();
      if (text.includes(query)) {
        row.style.display = '';
      } else {
        row.style.display = 'none';
      }
    });
  });

  // Risk filters dropdowns
  const riskFilter = document.getElementById('risk-filter-level');
  const sizeFilter = document.getElementById('risk-filter-size');

  function applyRiskFilters() {
    const level = riskFilter.value;
    const size = sizeFilter.value;

    const rows = document.querySelectorAll('#risk-table-body tr');

    state.flightRiskAccounts.forEach((acc, idx) => {
      const row = rows[idx];
      if (!row) return;

      let levelMatch = false;
      if (level === 'all') levelMatch = true;
      else if (level === 'high' && acc.riskScore >= 75) levelMatch = true;
      else if (level === 'medium' && acc.riskScore >= 40 && acc.riskScore < 75) levelMatch = true;

      let sizeMatch = false;
      if (size === 'all') sizeMatch = true;
      else if (size === 'large' && acc.balance >= 10000000) sizeMatch = true;
      else if (size === 'medium' && acc.balance < 10000000) sizeMatch = true;

      if (levelMatch && sizeMatch) {
        row.style.display = '';
      } else {
        row.style.display = 'none';
      }
    });
  }

  riskFilter.addEventListener('change', applyRiskFilters);
  sizeFilter.addEventListener('change', applyRiskFilters);

  // Modal actions
  document.getElementById('modal-close-btn').addEventListener('click', closeRetentionModal);
  document.getElementById('modal-submit-btn').addEventListener('click', submitRetentionOffer);

  const proposedOfferSelect = document.getElementById('modal-proposed-offer');
  const customRateGroup = document.getElementById('modal-custom-rate-group');
  if (proposedOfferSelect && customRateGroup) {
    proposedOfferSelect.addEventListener('change', () => {
      if (proposedOfferSelect.value === 'custom') {
        customRateGroup.style.display = 'block';
        const input = document.getElementById('modal-custom-rate-input');
        if (input) input.focus();
      } else {
        customRateGroup.style.display = 'none';
      }
    });
  }
}

// 8. Modal Controller Functions
let currentMitigationAccountId = null;

window.openRetentionOffer = function (accountId) {
  currentMitigationAccountId = accountId;
  const acc = state.flightRiskAccounts.find(a => a.id === accountId);
  if (!acc) return;

  document.getElementById('modal-client-name').value = acc.name;
  document.getElementById('modal-client-balance').value = formatCurrency(acc.balance);
  document.getElementById('modal-competitor-rate').value = `${acc.driver.split(' ').slice(-1)[0] || 'Competitor Offer'} (${acc.destination})`;

  const modal = document.getElementById('retention-modal');
  modal.classList.add('active');
};

function closeRetentionModal() {
  const modal = document.getElementById('retention-modal');
  modal.classList.remove('active');

  // Reset inputs
  const select = document.getElementById('modal-proposed-offer');
  if (select) select.value = 'match';
  const customGroup = document.getElementById('modal-custom-rate-group');
  if (customGroup) customGroup.style.display = 'none';
  const customInput = document.getElementById('modal-custom-rate-input');
  if (customInput) customInput.value = '';

  currentMitigationAccountId = null;
}

function submitRetentionOffer() {
  if (!currentMitigationAccountId) return;

  // Find account and mark as mitigated
  const acc = state.flightRiskAccounts.find(a => a.id === currentMitigationAccountId);
  if (!acc) return;

  const select = document.getElementById('modal-proposed-offer');
  const offerType = select ? select.value : 'match';
  let offerRateText = 'Full Match';

  if (offerType === 'match') {
    const compRateText = document.getElementById('modal-competitor-rate').value;
    offerRateText = `Full Match (${compRateText.split(' ')[0] || 'Competitor Rate'})`;
  } else if (offerType === 'partial') {
    offerRateText = 'Partial Match (4.50% APY)';
  } else {
    const customInput = document.getElementById('modal-custom-rate-input');
    const customVal = customInput ? parseFloat(customInput.value) : 0;
    if (isNaN(customVal) || customVal <= 0 || customVal > 10) {
      showNotification("Please enter a valid custom APY rate between 0% and 10%.", "warning");
      return;
    }
    offerRateText = `Custom Exception APY (${customVal.toFixed(2)}%)`;
  }

  acc.status = 'Mitigated';
  acc.riskScore = Math.max(10, Math.floor(acc.riskScore * 0.25)); // risk drops substantially
  acc.driver = offerRateText;
  acc.destination = '-'; // cleared flight destination

  closeRetentionModal();
  renderFlightRiskRegistry();

  // Show a notification
  showNotification(`Retention offer '${offerRateText}' dispatched for ${acc.name}. Risk score decreased to ${acc.riskScore}/100.`, 'success');

  // Tabletop checklist tracking: Step 3 completed for Scenario 3
  if (state.tabletop.active && state.selectedScenario === 'drain' && !state.tabletop.step3) {
    state.tabletop.step3 = true;
    const chk = document.getElementById('chk-step-3');
    if (chk) chk.checked = true;
    showNotification("Tabletop Step 3 Complete: Relationship mitigation offer dispatched.", "success");

    setTimeout(() => {
      showNotification("🏆 Tabletop Exercise Scenario 3 successfully mitigated! Silent bleed checked and relationship assets secured.", "success");
    }, 1000);
  }
}

window.adjustSlider = function (sliderId, delta) {
  const slider = document.getElementById(sliderId);
  if (slider) {
    const min = parseInt(slider.min) || 0;
    const max = parseInt(slider.max) || 100;
    const currentVal = parseInt(slider.value);
    const newVal = Math.max(min, Math.min(max, currentVal + delta));
    slider.value = newVal;
    slider.dispatchEvent(new Event('input'));
  }
};

// 9. Demo Control Center & Simulation Logic
(function initSimulation() {
  const creAnomalyCohort = [
    { id: 101, name: "Crestview Realty Partners", rm: "Sarah Jenkins", balance: 2400000, riskScore: 94, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 102, name: "Broadstone CRE Yield Fund", rm: "Michael Chang", balance: 3100000, riskScore: 92, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 103, name: "Summit Plaza Associates", rm: "Lisa Rogers", balance: 1800000, riskScore: 89, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 104, name: "Vanguard Logistics Real Estate", rm: "Michael Chang", balance: 2100000, riskScore: 88, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 105, name: "Oakridge CRE Holdings", rm: "Sarah Jenkins", balance: 1500000, riskScore: 86, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 106, name: "Titan Industrial Trust", rm: "Lisa Rogers", balance: 1200000, riskScore: 85, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 107, name: "Meridian Retail Properties", rm: "Sarah Jenkins", balance: 950000, riskScore: 84, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 108, name: "Core Plaza Office Partners", rm: "Michael Chang", balance: 850000, riskScore: 82, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 109, name: "Bridgeport Warehouse Group", rm: "Lisa Rogers", balance: 780000, riskScore: 81, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 110, name: "Highline Development Corp", rm: "Sarah Jenkins", balance: 720000, riskScore: 79, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 111, name: "Apex Commercial Estates", rm: "Michael Chang", balance: 680000, riskScore: 78, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 112, name: "Beacon CRE Income Trust", rm: "Lisa Rogers", balance: 620000, riskScore: 77, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 113, name: "Riverview CRE Equity Fund", rm: "Sarah Jenkins", balance: 500000, riskScore: 76, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" },
    { id: 114, name: "Pinnacle CRE Debt Fund", rm: "Lisa Rogers", balance: 500000, riskScore: 75, driver: "Cymbal 5.25% CD Promo Outflow", destination: "Cymbal Bank", status: "Active Risk" }
  ];

  const hnwBleedCohort = [
    { id: 201, name: "Charlotte Sterling (HNW)", rm: "E. Bernstein", balance: 4200000, riskScore: 89, driver: "ACH Bleed ➔ Fidelity Brokerage", destination: "Fidelity Investments", status: "Active Risk" },
    { id: 202, name: "Douglas Harrison (HNW)", rm: "Sarah Jenkins", balance: 5100000, riskScore: 86, driver: "ACH Bleed ➔ Charles Schwab", destination: "Charles Schwab", status: "Active Risk" },
    { id: 203, name: "Arthur Pendelton (HNW)", rm: "Sarah Jenkins", balance: 3800000, riskScore: 84, driver: "ACH Bleed ➔ Vanguard Savings", destination: "Vanguard", status: "Active Risk" },
  ];

  const fraudMuleCohort = [
    { id: 301, name: "Arthur Pendelton (Scam Target)", rm: "Sarah Jenkins", balance: 45000, riskScore: 96, driver: "Consortium Risk: Mule Destination", destination: "Cymbal Bank Mule", status: "Active Risk" },
    { id: 302, name: "Howard Sterling (Scam Target)", rm: "Michael Chang", balance: 125000, riskScore: 92, driver: "Consortium Risk: Mule Destination", destination: "Fidelity Mule", status: "Active Risk" },
    { id: 303, name: "Mildred Vance (Scam Target)", rm: "Lisa Rogers", balance: 87000, riskScore: 89, driver: "Consortium Risk: Mule Destination", destination: "Chase Mule", status: "Active Risk" }
  ];

  const panicContagionCohort = [
    { id: 401, name: "Valley Tech Ventures", rm: "Michael Chang", balance: 22000000, riskScore: 98, driver: "Social Contagion Outflow Velocity", destination: "Signature Outbound", status: "Active Risk" },
    { id: 402, name: "Pacific Industrial Corp", rm: "Lisa Rogers", balance: 14500000, riskScore: 91, driver: "Social Contagion Outflow Velocity", destination: "Bridgeport Outbound", status: "Active Risk" },
    { id: 403, name: "Sterling Tech Sweep", rm: "E. Bernstein", balance: 18000000, riskScore: 89, driver: "Social Contagion Outflow Velocity", destination: "Vanguard Outbound", status: "Active Risk" }
  ];

  let originalStateCopy = null;

  // Cache baseline state
  function cacheBaseline() {
    originalStateCopy = {
      totalDeposits: state.totalDeposits,
      netFlow: state.netFlow,
      flightRiskAccounts: JSON.parse(JSON.stringify(state.flightRiskAccounts)),
      liveAlerts: JSON.parse(JSON.stringify(state.liveAlerts))
    };
  }

  // Bind simulation listeners
  document.addEventListener('DOMContentLoaded', () => {
    cacheBaseline();

    const triggerBtn = document.getElementById('btn-trigger-anomaly');
    const resetBtn = document.getElementById('btn-reset-demo');
    const alertBanner = document.getElementById('agentic-alert-banner');

    // Collapsing controller logic
    const controller = document.getElementById('demo-controller');
    const closeBtn = document.getElementById('toggle-demo-ctrl');
    const toggleBtn = document.getElementById('btn-toggle-demo-collapsed');

    if (closeBtn && controller) {
      closeBtn.addEventListener('click', () => {
        controller.classList.add('collapsed');
      });
    }

    if (toggleBtn && controller) {
      toggleBtn.addEventListener('click', () => {
        controller.classList.remove('collapsed');
      });
    }

    // Select Scenario Action
    const pillShock = document.getElementById('scenario-pill-shock');
    const pillContagion = document.getElementById('scenario-pill-contagion');
    const pillDrain = document.getElementById('scenario-pill-drain');
    const pillFraud = document.getElementById('scenario-pill-fraud');
    const pillBoard = document.getElementById('scenario-pill-board');

    if (pillShock) {
      pillShock.addEventListener('click', () => {
        if (state.selectedScenario === 'shock') {
          state.selectedScenario = null;
          pillShock.style.borderColor = 'var(--card-border)';
          pillShock.style.background = 'rgba(255,255,255,0.02)';
        } else {
          state.selectedScenario = 'shock';
          pillShock.style.borderColor = 'var(--primary)';
          pillShock.style.background = 'rgba(0, 242, 254, 0.08)';
          if (pillContagion) {
            pillContagion.style.borderColor = 'var(--card-border)';
            pillContagion.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillDrain) {
            pillDrain.style.borderColor = 'var(--card-border)';
            pillDrain.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillFraud) {
            pillFraud.style.borderColor = 'var(--card-border)';
            pillFraud.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillBoard) {
            pillBoard.style.borderColor = 'var(--card-border)';
            pillBoard.style.background = 'rgba(255,255,255,0.02)';
          }
        }
      });
    }

    if (pillContagion) {
      pillContagion.addEventListener('click', () => {
        if (state.selectedScenario === 'contagion') {
          state.selectedScenario = null;
          pillContagion.style.borderColor = 'var(--card-border)';
          pillContagion.style.background = 'rgba(255,255,255,0.02)';
        } else {
          state.selectedScenario = 'contagion';
          pillContagion.style.borderColor = 'var(--primary)';
          pillContagion.style.background = 'rgba(0, 242, 254, 0.08)';
          if (pillShock) {
            pillShock.style.borderColor = 'var(--card-border)';
            pillShock.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillDrain) {
            pillDrain.style.borderColor = 'var(--card-border)';
            pillDrain.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillFraud) {
            pillFraud.style.borderColor = 'var(--card-border)';
            pillFraud.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillBoard) {
            pillBoard.style.borderColor = 'var(--card-border)';
            pillBoard.style.background = 'rgba(255,255,255,0.02)';
          }
        }
      });
    }

    if (pillDrain) {
      pillDrain.addEventListener('click', () => {
        if (state.selectedScenario === 'drain') {
          state.selectedScenario = null;
          pillDrain.style.borderColor = 'var(--card-border)';
          pillDrain.style.background = 'rgba(255,255,255,0.02)';
        } else {
          state.selectedScenario = 'drain';
          pillDrain.style.borderColor = 'var(--primary)';
          pillDrain.style.background = 'rgba(0, 242, 254, 0.08)';
          if (pillShock) {
            pillShock.style.borderColor = 'var(--card-border)';
            pillShock.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillContagion) {
            pillContagion.style.borderColor = 'var(--card-border)';
            pillContagion.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillFraud) {
            pillFraud.style.borderColor = 'var(--card-border)';
            pillFraud.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillBoard) {
            pillBoard.style.borderColor = 'var(--card-border)';
            pillBoard.style.background = 'rgba(255,255,255,0.02)';
          }
        }
      });
    }

    if (pillFraud) {
      pillFraud.addEventListener('click', () => {
        if (state.selectedScenario === 'fraud') {
          state.selectedScenario = null;
          pillFraud.style.borderColor = 'var(--card-border)';
          pillFraud.style.background = 'rgba(255,255,255,0.02)';
        } else {
          state.selectedScenario = 'fraud';
          pillFraud.style.borderColor = 'var(--primary)';
          pillFraud.style.background = 'rgba(0, 242, 254, 0.08)';
          if (pillShock) {
            pillShock.style.borderColor = 'var(--card-border)';
            pillShock.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillContagion) {
            pillContagion.style.borderColor = 'var(--card-border)';
            pillContagion.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillDrain) {
            pillDrain.style.borderColor = 'var(--card-border)';
            pillDrain.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillBoard) {
            pillBoard.style.borderColor = 'var(--card-border)';
            pillBoard.style.background = 'rgba(255,255,255,0.02)';
          }
        }
      });
    }

    if (pillBoard) {
      pillBoard.addEventListener('click', () => {
        if (state.selectedScenario === 'board') {
          state.selectedScenario = null;
          pillBoard.style.borderColor = 'var(--card-border)';
          pillBoard.style.background = 'rgba(255,255,255,0.02)';
        } else {
          state.selectedScenario = 'board';
          pillBoard.style.borderColor = 'var(--primary)';
          pillBoard.style.background = 'rgba(0, 242, 254, 0.08)';
          if (pillShock) {
            pillShock.style.borderColor = 'var(--card-border)';
            pillShock.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillContagion) {
            pillContagion.style.borderColor = 'var(--card-border)';
            pillContagion.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillDrain) {
            pillDrain.style.borderColor = 'var(--card-border)';
            pillDrain.style.background = 'rgba(255,255,255,0.02)';
          }
          if (pillFraud) {
            pillFraud.style.borderColor = 'var(--card-border)';
            pillFraud.style.background = 'rgba(255,255,255,0.02)';
          }
        }
      });
    }

    // Trigger Anomaly Action
    if (triggerBtn) {
      triggerBtn.addEventListener('click', () => {
        const scenario = state.selectedScenario || 'none';

        if (scenario === 'none') {
          showNotification("Please select a tabletop scenario first.", "warning");
          return;
        }

        if (scenario === 'shock') {
          // 1. Activate tabletop state
          state.tabletop.active = true;
          state.tabletop.step1 = false;
          state.tabletop.step2 = false;
          state.tabletop.step3 = false;

          document.getElementById('chk-step-1').checked = false;
          document.getElementById('chk-step-2').checked = false;
          document.getElementById('chk-step-3').checked = false;

          const checklistCard = document.getElementById('tabletop-checklist-card');
          if (checklistCard) {
            checklistCard.style.display = 'block';
            document.getElementById('tabletop-scenario-title').textContent = "Scenario 1: 'Flight to Yield' Shock";
            document.getElementById('label-step-1').innerHTML = `
              <strong>Step 1:</strong> Analyze runoff forecast metrics under high-stress beta levels. (Go to <a href="#forecasting" style="color:var(--primary); text-decoration:underline;">Runoff Forecasting</a>)
            `;
            document.getElementById('label-step-2').innerHTML = `
              <strong>Step 2:</strong> Swap dropdown selector to 'Nassau CRE ($280M)' to model rate retention drag. (Go to <a href="#optimization" style="color:var(--primary); text-decoration:underline;">Price Optimization</a>)
            `;
            document.getElementById('label-step-3').innerHTML = `
              <strong>Step 3:</strong> Authorize proposed 4.85% APY exception rates in Maker/Checker queue. (Go to <a href="#activation" style="color:var(--primary); text-decoration:underline;">Decision Activation Engine</a>)
            `;
          }

          // Customize alert banner text for Scenario 1 Competitor Shock
          const bannerTitle = alertBanner.querySelector('.alert-banner-title');
          const bannerDesc = alertBanner.querySelector('.alert-banner-desc');
          if (bannerTitle) bannerTitle.textContent = "Competitor Yield Shock: Cymbal Bank launching 5.25% CD";
          if (bannerDesc) {
            bannerDesc.innerHTML = `
              A major digital-first competitor (<strong>Cymbal Bank</strong>) has launched an aggressive nationwide <strong>5.25% APY</strong> CD campaign.
              Projections show immediate balance runoff across our interest-sensitive Commercial Real Estate (CRE) portfolio.
              Suggested action: model beta sensitivity and authorize repricing exceptions to <strong>4.85% APY</strong>.
            `;
          }

          // 2. Update state metrics
          state.totalDeposits = originalStateCopy.totalDeposits - 18500000;
          state.netFlow = -18500000;

          // 3. Add CRE cohort to at-risk list (prepend)
          state.flightRiskAccounts = [...creAnomalyCohort, ...originalStateCopy.flightRiskAccounts];

          // 4. Prepend a new warning ticker alert
          state.liveAlerts.unshift({
            type: 'outflow',
            company: 'Cymbal CD Shock',
            desc: 'Competitor offering 5.25% APY - Outbound routing detected',
            amount: 18500000,
            time: 'Just now'
          });

          // 5. Update UI labels
          document.querySelector('.metric-card:nth-child(1) .metric-value').textContent = formatCurrency(state.totalDeposits);
          document.querySelector('.metric-card:nth-child(3) .metric-value').textContent = '$702.7M'; // $684.2M baseline + $18.5M CRE

          const topFlow = document.getElementById('net-flow-top');
          topFlow.textContent = `-${formatCurrency(Math.abs(state.netFlow))}`;
          topFlow.className = 'stat-pill-val down';

          const topDeposits = document.getElementById('total-deposit-top');
          topDeposits.textContent = formatCurrency(state.totalDeposits);

          // 6. Reveal Executive Alert Banner
          if (alertBanner) {
            alertBanner.classList.add('active');
            alertBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }

          // 7. Update chart visualizations to reflect the dip
          const dashboardChart = state.charts.dashboard;
          if (dashboardChart) {
            dashboardChart.data.datasets[0].data = [4.75, 4.78, 4.81, 4.79, 4.83, 4.80, 4.802]; // dips from 4.82 to 4.802
            dashboardChart.update();
          }

          // Re-render Flight Risk Registry table
          renderFlightRiskRegistry();

          // Pre-fill filter risk levels or navigate search if wanted
          const searchInput = document.getElementById('global-search');
          if (searchInput) searchInput.value = 'Cymbal'; // highlight Cymbal cohort
          const rows = document.querySelectorAll('#risk-table-body tr');
          rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            if (text.includes('cymbal')) {
              row.style.display = '';
              row.style.background = 'rgba(255, 0, 127, 0.04)';
            } else {
              row.style.display = 'none';
            }
          });

          showNotification("Tabletop Shock Activated! Executive alert & checklist dispatched.", "warning");
        } else if (scenario === 'contagion') {
          // 1. Activate tabletop state for Scenario 2 (Social Media Contagion)
          state.tabletop.active = true;
          state.tabletop.step1 = false;
          state.tabletop.step2 = false;
          state.tabletop.step3 = false;

          document.getElementById('chk-step-1').checked = false;
          document.getElementById('chk-step-2').checked = false;
          document.getElementById('chk-step-3').checked = false;

          const checklistCard = document.getElementById('tabletop-checklist-card');
          if (checklistCard) {
            checklistCard.style.display = 'block';
            document.getElementById('tabletop-scenario-title').textContent = "Scenario 2: 'Social Media Contagion'";
            document.getElementById('label-step-1').innerHTML = `
              <strong>Step 1:</strong> Query Deposit Concentration Risk in Conversational drawer. (Go to <a href="#dashboard" onclick="document.getElementById('btn-open-Agent').click(); return false;" style="color:var(--primary); text-decoration:underline;">Agent Assistant</a>)
            `;
            document.getElementById('label-step-2').innerHTML = `
              <strong>Step 2:</strong> Model run outflows in Runoff Forecasting by increasing Commercial Beta. (Go to <a href="#forecasting" style="color:var(--primary); text-decoration:underline;">Runoff Forecasting</a>)
            `;
            document.getElementById('label-step-3').innerHTML = `
              <strong>Step 3:</strong> Go to Strategic Alerts (M2) & fire the Emergency Crisis Webhook. (Go to <a href="#activation" style="color:var(--primary); text-decoration:underline;">Decision Activation Engine</a>)
            `;
          }

          // Customize alert banner text for Scenario 2
          const bannerTitle = alertBanner.querySelector('.alert-banner-title');
          const bannerDesc = alertBanner.querySelector('.alert-banner-desc');
          if (bannerTitle) bannerTitle.textContent = "Social Media Panic: Outbound ACH/Wire Contagion";
          if (bannerDesc) {
            bannerDesc.innerHTML = `
              Rumors of bankruptcy overexposure circulating on social networks. 
              Outbound velocity has spiked significantly. Total projected 90-day runoff sits at <strong>$154.2M</strong>. 
              Verify sector concentration and alert the liquidity crisis team immediately.
            `;
          }

          // 2. Update state metrics to simulate severe run ($142.0M outflow)
          state.totalDeposits = originalStateCopy.totalDeposits - 142000000;
          state.netFlow = -142000000;

          // 3. Add Contagion cohort to at-risk list (prepend)
          state.flightRiskAccounts = [...panicContagionCohort, ...originalStateCopy.flightRiskAccounts];

          // 4. Prepend a new warning ticker alert
          state.liveAlerts.unshift({
            type: 'outflow',
            company: 'Contagion Panic Run',
            desc: 'Social Contagion spike - Valley Tech Ventures routing outbound ($22.0M)',
            amount: 22000000,
            time: 'Just now'
          });

          // 5. Update UI labels
          document.querySelector('.metric-card:nth-child(1) .metric-value').textContent = formatCurrency(state.totalDeposits);
          document.querySelector('.metric-card:nth-child(3) .metric-value').textContent = '$826.2M'; // $684.2M baseline + $142.0M run

          const topFlow = document.getElementById('net-flow-top');
          topFlow.textContent = `-${formatCurrency(Math.abs(state.netFlow))}`;
          topFlow.className = 'stat-pill-val down';

          const topDeposits = document.getElementById('total-deposit-top');
          topDeposits.textContent = formatCurrency(state.totalDeposits);

          // 6. Reveal Executive Alert Banner
          if (alertBanner) {
            alertBanner.classList.add('active');
            alertBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }

          // 7. Update chart visualizations to reflect the sharp run dip
          const dashboardChart = state.charts.dashboard;
          if (dashboardChart) {
            dashboardChart.data.datasets[0].data = [4.75, 4.78, 4.81, 4.79, 4.83, 4.80, 4.68]; // sharp dip to 4.68B
            dashboardChart.update();
          }

          // 8. Re-render Flight Risk Registry table
          renderFlightRiskRegistry();

          // Highlight Contagion targets in risk table search
          const searchInput = document.getElementById('global-search');
          if (searchInput) searchInput.value = 'Contagion'; // highlight Contagion cohort
          const rows = document.querySelectorAll('#risk-table-body tr');
          rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            if (text.includes('contagion')) {
              row.style.display = '';
              row.style.background = 'rgba(255, 120, 0, 0.04)';
            } else {
              row.style.display = 'none';
            }
          });

          showNotification("Tabletop Scenario 2: 'Social Media Contagion' active! Follow the checklist.", "warning");
        } else if (scenario === 'drain') {
          // 1. Activate tabletop state for Scenario 3
          state.tabletop.active = true;
          state.tabletop.step1 = false;
          state.tabletop.step2 = false;
          state.tabletop.step3 = false;

          document.getElementById('chk-step-1').checked = false;
          document.getElementById('chk-step-2').checked = false;
          document.getElementById('chk-step-3').checked = false;

          // Update checklist titles and labels dynamically
          const checklistCard = document.getElementById('tabletop-checklist-card');
          if (checklistCard) {
            checklistCard.style.display = 'block';
            document.getElementById('tabletop-scenario-title').textContent = "Scenario 3: 'Silent Wealth Drain'";
            document.getElementById('label-step-1').innerHTML = `
              <strong>Step 1:</strong> Analyze recurring outbound routing destinations in Flight Risk Scoring registry. (Go to <a href="#risk" style="color:var(--primary); text-decoration:underline;">Flight Risk Registry</a>)
            `;
            document.getElementById('label-step-2').innerHTML = `
              <strong>Step 2:</strong> Review Salesforce In-Workflow Insights & verify recurring ACH metrics. (Go to <a href="#activation" style="color:var(--primary); text-decoration:underline;">Decision Activation Engine</a>)
            `;
            document.getElementById('label-step-3').innerHTML = `
              <strong>Step 3:</strong> Trigger targeted matching relationship promo rate in RM CRM mock-up.
            `;
          }

          // Customize alert banner text for Scenario 3: Silent Wealth Drain
          const bannerTitle = alertBanner.querySelector('.alert-banner-title');
          const bannerDesc = alertBanner.querySelector('.alert-banner-desc');
          if (bannerTitle) bannerTitle.textContent = "Silent Outflow Alert: HNW Wealth Migration";
          if (bannerDesc) {
            bannerDesc.innerHTML = `
              Recurring outbound ACH transfers to external high-yield investment brokerages detected. 
              Projections show high flight risk for <strong>84 HNW retail accounts</strong>. 
              Suggested RM action: dispatch matching APY promotions in Salesforce FSC workflow to retain relationship balances.
            `;
          }

          // 2. Update state metrics to simulate silent drain ($16.0M outflow)
          state.totalDeposits = originalStateCopy.totalDeposits - 16000000;
          state.netFlow = -16000000;

          // 3. Add HNW cohort to at-risk list (prepend)
          state.flightRiskAccounts = [...hnwBleedCohort, ...originalStateCopy.flightRiskAccounts];

          // 4. Prepend a new warning ticker alert
          state.liveAlerts.unshift({
            type: 'outflow',
            company: 'Fidelity Outbound',
            desc: 'Recurring ACH transfer detected - Charlotte Sterling ($4.2M)',
            amount: 4200000,
            time: 'Just now'
          });

          // 5. Update UI labels
          document.querySelector('.metric-card:nth-child(1) .metric-value').textContent = formatCurrency(state.totalDeposits);
          document.querySelector('.metric-card:nth-child(3) .metric-value').textContent = '$700.2M'; // $684.2M baseline + $16.0M HNW

          const topFlow = document.getElementById('net-flow-top');
          topFlow.textContent = `-${formatCurrency(Math.abs(state.netFlow))}`;
          topFlow.className = 'stat-pill-val down';

          const topDeposits = document.getElementById('total-deposit-top');
          topDeposits.textContent = formatCurrency(state.totalDeposits);

          // 6. Reveal Executive Alert Banner
          if (alertBanner) {
            alertBanner.classList.add('active');
            alertBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }

          // 7. Update chart visualizations to reflect the dip
          const dashboardChart = state.charts.dashboard;
          if (dashboardChart) {
            dashboardChart.data.datasets[0].data = [4.75, 4.78, 4.81, 4.79, 4.83, 4.80, 4.805]; // dips from 4.82 to 4.805
            dashboardChart.update();
          }

          // Re-render Flight Risk Registry table
          renderFlightRiskRegistry();

          // Highlight HNW in risk table search
          const searchInput = document.getElementById('global-search');
          if (searchInput) searchInput.value = 'Fidelity'; // highlight Fidelity/Schwab cohort
          const rows = document.querySelectorAll('#risk-table-body tr');
          rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            if (text.includes('fidelity') || text.includes('schwab') || text.includes('vanguard')) {
              row.style.display = '';
              row.style.background = 'rgba(0, 242, 254, 0.04)';
            } else {
              row.style.display = 'none';
            }
          });

          showNotification("Tabletop Scenario 3: 'Silent Wealth Drain' active! Follow the checklist.", "warning");
        } else if (scenario === 'fraud') {
          // 1. Activate tabletop state for Scenario 4 (APP Scam)
          state.tabletop.active = true;
          state.tabletop.step1 = false;
          state.tabletop.step2 = false;
          state.tabletop.step3 = false;

          document.getElementById('chk-step-1').checked = false;
          document.getElementById('chk-step-2').checked = false;
          document.getElementById('chk-step-3').checked = false;

          // Update checklist titles and labels dynamically
          const checklistCard = document.getElementById('tabletop-checklist-card');
          if (checklistCard) {
            checklistCard.style.display = 'block';
            document.getElementById('tabletop-scenario-title').textContent = "Scenario 4: 'Coordinated APP Scam'";
            document.getElementById('label-step-1').innerHTML = `
              <strong>Step 1:</strong> Analyze consortium mule indicators in Flight Risk Registry (Mule & Fraud Graph). (Go to <a href="#risk" style="color:var(--primary); text-decoration:underline;">Flight Risk Registry</a>)
            `;
            document.getElementById('label-step-2').innerHTML = `
              <strong>Step 2:</strong> Open M1 surface CRM. Toggle Signal Injection to inspect real-time transaction flags. (Go to <a href="#activation" style="color:var(--primary); text-decoration:underline;">Decision Activation Engine</a>)
            `;
            document.getElementById('label-step-3').innerHTML = `
              <strong>Step 3:</strong> Reject & Blacklist the suspicious RTP destination in CRM mock-up.
            `;
          }

          // Customize alert banner text for Scenario 4
          const bannerTitle = alertBanner.querySelector('.alert-banner-title');
          const bannerDesc = alertBanner.querySelector('.alert-banner-desc');
          if (bannerTitle) bannerTitle.textContent = "Coordinated Fraud Cluster: APP Scam Threat";
          if (bannerDesc) {
            bannerDesc.innerHTML = `
              Consortium telemetry has matching transaction mule indicators across 6 sister institutions. 
              High-risk destination accounts targeted via real-time payments (RTP). 
              Suggested RM action: toggle in-workflow signals to hold payment pending consensus block.
            `;
          }

          // 2. Update state metrics to simulate fraud transfers risk ($250k)
          state.totalDeposits = originalStateCopy.totalDeposits - 257000;
          state.netFlow = -257000;

          // 3. Add Fraud cohort to at-risk list (prepend)
          state.flightRiskAccounts = [...fraudMuleCohort, ...originalStateCopy.flightRiskAccounts];

          // 4. Prepend a new warning ticker alert
          state.liveAlerts.unshift({
            type: 'outflow',
            company: 'Mule Destination',
            desc: 'Coordinated APP Scam RTP Triggered - Arthur Pendelton ($45,000)',
            amount: 45000,
            time: 'Just now'
          });

          // 5. Update UI labels
          document.querySelector('.metric-card:nth-child(1) .metric-value').textContent = formatCurrency(state.totalDeposits);
          document.querySelector('.metric-card:nth-child(3) .metric-value').textContent = '$684.5M'; // $684.2M baseline + $0.3M fraud

          const topFlow = document.getElementById('net-flow-top');
          topFlow.textContent = `-${formatCurrency(Math.abs(state.netFlow))}`;
          topFlow.className = 'stat-pill-val down';

          const topDeposits = document.getElementById('total-deposit-top');
          topDeposits.textContent = formatCurrency(state.totalDeposits);

          // 6. Reveal Executive Alert Banner
          if (alertBanner) {
            alertBanner.classList.add('active');
            alertBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }

          // 7. Re-render Flight Risk Registry table
          renderFlightRiskRegistry();

          // Highlight Suspected Mule targets in risk table search
          const searchInput = document.getElementById('global-search');
          if (searchInput) searchInput.value = 'Mule'; // highlight Mule cohort
          const rows = document.querySelectorAll('#risk-table-body tr');
          rows.forEach(row => {
            const text = row.innerText.toLowerCase();
            if (text.includes('mule')) {
              row.style.display = '';
              row.style.background = 'rgba(255, 0, 0, 0.04)';
            } else {
              row.style.display = 'none';
            }
          });

          showNotification("Tabletop Scenario 4: 'Coordinated APP Scam' active! Follow the checklist.", "warning");
        } else if (scenario === 'board') {
          // 1. Activate tabletop state for Scenario 5 (Boardroom Drill)
          state.tabletop.active = true;
          state.tabletop.step1 = false;
          state.tabletop.step2 = false;
          state.tabletop.step3 = false;

          document.getElementById('chk-step-1').checked = false;
          document.getElementById('chk-step-2').checked = false;
          document.getElementById('chk-step-3').checked = false;

          // Update checklist titles and labels dynamically
          const checklistCard = document.getElementById('tabletop-checklist-card');
          if (checklistCard) {
            checklistCard.style.display = 'block';
            document.getElementById('tabletop-scenario-title').textContent = "Scenario 5: 'Live Boardroom Drill'";
            document.getElementById('label-step-1').innerHTML = `
              <strong>Step 1:</strong> Open the Deposit Intelligence Agent drawer in bottom-right corner.
            `;
            document.getElementById('label-step-2').innerHTML = `
              <strong>Step 2:</strong> Run the Boardroom Drill query to execute Looker semantic routing.
            `;
            document.getElementById('label-step-3').innerHTML = `
              <strong>Step 3:</strong> Analyze the returned peer index and export the compliance report.
            `;
          }

          // Customize alert banner text for Scenario 5
          const bannerTitle = alertBanner.querySelector('.alert-banner-title');
          const bannerDesc = alertBanner.querySelector('.alert-banner-desc');
          if (bannerTitle) bannerTitle.textContent = "Boardroom Drill Active: Awaiting CFO conversational query";
          if (bannerDesc) {
            bannerDesc.innerHTML = `
              The Board has requested exact 60-day runoff forecasts for commercial savings accounts >$250k alongside regional peer benchmarks. 
              Open the Deposit Intelligence Agent to execute Looker semantic routing and verify peer comparison.
            `;
          }

          // Show the hidden preset query 4 inside assistant chat drawer
          const q4Pill = document.getElementById('pill-boardroom-query-4');
          if (q4Pill) q4Pill.style.display = 'block';

          // Reveal Executive Alert Banner
          if (alertBanner) {
            alertBanner.classList.add('active');
            alertBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }

          showNotification("Tabletop Scenario 5: 'Live Boardroom Drill' active! Follow the checklist.", "warning");
        }
      });
    }

    // Reset Demo Action
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        // Restore base metrics
        state.totalDeposits = originalStateCopy.totalDeposits;
        state.netFlow = originalStateCopy.netFlow;
        state.flightRiskAccounts = JSON.parse(JSON.stringify(originalStateCopy.flightRiskAccounts));
        state.liveAlerts = JSON.parse(JSON.stringify(originalStateCopy.liveAlerts));

        // Restore tabletop state
        state.tabletop.active = false;
        state.tabletop.step1 = false;
        state.tabletop.step2 = false;
        state.tabletop.step3 = false;
        state.selectedScenario = null;

        const pShock = document.getElementById('scenario-pill-shock');
        if (pShock) {
          pShock.style.borderColor = 'var(--card-border)';
          pShock.style.background = 'rgba(255,255,255,0.02)';
        }

        const pContagion = document.getElementById('scenario-pill-contagion');
        if (pContagion) {
          pContagion.style.borderColor = 'var(--card-border)';
          pContagion.style.background = 'rgba(255,255,255,0.02)';
        }

        const pDrain = document.getElementById('scenario-pill-drain');
        if (pDrain) {
          pDrain.style.borderColor = 'var(--card-border)';
          pDrain.style.background = 'rgba(255,255,255,0.02)';
        }

        const pFraud = document.getElementById('scenario-pill-fraud');
        if (pFraud) {
          pFraud.style.borderColor = 'var(--card-border)';
          pFraud.style.background = 'rgba(255,255,255,0.02)';
        }

        const pBoard = document.getElementById('scenario-pill-board');
        if (pBoard) {
          pBoard.style.borderColor = 'var(--card-border)';
          pBoard.style.background = 'rgba(255,255,255,0.02)';
        }

        const q4Pill = document.getElementById('pill-boardroom-query-4');
        if (q4Pill) q4Pill.style.display = 'none';

        // Reset chatbot assistant outputs display
        const presetBox = document.getElementById('preset-queries-box');
        if (presetBox) presetBox.style.display = 'block';
        const simulatedOutput = document.getElementById('Agent-simulated-output');
        if (simulatedOutput) simulatedOutput.style.display = 'none';
        const finalSummary = document.getElementById('Agent-final-summary');
        if (finalSummary) finalSummary.style.display = 'none';
        const lookerGrid = document.getElementById('Agent-looker-grid');
        if (lookerGrid) lookerGrid.style.display = 'none';

        const checklistCard = document.getElementById('tabletop-checklist-card');
        if (checklistCard) {
          checklistCard.style.display = 'none';
        }

        // Reset checklist text to Scenario 1 defaults
        const chkTitle = document.getElementById('tabletop-scenario-title');
        if (chkTitle) chkTitle.textContent = "Scenario 1: 'Flight to Yield' Competitor Shock";
        const step1Lbl = document.getElementById('label-step-1');
        if (step1Lbl) {
          step1Lbl.innerHTML = `
            <strong>Step 1:</strong> Analyze runoff forecast metrics under high-stress beta levels. (Go to <a href="#forecasting" style="color:var(--primary); text-decoration:underline;">Runoff Forecasting</a>)
          `;
        }
        const step2Lbl = document.getElementById('label-step-2');
        if (step2Lbl) {
          step2Lbl.innerHTML = `
            <strong>Step 2:</strong> Model APY vs retention NIM tradeoff curves for CRE portfolio. (Go to <a href="#optimization" style="color:var(--primary); text-decoration:underline;">Price Optimization</a>)
          `;
        }
        const step3Lbl = document.getElementById('label-step-3');
        if (step3Lbl) {
          step3Lbl.innerHTML = `
            <strong>Step 3:</strong> Authorize proposed 4.85% APY exception rates in Maker/Checker queue. (Go to <a href="#activation" style="color:var(--primary); text-decoration:underline;">Decision Activation Engine</a>)
          `;
        }

        // Re-render metrics UI
        document.querySelector('.metric-card:nth-child(1) .metric-value').textContent = '$4,821,450,000';
        document.querySelector('.metric-card:nth-child(3) .metric-value').textContent = '$684.2M';

        const topFlow = document.getElementById('net-flow-top');
        topFlow.textContent = `-${formatCurrency(Math.abs(state.netFlow))}`;
        topFlow.className = 'stat-pill-val down';

        const topDeposits = document.getElementById('total-deposit-top');
        topDeposits.textContent = '$4.82B';

        // Hide alert banner
        if (alertBanner) {
          alertBanner.classList.remove('active');
        }

        // Restore dashboard chart
        const dashboardChart = state.charts.dashboard;
        if (dashboardChart) {
          dashboardChart.data.datasets[0].data = [4.75, 4.78, 4.81, 4.79, 4.83, 4.80, 4.82];
          dashboardChart.update();
        }

        // Clear search and filters
        const searchInput = document.getElementById('global-search');
        if (searchInput) searchInput.value = '';

        // Re-render tables
        renderFlightRiskRegistry();
        initDashboardFeed();

        // Reset dropdown
        const scenarioSelect = document.getElementById('select-demo-scenario');
        if (scenarioSelect) scenarioSelect.value = 'none';

        showNotification("Dashboard reset to standard baseline state.", "info");
      });
    }

    // Connect Alert Actions
    const reviewAction = document.getElementById('alert-action-review');
    const forwardAction = document.getElementById('alert-action-forward');

    if (reviewAction) {
      reviewAction.addEventListener('click', () => {
        // Direct executive to Price Optimization page
        const optTab = document.querySelector('[data-target="optimization"]');
        if (optTab) optTab.click();

        // Adjust proposed APY slider to +120 bps (competing with Cymbal's 5.25% CD)
        const apySlider = document.getElementById('calc-apy-increase');
        if (apySlider) {
          apySlider.value = 120;
          apySlider.dispatchEvent(new Event('input'));
        }
      });
    }

    if (forwardAction) {
      forwardAction.addEventListener('click', () => {
        forwardAction.style.background = 'var(--success)';
        forwardAction.style.color = 'var(--bg-main)';
        forwardAction.textContent = 'Dispatched to ALCO Committee ✔';
        setTimeout(() => {
          forwardAction.style.background = 'transparent';
          forwardAction.style.color = 'var(--text-main)';
          forwardAction.textContent = 'Forward to ALCO Committee';
        }, 3000);
        showNotification("Alert dispatch logged. Sent to ALCO-committee@fiserv-bank.com.", "success");
      });
    }
  });
})();

// 10. Deposit Intelligence Agent Assistant Simulation
(function initAgent() {
  document.addEventListener('DOMContentLoaded', () => {
    const openBtn = document.getElementById('btn-open-Agent');
    const closeBtn = document.getElementById('btn-close-Agent');
    const drawer = document.getElementById('Agent-drawer');
    const chatInput = document.getElementById('Agent-chat-input');
    const chatBody = document.getElementById('Agent-chat-body');
    const presetBox = document.getElementById('preset-queries-box');
    const simulatedOutput = document.getElementById('Agent-simulated-output');
    const execLog = document.getElementById('Agent-exec-log');
    const finalSummary = document.getElementById('Agent-final-summary');
    const lookerGrid = document.getElementById('Agent-looker-grid');
    const gridTimeHeader = document.getElementById('Agent-grid-query-time');
    const tableBox = document.getElementById('Agent-looker-table-box');
    const actionBox = document.getElementById('Agent-looker-action-box');

    // Scenarios data registry
    const scenarios = {
      1: {
        query: "Show uninsured exposure in Nassau County for accounts with risk score >80",
        executionTime: "4.8ms",
        logs: [
          { text: "⏳ Parsing natural language query parameters...", delay: 200, success: false },
          { text: "⚡ Mapping \"uninsured exposure\" ➔ LookML measure: total_uninsured_balance", delay: 1200, success: true },
          { text: "⚡ Mapping \"Nassau County footprint\" ➔ LookML dimension: branch_county", delay: 2200, success: true },
          { text: "⚡ Mapping \"flight risk > 80\" ➔ LookML filter: flight_risk_score > 0.80", delay: 3200, success: true },
          { text: "🚀 Running BigQuery serverless slots execution (4.2TB processed)...", delay: 4200, success: false },
          { text: "✔ Lookup matches complete. Deterministic results retrieved.", delay: 5200, success: true }
        ],
        summary: "Your total uninsured exposure in Nassau County for high-flight-risk accounts is $412M. The highest concentration is in NAICS 53 (Real Estate and Rental and Leasing) at $280M.",
        tableHtml: `
          <table class="looker-table">
            <thead>
              <tr>
                <th>NAICS</th>
                <th>Industry</th>
                <th>Uninsured</th>
                <th>Accounts</th>
                <th>Risk</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="font-weight:700; color:var(--primary);">53</td>
                <td>Real Estate</td>
                <td><strong>$280.0M</strong></td>
                <td>14</td>
                <td>88</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">23</td>
                <td>Construction</td>
                <td><strong>$72.4M</strong></td>
                <td>6</td>
                <td>82</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">62</td>
                <td>Healthcare</td>
                <td><strong>$45.1M</strong></td>
                <td>3</td>
                <td>81</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">42</td>
                <td>Wholesale</td>
                <td><strong>$14.5M</strong></td>
                <td>1</td>
                <td>80</td>
              </tr>
              <tr style="border-top:1px solid var(--card-border); font-weight:700; background:rgba(255,255,255,0.02);">
                <td>Total</td>
                <td>Nassau Exposure</td>
                <td><strong>$412.0M</strong></td>
                <td>24</td>
                <td>85</td>
              </tr>
            </tbody>
          </table>
        `,
        actionBtnText: "Deploy Targeted CRE CD Promo",
        actionFn: () => {
          if (drawer) drawer.classList.remove('active');
          const optTab = document.querySelector('[data-target="optimization"]');
          if (optTab) optTab.click();

          const modeSelect = document.getElementById('pricing-sandbox-mode');
          if (modeSelect) {
            modeSelect.value = 'cre';
            modeSelect.dispatchEvent(new Event('change'));
          }

          const apySlider = document.getElementById('calc-apy-increase');
          if (apySlider) {
            apySlider.value = 485;
            apySlider.dispatchEvent(new Event('input'));
          }
          showNotification("Agent: Nassau CRE Cohort sandbox loaded and optimized defensive rate set to 4.85% APY.", "success");
        }
      },
      2: {
        query: "What is our deposit concentration risk by industry sector for balances >$15M?",
        executionTime: "3.1ms",
        logs: [
          { text: "⏳ Parsing natural language query parameters...", delay: 200, success: false },
          { text: "⚡ Mapping \"industry sector\" ➔ LookML dimension: depositor_industry_naics", delay: 1100, success: true },
          { text: "⚡ Mapping \"concentration risk\" ➔ LookML measure: total_deposits", delay: 2000, success: true },
          { text: "⚡ Mapping \"balances > $15M\" ➔ LookML filter: account_balance > 15000000", delay: 2900, success: true },
          { text: "🚀 Running BigQuery serverless slots execution (3.1TB processed)...", delay: 3800, success: false },
          { text: "✔ Lookup matches complete. Deterministic results retrieved.", delay: 4700, success: true }
        ],
        summary: "We have a high concentration in NAICS 54 (Professional, Scientific, and Technical Services) totaling $756M across 18 accounts, with an average flight risk score of 72. We recommend review of tech sweep options.",
        tableHtml: `
          <table class="looker-table">
            <thead>
              <tr>
                <th>NAICS</th>
                <th>Industry</th>
                <th>Deposits</th>
                <th>Accounts</th>
                <th>Avg Risk</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="font-weight:700; color:var(--primary);">54</td>
                <td>Tech Services</td>
                <td><strong>$756.0M</strong></td>
                <td>18</td>
                <td>72</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">33</td>
                <td>Manufacturing</td>
                <td><strong>$412.0M</strong></td>
                <td>11</td>
                <td>45</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">52</td>
                <td>Finance/Ins</td>
                <td><strong>$385.0M</strong></td>
                <td>8</td>
                <td>38</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">53</td>
                <td>Real Estate</td>
                <td><strong>$310.0M</strong></td>
                <td>9</td>
                <td>84</td>
              </tr>
              <tr style="border-top:1px solid var(--card-border); font-weight:700; background:rgba(255,255,255,0.02);">
                <td>Total</td>
                <td>Large Balances</td>
                <td><strong>$1.86B</strong></td>
                <td>46</td>
                <td>59</td>
              </tr>
            </tbody>
          </table>
        `,
        actionBtnText: "Launch Price Elasticity Curve",
        actionFn: () => {
          if (drawer) drawer.classList.remove('active');
          const optTab = document.querySelector('[data-target="optimization"]');
          if (optTab) optTab.click();
          showNotification("Agent: Directing to Price Optimization to model balance retention and margin impact curves.", "info");
        }
      },
      3: {
        query: "List top competitor outbound flows where competitor yield spread exceeds 100bps",
        executionTime: "5.4ms",
        logs: [
          { text: "⏳ Parsing natural language query parameters...", delay: 200, success: false },
          { text: "⚡ Mapping \"outbound flows\" ➔ LookML measure: total_outflow_last_30d", delay: 1300, success: true },
          { text: "⚡ Mapping \"competitor spread > 100bps\" ➔ LookML filter: competitor_spread_bps > 100", delay: 2400, success: true },
          { text: "🚀 Running BigQuery serverless slots execution (5.4TB processed)...", delay: 3500, success: false },
          { text: "✔ Lookup matches complete. Deterministic results retrieved.", delay: 4600, success: true }
        ],
        summary: "Cymbal Bank is routing the largest volume of outbound flows ($118.5M) due to their 5.25% promotional CD campaign. Citibank is second with $84.0M at 4.85% APY.",
        tableHtml: `
          <table class="looker-table">
            <thead>
              <tr>
                <th>Competitor</th>
                <th>Active Campaign</th>
                <th>Outbound Vol</th>
                <th>Accounts</th>
                <th>Avg Spread</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="font-weight:700; color:var(--danger);">Cymbal Bank</td>
                <td>5.25% CD Promo</td>
                <td><strong>$118.5M</strong></td>
                <td>22</td>
                <td>+125 bps</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--danger);">Citibank</td>
                <td>4.85% APY Match</td>
                <td><strong>$84.0M</strong></td>
                <td>12</td>
                <td>+105 bps</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--danger);">JPMorgan Chase</td>
                <td>CD Promo Yield</td>
                <td><strong>$65.0M</strong></td>
                <td>9</td>
                <td>+110 bps</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--danger);">Fidelity</td>
                <td>Money Market Alt</td>
                <td><strong>$42.2M</strong></td>
                <td>5</td>
                <td>+115 bps</td>
              </tr>
              <tr style="border-top:1px solid var(--card-border); font-weight:700; background:rgba(255,255,255,0.02);">
                <td>Total</td>
                <td>High Spread Runoff</td>
                <td><strong>$309.7M</strong></td>
                <td>48</td>
                <td>+114 bps</td>
              </tr>
            </tbody>
          </table>
        `,
        actionBtnText: "Open Rate Stress Simulation",
        actionFn: () => {
          if (drawer) drawer.classList.remove('active');
          const forecastTab = document.querySelector('[data-target="forecasting"]');
          if (forecastTab) forecastTab.click();
          showNotification("Agent: Directing to Runoff Forecasting page to check industry concentration stress levels.", "info");
        }
      },
      4: {
        query: "Drill: Show projected 60-day commercial savings runoff over $250k and regional peer flows",
        executionTime: "3.4ms",
        logs: [
          { text: "⏳ Parsing unscripted natural language parameters...", delay: 200, success: false },
          { text: "⚡ Mapping \"commercial savings accounts > $250k\" ➔ LookML dimension: accounts.balance_range_gt_250k", delay: 1100, success: true },
          { text: "⚡ Mapping \"projected 60-day runoff\" ➔ LookML measure: forecast.projected_runoff_60d", delay: 2000, success: true },
          { text: "⚡ Fetching Consortium peer benchmark ➔ LookML index: macro.regional_deposit_flow_index", delay: 2900, success: true },
          { text: "🚀 Running Looker Semantic query against BQ serverless slots...", delay: 3800, success: false },
          { text: "✔ SR 11-7 Compliance check passed. Mathematically exact results retrieved.", delay: 4700, success: true }
        ],
        summary: "Under the updated rate curve, our projected 60-day commercial savings runoff (balances >$250k) is $124.5M (beta sensitivity 0.42). In comparison, our Deposit Flow Index sits at -1.2%, outperforming the regional peer benchmark of -2.8% due to relationship defensive sweep buffers.",
        tableHtml: `
          <table class="looker-table">
            <thead>
              <tr>
                <th>Metric Segment</th>
                <th>Platform Value</th>
                <th>Regional Peer Avg</th>
                <th>Variance vs Peers</th>
                <th>Compliance</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="font-weight:700; color:var(--primary);">Savings Runoff (60d)</td>
                <td><strong>$124.5M</strong></td>
                <td>$168.2M</td>
                <td><strong>+26.0% (Safer)</strong></td>
                <td style="color:var(--success);">SR 11-7 Verified</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">Deposit Flow Index</td>
                <td><strong>-1.2%</strong></td>
                <td>-2.8%</td>
                <td><strong>+160 bps</strong></td>
                <td style="color:var(--success);">BQ Consortium</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">Consortium Stress Index</td>
                <td><strong>42 / 100</strong></td>
                <td>58 / 100</td>
                <td><strong>-16 pts (Lighter)</strong></td>
                <td style="color:var(--success);">LookML Checked</td>
              </tr>
              <tr>
                <td style="font-weight:700; color:var(--primary);">Total Exposed Balances</td>
                <td><strong>$342.0M</strong></td>
                <td>$412.0M</td>
                <td><strong>+17.0% (Better)</strong></td>
                <td style="color:var(--success);">BQ Consortium</td>
              </tr>
            </tbody>
          </table>
        `,
        actionBtnText: "Export Regulatory Compliance Report",
        actionFn: () => {
          showNotification("Brain: Looker semantic compliance PDF report generated and downloaded successfully.", "success");
          // Tabletop checklist tracking: Step 3 completed for Scenario 5
          if (state.tabletop.active && state.selectedScenario === 'board' && !state.tabletop.step3) {
            state.tabletop.step3 = true;
            const chk = document.getElementById('chk-step-3');
            if (chk) chk.checked = true;
            showNotification("Tabletop Step 3 Complete: Compliance report exported.", "success");

            setTimeout(() => {
              showNotification("🏆 Tabletop Exercise Scenario 5 successfully mitigated! Exact boardroom report completed and compliance audits preserved.", "success");
            }, 1000);
          }
        }
      }
    };

    // Open Drawer
    if (openBtn && drawer) {
      openBtn.addEventListener('click', () => {
        drawer.classList.add('active');
        if (state.tabletop.active && state.selectedScenario === 'board' && !state.tabletop.step1) {
          state.tabletop.step1 = true;
          const chk = document.getElementById('chk-step-1');
          if (chk) chk.checked = true;
          showNotification("Tabletop Step 1 Complete: AI assistant conversation initiated.", "success");
        }
      });
    }

    // Close Drawer
    if (closeBtn && drawer) {
      closeBtn.addEventListener('click', () => {
        drawer.classList.remove('active');
      });
    }

    // Run dynamic scenario typing and display
    function runPresetScenario(id) {
      const activeScenario = scenarios[id];
      if (!activeScenario) return;

      // Hide presets
      if (presetBox) presetBox.style.display = 'none';

      // Auto-type query simulation
      const queryText = activeScenario.query;
      let charIndex = 0;
      if (chatInput) {
        chatInput.value = '';
        const typingTimer = setInterval(() => {
          chatInput.value += queryText[charIndex];
          charIndex++;
          if (charIndex >= queryText.length) {
            clearInterval(typingTimer);

            // Add User bubble after typing is done
            setTimeout(() => {
              const userBubble = document.createElement('div');
              userBubble.className = 'chat-bubble user-bubble';
              userBubble.textContent = queryText;
              chatBody.appendChild(userBubble);
              chatInput.value = ''; // clear input
              chatBody.scrollTop = chatBody.scrollHeight;

              // Start logs for this scenario
              executeScenarioLogs(activeScenario);
            }, 600);
          }
        }, 12);
      }
    }

    function executeScenarioLogs(scen) {
      if (simulatedOutput) simulatedOutput.style.display = 'flex';
      if (execLog) {
        execLog.innerHTML = '';
        finalSummary.style.display = 'none';
        lookerGrid.style.display = 'none';

        // Update BigQuery Execution time label
        if (gridTimeHeader) {
          gridTimeHeader.textContent = `BigQuery Execution: ${scen.executionTime}`;
        }

        // Render table html
        if (tableBox) {
          tableBox.innerHTML = scen.tableHtml;
        }

        // Create action button dynamically
        if (actionBox) {
          actionBox.innerHTML = '';
          const actionBtn = document.createElement('button');
          actionBtn.className = 'action-btn';
          actionBtn.style.width = '100%';
          actionBtn.style.padding = '10px';
          actionBtn.style.fontSize = '0.8rem';
          actionBtn.style.background = 'linear-gradient(135deg, var(--secondary), var(--primary))';
          actionBtn.style.color = '#fff';
          actionBtn.textContent = scen.actionBtnText;
          actionBtn.addEventListener('click', scen.actionFn);
          actionBox.appendChild(actionBtn);
        }

        // Run delayed log printer
        scen.logs.forEach(log => {
          setTimeout(() => {
            const line = document.createElement('div');
            line.className = `log-line ${log.success ? 'success' : ''}`;

            const prefixIcon = log.success ? '✔' : '❯';
            line.innerHTML = `<span>${prefixIcon}</span> <span>${log.text}</span>`;
            execLog.appendChild(line);
            chatBody.scrollTop = chatBody.scrollHeight;
          }, log.delay);
        });

        // Show Final response and Looker table
        const totalDuration = scen.logs[scen.logs.length - 1].delay + 600;
        setTimeout(() => {
          if (finalSummary) {
            finalSummary.textContent = scen.summary;
            finalSummary.style.display = 'block';
          }
          if (lookerGrid) {
            lookerGrid.style.display = 'block';
          }
          chatBody.scrollTop = chatBody.scrollHeight;
        }, totalDuration);
      }
    }

    // Bind pills click listeners
    const pill1 = document.getElementById('pill-boardroom-query-1');
    const pill2 = document.getElementById('pill-boardroom-query-2');
    const pill3 = document.getElementById('pill-boardroom-query-3');
    const pill4 = document.getElementById('pill-boardroom-query-4');

    if (pill1) pill1.addEventListener('click', () => runPresetScenario(1));
    if (pill2) {
      pill2.addEventListener('click', () => {
        runPresetScenario(2);
        if (state.tabletop.active && state.selectedScenario === 'contagion' && !state.tabletop.step1) {
          state.tabletop.step1 = true;
          const chk = document.getElementById('chk-step-1');
          if (chk) chk.checked = true;
          showNotification("Tabletop Step 1 Complete: Concentration risk bounds verified.", "success");
        }
      });
    }
    if (pill3) pill3.addEventListener('click', () => runPresetScenario(3));
    if (pill4) {
      pill4.addEventListener('click', () => {
        runPresetScenario(4);
        if (state.tabletop.active && state.selectedScenario === 'board' && !state.tabletop.step2) {
          state.tabletop.step2 = true;
          const chk = document.getElementById('chk-step-2');
          if (chk) chk.checked = true;
          showNotification("Tabletop Step 2 Complete: Looker semantic parameters verified.", "success");
        }
      });
    }
  });
})();

// ==================== 11. DECISION ACTIVATION ENGINE SIMULATORS ====================
function initActivationEngine() {
  const cards = document.querySelectorAll('.surface-card');
  const simPanel = document.getElementById('simulator-display-panel');
  const simPlaceholder = document.getElementById('sim-content-placeholder');

  function selectSurface(surfaceId) {
    cards.forEach(c => c.classList.remove('active'));
    const activeCard = document.getElementById(`surface-${surfaceId}`);
    if (activeCard) activeCard.classList.add('active');

    state.activation.activeSurface = surfaceId;
    simPanel.style.display = 'block';

    // Render corresponding simulation content
    renderSimulation(surfaceId, simPlaceholder);

    // Smooth scroll to simulator display panel
    simPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Bind click events to surface cards and surface buttons
  const btnEmbedded = document.getElementById('btn-show-embedded-sim');
  const btnFeeds = document.getElementById('btn-show-feeds-sim');
  const btnAgentic = document.getElementById('btn-show-agentic-sim');
  const btnMarketplace = document.getElementById('btn-show-marketplace-sim');
  const btnDecisions = document.getElementById('btn-show-decisions-sim');

  if (btnEmbedded) btnEmbedded.addEventListener('click', () => selectSurface('embedded'));
  if (btnFeeds) btnFeeds.addEventListener('click', () => selectSurface('feeds'));
  if (btnAgentic) btnAgentic.addEventListener('click', () => selectSurface('agentic'));
  if (btnMarketplace) btnMarketplace.addEventListener('click', () => selectSurface('marketplace'));
  if (btnDecisions) btnDecisions.addEventListener('click', () => selectSurface('decisions'));
}

function renderSimulation(surfaceId, container) {
  if (surfaceId === 'embedded') {
    renderEmbeddedSimulation(container);
  } else if (surfaceId === 'feeds') {
    renderFeedsSimulation(container);
  } else if (surfaceId === 'agentic') {
    renderAgenticSimulation(container);
  } else if (surfaceId === 'marketplace') {
    renderMarketplaceSimulation(container);
  } else if (surfaceId === 'decisions') {
    renderDecisionsSimulation(container);
  }
}

function renderEmbeddedSimulation(container) {
  const isActive = state.activation.embeddedSignalActive;
  const isDrainScenario = (state.tabletop.active && state.selectedScenario === 'drain');
  const isFraudScenario = (state.tabletop.active && state.selectedScenario === 'fraud');

  const crmAccount = isFraudScenario ? {
    id: 301,
    name: "Arthur Pendelton (Scam Target)",
    rm: "Sarah Jenkins",
    balance: "$45,000",
    branch: "Nassau County (NY)",
    riskScore: 96,
    alertTitle: "🚨 RTP Hold: Suspected Mule Destination",
    desc: `Consortium telemetry detected that Arthur Pendelton is attempting a $45,000 RTP transfer to a suspected mule account at Cymbal Bank (recently flagged for rapid money mule routing). Hold pending consensus verification.`,
    btnHtml: `<button class="action-btn" onclick="blacklistMuleDestination(301)" style="margin-top:10px; padding:6px 12px; font-size:0.7rem; width:100%; background:linear-gradient(135deg, var(--danger), #ff1e00);">Reject &amp; Blacklist Mule Account</button>`
  } : isDrainScenario ? {
    id: 201,
    name: "Charlotte Sterling (HNW)",
    rm: "E. Bernstein",
    balance: "$4,200,000",
    branch: "Nassau County (NY)",
    riskScore: 89,
    alertTitle: "🚨 Fiserv Deposit Flight Alert",
    desc: `AI models detected a high-probability flight risk vector. HNW client Charlotte Sterling is systematically routing Scheduled ACH Outflows to <strong>Fidelity Investments</strong> brokerage. Suggested action: dispatch defensive relationship CD promo rate.`,
    btnHtml: `<button class="action-btn" onclick="openRetentionOffer(201)" style="margin-top:10px; padding:6px 12px; font-size:0.7rem; width:100%; background:linear-gradient(135deg, var(--danger), #ff5000);">Trigger Mitigation Offer</button>`
  } : {
    id: 1,
    name: "Apex Logistics Corp",
    rm: "Sarah Jenkins",
    balance: "$18,400,000",
    branch: "Nassau County (NY)",
    riskScore: 92,
    alertTitle: "🚨 Fiserv Deposit Flight Alert",
    desc: `AI models detected a high-probability flight risk vector. Competitor <strong>Citibank</strong> has published a 4.85% APY matching offer. Suggested proactive action: dispatch CD ladder promo.`,
    btnHtml: `<button class="action-btn" onclick="openRetentionOffer(1)" style="margin-top:10px; padding:6px 12px; font-size:0.7rem; width:100%; background:linear-gradient(135deg, var(--danger), #ff5000);">Trigger Mitigation Offer</button>`
  };

  container.innerHTML = `
    <h3 style="font-family:'Outfit'; font-size:1.15rem; margin-bottom:16px;">Simulation: In-Workflow Insights API Injection</h3>
    <div class="crm-simulator">
      <!-- CRM Mock View -->
      <div class="crm-browser">
        <div class="crm-browser-header">
          <div class="crm-dots">
            <span class="crm-dot red"></span>
            <span class="crm-dot yellow"></span>
            <span class="crm-dot green"></span>
          </div>
          <div class="crm-url-bar">https://crm.fiserv-bank.com/accounts/detail?id=ACT-${crmAccount.id}</div>
        </div>
        <div class="crm-body">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <span style="font-weight:700; font-size:0.9rem; color:#fff;">Salesforce Financial Services Cloud Mockup</span>
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:0.7rem; color:var(--text-muted);">Signals Injected</span>
              <label class="toggle-switch" style="position:relative; display:inline-block; width:34px; height:18px;">
                <input type="checkbox" id="crm-signal-toggle" ${isActive ? 'checked' : ''} style="opacity:0; width:0; height:0;">
                <span class="slider-round" style="position:absolute; cursor:pointer; top:0; left:0; right:0; bottom:0; background-color:#333; border-radius:18px; transition:.3s; border:1px solid rgba(255,255,255,0.1);"></span>
              </label>
            </div>
          </div>

          <div class="crm-section-title">Client Information Profile</div>
          <div class="crm-grid">
            <div class="crm-field">
              <span class="crm-label">Account Name</span>
              <span class="crm-value">${crmAccount.name}</span>
            </div>
            <div class="crm-field">
              <span class="crm-label">Relationship Owner</span>
              <span class="crm-value">${crmAccount.rm}</span>
            </div>
            <div class="crm-field">
              <span class="crm-label">Total Liquid deposits</span>
              <span class="crm-value" style="color:#00f5d4;">${crmAccount.balance}</span>
            </div>
            <div class="crm-field">
              <span class="crm-label">Primary Branch Location</span>
              <span class="crm-value">${crmAccount.branch}</span>
            </div>
          </div>

          <!-- Embedded Signal Widget -->
          <div class="crm-signal-widget ${isActive ? 'injected' : ''}" id="crm-signal-widget">
            ${isActive
      ? `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                   <span style="font-weight:700; color:var(--danger); font-size:0.75rem; text-transform:uppercase; letter-spacing:0.04em;">${crmAccount.alertTitle}</span>
                   <span class="risk-tag high" style="padding:2px 8px; font-size:0.65rem;">Risk Score: ${crmAccount.riskScore}/100</span>
                 </div>
                 <p style="font-size:0.72rem; color:var(--text-muted); line-height:1.4;">
                   ${crmAccount.desc}
                 </p>
                 ${crmAccount.btnHtml}`
      : `<p style="font-size:0.72rem; color:var(--text-dark); text-align:center; padding:10px 0; font-style:italic;">
                   Fiserv Deposit Intelligence signal is currently disabled. Toggle switches above to inject real-time score indicators.
                 </p>`
            }
          </div>
        </div>
      </div>

      <!-- API Code Panel -->
      <div style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <span class="form-label" style="display:block; margin-bottom:8px; font-size:0.7rem;">Injected API Payload (gRPC/REST Endpoint JSON)</span>
          <pre id="crm-json-payload" style="background:#07080a; border:1px solid var(--card-border); border-radius:8px; padding:14px; font-family:monospace; font-size:0.7rem; color:#00f2fe; max-height:190px; overflow-y:auto; line-height:1.35; white-space:pre-wrap;"></pre>
        </div>
        <div class="glass-card" style="padding:14px; background:rgba(255,255,255,0.01); border-color:var(--card-border); font-size:0.75rem; line-height:1.4; margin-top:10px;">
          <strong>Value Proposition:</strong> Rather than forcing credit managers to check separate dashboards, score vectors are injected directly into front-ends via API, driving action at the point of decision and cutting operational friction.
        </div>
      </div>
    </div>
  `;

  // Code layout helper
  function updatePayload(active) {
    const payload = active ? {
      account_id: `ACT-${crmAccount.id}`,
      firm_name: crmAccount.name,
      flight_risk_score: crmAccount.riskScore,
      risk_class: "HIGH",
      primary_driver: isFraudScenario ? "Consortium Fraud Mule Destination Pattern" : isDrainScenario ? "Recurring ACH Bleed (Fidelity)" : "Competitor Yield Match (Citibank)",
      target_rate_match: isFraudScenario ? "RTP_BLOCK" : "4.85%",
      api_handshake_status: "SUCCESS_INJECTED",
      timestamp: new Date().toISOString()
    } : {
      account_id: `ACT-${crmAccount.id}`,
      firm_name: crmAccount.name,
      flight_risk_score: null,
      risk_class: "NOT_LOADED",
      api_handshake_status: "DISABLED",
      timestamp: new Date().toISOString()
    };
    const codeBox = document.getElementById('crm-json-payload');
    if (codeBox) codeBox.textContent = JSON.stringify(payload, null, 2);
  }

  updatePayload(isActive);

  // Toggle listener
  const toggle = document.getElementById('crm-signal-toggle');
  const widget = document.getElementById('crm-signal-widget');
  const slider = toggle.nextElementSibling;

  if (isActive) slider.style.backgroundColor = 'var(--primary)';

  toggle.addEventListener('change', (e) => {
    const checked = e.target.checked;
    state.activation.embeddedSignalActive = checked;
    updatePayload(checked);

    if (checked) {
      slider.style.backgroundColor = 'var(--primary)';
      widget.className = 'crm-signal-widget injected';
      widget.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span style="font-weight:700; color:var(--danger); font-size:0.75rem; text-transform:uppercase; letter-spacing:0.04em;">${crmAccount.alertTitle}</span>
          <span class="risk-tag high" style="padding:2px 8px; font-size:0.65rem;">Risk Score: ${crmAccount.riskScore}/100</span>
        </div>
        <p style="font-size:0.72rem; color:var(--text-muted); line-height:1.4;">
          ${crmAccount.desc}
        </p>
        ${crmAccount.btnHtml}
      `;
      showNotification("Salesforce FSC API score injection simulated successfully.", "success");
    } else {
      slider.style.backgroundColor = '#333';
      widget.className = 'crm-signal-widget';
      widget.innerHTML = `
        <p style="font-size:0.72rem; color:var(--text-dark); text-align:center; padding:10px 0; font-style:italic;">
          Fiserv Deposit Intelligence signal is currently disabled. Toggle switches above to inject real-time score indicators.
        </p>
      `;
    }

    // Tabletop checklist tracking: Step 2 completed for Scenario 3
    if (state.tabletop.active && state.selectedScenario === 'drain' && checked && !state.tabletop.step2) {
      state.tabletop.step2 = true;
      const chk = document.getElementById('chk-step-2');
      if (chk) chk.checked = true;
      showNotification("Tabletop Step 2 Complete: In-Workflow Insights verified in RM CRM.", "success");
    }

    // Tabletop checklist tracking: Step 2 completed for Scenario 4
    if (state.tabletop.active && state.selectedScenario === 'fraud' && checked && !state.tabletop.step2) {
      state.tabletop.step2 = true;
      const chk = document.getElementById('chk-step-2');
      if (chk) chk.checked = true;
      showNotification("Tabletop Step 2 Complete: Embedded Real-time RTP Scam Alert verified.", "success");
    }
  });
}

let slaInterval = null;

window.blacklistMuleDestination = function (accountId) {
  const modal = document.getElementById('fraud-triage-modal');
  if (modal) {
    modal.style.display = 'flex';
    setTimeout(() => {
      modal.style.opacity = '1';
    }, 50);
  }

  // Bind SLA compliance countdown timer decrement
  const timerLabel = document.getElementById('reg-e-sla-timer');
  let timeRemaining = 24 * 3600 - 6; // ~24 hours in seconds
  if (slaInterval) clearInterval(slaInterval);
  
  slaInterval = setInterval(() => {
    timeRemaining--;
    if (timeRemaining <= 0) {
      clearInterval(slaInterval);
      if (timerLabel) timerLabel.textContent = "00:00:00 - SLA Breached";
      return;
    }
    const hrs = Math.floor(timeRemaining / 3600).toString().padStart(2, '0');
    const mins = Math.floor((timeRemaining % 3600) / 60).toString().padStart(2, '0');
    const secs = (timeRemaining % 60).toString().padStart(2, '0');
    if (timerLabel) timerLabel.textContent = `${hrs}:${mins}:${secs}`;
  }, 1000);

  // Consortium elements
  const btnConsensus = document.getElementById('btn-request-consensus');
  const btnBlock = document.getElementById('btn-triage-block');
  const statusLabel = document.getElementById('consensus-webhook-status');

  // Reset states
  if (statusLabel) {
    statusLabel.textContent = 'WAITING_CONFIRMATION';
    statusLabel.style.color = 'var(--warning)';
  }
  if (btnConsensus) {
    btnConsensus.disabled = false;
    btnConsensus.style.opacity = '1';
    btnConsensus.style.cursor = 'pointer';
  }
  if (btnBlock) {
    btnBlock.disabled = true;
    btnBlock.style.opacity = '0.5';
    btnBlock.style.cursor = 'not-allowed';
  }

  // Consensus Verification Webhook button
  const reqHandler = () => {
    btnConsensus.disabled = true;
    btnConsensus.style.opacity = '0.5';
    btnConsensus.style.cursor = 'not-allowed';
    if (statusLabel) statusLabel.textContent = 'DISPATCHING_WEBHOOK...';

    setTimeout(() => {
      if (statusLabel) {
        statusLabel.textContent = 'MULE_CONFIRMED_BY_CYMBAL';
        statusLabel.style.color = 'var(--success)';
      }
      if (btnBlock) {
        btnBlock.disabled = false;
        btnBlock.style.opacity = '1';
        btnBlock.style.cursor = 'pointer';
      }
      showNotification("Consensus Met: Receiving Bank (Cymbal) confirmed destination mule account freeze.", "success");
    }, 1500);
  };
  btnConsensus.onclick = reqHandler;

  // Consensus Block & Refund button
  btnBlock.onclick = () => {
    clearInterval(slaInterval);
    if (modal) {
      modal.style.opacity = '0';
      setTimeout(() => {
        modal.style.display = 'none';
      }, 300);
    }

    const acc = state.flightRiskAccounts.find(a => a.id === accountId);
    if (acc) {
      acc.status = 'Mitigated';
      acc.riskScore = 5;
      acc.driver = 'Consensus Webhook Blocked';
      acc.destination = '-';
    }
    renderFlightRiskRegistry();

    showNotification("Arthur Pendelton's staged RTP payment has been refunded. Cymbal mule account frozen.", "success");

    // Tabletop checklist tracking: Step 3 completed for Scenario 4
    if (state.tabletop.active && state.selectedScenario === 'fraud' && !state.tabletop.step3) {
      state.tabletop.step3 = true;
      const chk = document.getElementById('chk-step-3');
      if (chk) chk.checked = true;
      showNotification("Tabletop Step 3 Complete: Fraud ring transfer blocked.", "success");

      setTimeout(() => {
        showNotification("🏆 Tabletop Exercise Scenario 4 successfully mitigated! Coordinated APP scam ring halted and deposits secured.", "success");
      }, 1000);
    }

    // Update CRM display widget
    const widget = document.getElementById('crm-signal-widget');
    if (widget) {
      widget.innerHTML = `<span style="color:var(--success); font-weight:700; font-size:0.75rem; padding: 10px 0; display: block;">✔ RTP Blocked &amp; Mule Account Frozen (Consensus)</span>`;
    }
  };

  // Close / Force Override pay buttons
  const btnCancel = document.getElementById('btn-triage-cancel');
  btnCancel.onclick = () => {
    clearInterval(slaInterval);
    if (modal) {
      modal.style.opacity = '0';
      setTimeout(() => {
        modal.style.display = 'none';
      }, 300);
    }
    showNotification("Warning: Transaction force-approved by override. Staged funds sent to Cymbal Bank.", "warning");
  };
};

function renderFeedsSimulation(container) {
  const isContagionScenario = (state.tabletop.active && state.selectedScenario === 'contagion');

  container.innerHTML = `
    <h3 style="font-family:'Outfit'; font-size:1.15rem; margin-bottom:16px;">
      ${isContagionScenario ? 'Simulation: Liquidity Emergency Alerts' : 'Simulation: Strategic Alerts Trigger'}
    </h3>
    <div class="bq-simulator">
      <div class="bq-console">
        <div class="bq-header">
          <span class="bq-title">Google Cloud BigQuery Console Simulator</span>
          <span class="bq-status">Connected: bq-instance-east4</span>
        </div>
        <div class="bq-main">
          <!-- Left side: SQL Editor -->
          <div class="bq-editor-section">
            <span class="form-label" style="font-size:0.7rem;">
              ${isContagionScenario ? 'Standing Social Contagion alert rules (SQL View)' : 'Standing ALCO alert rules (SQL View)'}
            </span>
            <div class="bq-sql-editor">${isContagionScenario ? `-- standing contagion script
SELECT account_id, balance, transaction_velocity 
FROM \`fiserv-bank-dw.deposit_intelligence.real_time_outflows\`
WHERE transaction_velocity > 5.0 
  AND balance_class = 'COMMERCIAL_SAVINGS'
  AND balance > 250000;` : `-- Standing alert script
SELECT account_id, balance, flight_risk_score 
FROM \`fiserv-bank-dw.deposit_intelligence.flight_risk_registry\`
WHERE flight_risk_score >= 80 
  AND balance > 10000000;`}</div>
            <div style="display:flex; gap:10px;">
              <button class="action-btn" id="btn-bq-run" style="padding:6px 14px; font-size:0.72rem; background:linear-gradient(135deg, var(--secondary), #7209b7); color:#fff;">Run SQL Query</button>
              <button class="btn-secondary" id="btn-bq-trigger-event" style="padding:6px 14px; font-size:0.72rem; border-color:rgba(255,255,255,0.15); background:${isContagionScenario ? 'linear-gradient(135deg, var(--danger), #ff1e00)' : 'transparent'}; color:${isContagionScenario ? '#fff' : 'inherit'};">
                ${isContagionScenario ? 'Fire Crisis Team Alert Webhook' : 'Simulate Stream Alert Trigger'}
              </button>
            </div>
          </div>
          <!-- Right side: DB output -->
          <div>
            <span class="form-label" style="display:block; margin-bottom:8px; font-size:0.7rem;">BQ Stream Terminal logs</span>
            <div class="bq-terminal" id="bq-terminal-log">
              <span>❯ Initialized connection...</span>
              <span>❯ Standing ALCO listener status: IDLE</span>
            </div>
          </div>
        </div>
      </div>
      <div class="glass-card" style="padding:14px; background:rgba(255,255,255,0.01); border-color:var(--card-border); font-size:0.75rem; line-height:1.4; margin-top:14px;">
        <strong>Value Proposition:</strong> Data is synchronized natively to the client's data lake, bypassing standard middleware. Standalone batch tables and streaming rows let bank data analysts run custom AI queries immediately inside BigQuery.
      </div>
    </div>
  `;

  const term = document.getElementById('bq-terminal-log');
  const runBtn = document.getElementById('btn-bq-run');
  const trgBtn = document.getElementById('btn-bq-trigger-event');

  runBtn.addEventListener('click', () => {
    runBtn.disabled = true;
    term.innerHTML += `<span style="color:#00f2fe; margin-top:4px;">❯ Running BigQuery serverless slots execution (4.2TB processed)...</span>`;
    term.scrollTop = term.scrollHeight;

    setTimeout(() => {
      if (isContagionScenario) {
        term.innerHTML += `<span style="color:#00f5d4;">✔ Found 3 tech cluster accounts under stress:</span>`;
        term.innerHTML += `<span style="color:#fff; font-family:monospace; padding-left:10px;">[Valley Tech: $22.0M, Pacific Ind: $14.5M, Sterling Tech: $18.0M]</span>`;
      } else {
        term.innerHTML += `<span style="color:#00f5d4;">✔ Found 4 depositors meeting criteria:</span>`;
        term.innerHTML += `<span style="color:#fff; font-family:monospace; padding-left:10px;">[Apex Logistics: $18.4M, Vanguard Tech: $32.1M, Summit Inv: $27.5M, Apex Res: $12.9M]</span>`;
      }
      term.innerHTML += `<span>❯ Query complete. Execution time: 135ms.</span>`;
      term.scrollTop = term.scrollHeight;
      runBtn.disabled = false;
    }, 1200);
  });

  trgBtn.addEventListener('click', () => {
    trgBtn.disabled = true;
    if (isContagionScenario) {
      term.innerHTML += `<span style="color:var(--danger); margin-top:4px;">❯ Compiling emergency liquidity crisis alert payload...</span>`;
      term.scrollTop = term.scrollHeight;

      setTimeout(() => {
        term.innerHTML += `<span style="color:#ff5000;">⚠️ [CRISIS-TRIGGER] 90-day projected runoff crosses threshold: $154.2M > $100.0M board limits!</span>`;
        term.innerHTML += `<span style="color:#ffb703;">❯ Webhook alert payload dispatched to Liquidity Response Team (emergency-crisis-team@communitybank.com).</span>`;
        term.scrollTop = term.scrollHeight;

        const payload = {
          event_id: "evt-liquidity-crisis-7702",
          timestamp: new Date().toISOString(),
          trigger: "SOCIAL_MEDIA_RUN_THRESHOLD_BREACH",
          active_run_outflows: "$142.0M",
          projected_90d_runoff: "$154.2M",
          threshold: "$100.0M",
          crisis_action_team: "emergency-crisis-team@communitybank.com",
          consortium_indexes: {
            deposit_flow_index: "-1.2%",
            regional_stress_index: "42"
          },
          severity: "CRITICAL_RED"
        };

        term.innerHTML += `<span style="color:#00f2fe; font-size:0.62rem; background:rgba(0,0,0,0.5); padding:8px; border-radius:6px; border:1px solid rgba(0,242,254,0.1); display:block; white-space:pre; margin-top:4px;">${JSON.stringify(payload, null, 2)}</span>`;
        term.scrollTop = term.scrollHeight;

        showNotification("Liquidity Crisis alert webhook dispatched successfully.", "warning");
        trgBtn.disabled = false;

        // Tabletop checklist tracking: Step 3 completed for Scenario 2
        if (state.tabletop.active && state.selectedScenario === 'contagion' && !state.tabletop.step3) {
          state.tabletop.step3 = true;
          const chk = document.getElementById('chk-step-3');
          if (chk) chk.checked = true;
          showNotification("Tabletop Step 3 Complete: Crisis team webhook alert dispatched.", "success");

          setTimeout(() => {
            showNotification("🏆 Tabletop Exercise Scenario 2 successfully mitigated! Social panic contained, concentration verified, and emergency liquidity buffers activated.", "success");
          }, 1000);
        }
      }, 1000);
    } else {
      term.innerHTML += `<span style="color:var(--danger); margin-top:4px;">❯ Pushing test live transaction stream row ($18.5M transfer CRE Cohort)...</span>`;
      term.scrollTop = term.scrollHeight;

      setTimeout(() => {
        term.innerHTML += `<span style="color:#ffb703;">⚠️ [ALCO-TRIGGER] Forecasted 30d Runoff limit breached: $142.8M > $100M threshold!</span>`;
        term.innerHTML += `<span style="color:#ffb703;">❯ Webhook alert payload compiled and dispatched to Slack channel #alco-alerts.</span>`;
        term.scrollTop = term.scrollHeight;

        const payload = {
          event_id: "evt-bq-trg-7719",
          timestamp: new Date().toISOString(),
          trigger: "ALCO_RUNOFF_THRESHOLD_BREACH",
          current_projected_runoff: "$142.8M",
          threshold: "$100.0M",
          severity: "CRITICAL"
        };

        term.innerHTML += `<span style="color:#00f2fe; font-size:0.62rem; background:rgba(0,0,0,0.5); padding:8px; border-radius:6px; border:1px solid rgba(0,242,254,0.1); display:block; white-space:pre; margin-top:4px;">${JSON.stringify(payload, null, 2)}</span>`;
        term.scrollTop = term.scrollHeight;

        showNotification("BigQuery ALCO Alert Stream trigger dispatched.", "warning");
        trgBtn.disabled = false;
      }, 1000);
    }
  });
}

function renderAgenticSimulation(container) {
  container.innerHTML = `
    <h3 style="font-family:'Outfit'; font-size:1.15rem; margin-bottom:16px;">Simulation: Conversational Analytics</h3>
    <div style="display:grid; grid-template-columns:1.8fr 1.2fr; gap:24px;">
      <div style="display:flex; flex-direction:column; gap:16px;">
        <p style="font-size:0.82rem; color:var(--text-muted); line-height:1.5;">
          The Conversational Analytics mode enables banking executives to query database networks in natural language.
          These queries are routed through a <strong>Looker Semantic Layer</strong> which governs database dimensions and translates queries into deterministic SQL, eliminating LLM hallucinations.
        </p>
        <div class="glass-card" style="padding:16px; background:rgba(255,183,3,0.03); border:1px dashed rgba(255,183,3,0.25);">
          <span style="color:var(--warning); font-weight:700; font-size:0.75rem; text-transform:uppercase; letter-spacing:0.04em; display:block; margin-bottom:6px;">How to test it:</span>
          <ol style="padding-left:16px; font-size:0.76rem; color:var(--text-muted); display:flex; flex-direction:column; gap:4px;">
            <li>Click the button below to launch the Deposit Intelligence Agent drawer on the right.</li>
            <li>Select the preset query pill in the drawer.</li>
            <li>Observe how the system maps the query step-by-step to dimensions and runs structured queries.</li>
          </ol>
        </div>
        <button class="action-btn" id="btn-trigger-Agent-from-sim" style="width:fit-content; background:linear-gradient(135deg, var(--warning), #ff5000); color:var(--bg-main); font-weight:700;">Launch Agent Assistant</button>
      </div>
      <div class="glass-card" style="padding:16px; background:rgba(255,255,255,0.01); border-color:var(--card-border); font-size:0.75rem; line-height:1.45; display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <strong>Deterministic Guarantee:</strong> By using Looker LookML models as an intermediary semantic layer, the LLM cannot fabricate metrics or perform arbitrary aggregations. The system guarantees that natural language queries map to exact banking definitions.
        </div>
        <div style="margin-top:12px; font-family:monospace; font-size:0.65rem; color:var(--text-muted); border-top:1px dashed rgba(255,255,255,0.05); padding-top:10px;">
          NLP Query ➔ LookML Dictionary ➔ Standard BigQuery SQL
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-trigger-Agent-from-sim').addEventListener('click', () => {
    const agentBtn = document.getElementById('btn-open-Agent');
    if (agentBtn) agentBtn.click();
  });
}

function renderMarketplaceSimulation(container) {
  const isAvenue = state.activation.marketplaceSubscribed.avenue;
  const isRetention = state.activation.marketplaceSubscribed.retentionbot;
  const isAlco = state.activation.marketplaceSubscribed.alco;

  container.innerHTML = `
    <h3 style="font-family:'Outfit'; font-size:1.15rem; margin-bottom:16px;">Simulation: Ecosystem Extensions</h3>
    <div style="margin-bottom:20px;">
      <p style="font-size:0.82rem; color:var(--text-muted); line-height:1.5; margin-bottom:14px;">
        Banks grow their capabilities with Ecosystem Extensions without internal IT effort. Third-party developers license secure Deposit Intelligence APIs to offer value-add workflows, expanding your toolkit dynamically.
      </p>
      
      <div class="partner-grid">
        <!-- Partner Card 1 -->
        <div class="partner-card" id="partner-card-avenue">
          <div class="partner-info">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="partner-title">Avenue Yield Optimizer</span>
              <span class="partner-rev">20% Rev Share</span>
            </div>
            <p class="partner-desc">Automated sweep account routing for high-net-worth commercial balances to optimize yield retention.</p>
          </div>
          <div class="partner-actions">
            ${isAvenue
      ? `<button class="btn-secondary" onclick="togglePartnerSubscription('avenue')" style="width:100%; padding:6px 12px; font-size:0.7rem; color:var(--success); border-color:var(--success);">Licensed &amp; Active</button>`
      : `<button class="action-btn" onclick="togglePartnerSubscription('avenue')" style="width:100%; padding:6px 12px; font-size:0.7rem; background:linear-gradient(135deg, var(--success), #00b4d8);">License API Key</button>`
    }
          </div>
        </div>

        <!-- Partner Card 2 -->
        <div class="partner-card" id="partner-card-retention">
          <div class="partner-info">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="partner-title">RetentionBot (by CohortAI)</span>
              <span class="partner-rev">15% Rev Share</span>
            </div>
            <p class="partner-desc">Automated outreach campaign engine triggered instantly when account flight risk score crosses 75.</p>
          </div>
          <div class="partner-actions">
            ${isRetention
      ? `<button class="btn-secondary" onclick="togglePartnerSubscription('retentionbot')" style="width:100%; padding:6px 12px; font-size:0.7rem; color:var(--success); border-color:var(--success);">Licensed &amp; Active</button>`
      : `<button class="action-btn" onclick="togglePartnerSubscription('retentionbot')" style="width:100%; padding:6px 12px; font-size:0.7rem; background:linear-gradient(135deg, var(--success), #00b4d8);">License API Key</button>`
    }
          </div>
        </div>

        <!-- Partner Card 3 -->
        <div class="partner-card" id="partner-card-alco">
          <div class="partner-info">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="partner-title">ALCO Sync (by QuantFin)</span>
              <span class="partner-rev">25% Rev Share</span>
            </div>
            <p class="partner-desc">Asset/liability dashboard syncing risk metrics to internal bank systems for automated balance sheet forecasting.</p>
          </div>
          <div class="partner-actions">
            ${isAlco
      ? `<button class="btn-secondary" onclick="togglePartnerSubscription('alco')" style="width:100%; padding:6px 12px; font-size:0.7rem; color:var(--success); border-color:var(--success);">Licensed &amp; Active</button>`
      : `<button class="action-btn" onclick="togglePartnerSubscription('alco')" style="width:100%; padding:6px 12px; font-size:0.7rem; background:linear-gradient(135deg, var(--success), #00b4d8);">License API Key</button>`
    }
          </div>
        </div>
      </div>
    </div>

    <!-- Active License Key & Logs Area -->
    <div id="partner-logs-area" style="display:${(isAvenue || isRetention || isAlco) ? 'block' : 'none'}; margin-top:16px;">
      <span class="form-label" style="display:block; margin-bottom:8px; font-size:0.7rem;">Active Partner integration live API logs</span>
      <div class="bq-terminal" id="partner-terminal-logs" style="height:120px; font-size:0.65rem;">
        <span>❯ Active licensed developer key(s) verified...</span>
        <span>❯ Gateway listening for incoming webhook events...</span>
      </div>
    </div>
  `;
}

window.togglePartnerSubscription = function (partnerKey) {
  const current = state.activation.marketplaceSubscribed[partnerKey];
  state.activation.marketplaceSubscribed[partnerKey] = !current;

  const partnerNames = {
    avenue: "Avenue Yield Optimizer",
    retentionbot: "RetentionBot",
    alco: "ALCO Sync"
  };
  const name = partnerNames[partnerKey];
  if (!current) {
    showNotification(`Subscribed to third-party api '${name}'. Access Token key generated.`, 'success');
  } else {
    showNotification(`Revoked license key for '${name}'. API access disabled.`, 'info');
  }

  const container = document.getElementById('sim-content-placeholder');
  if (container) {
    renderMarketplaceSimulation(container);

    const active = state.activation.marketplaceSubscribed.avenue ||
      state.activation.marketplaceSubscribed.retentionbot ||
      state.activation.marketplaceSubscribed.alco;

    if (active) {
      const logs = document.getElementById('partner-terminal-logs');
      if (logs) {
        if (state.activation.marketplaceSubscribed.avenue) {
          logs.innerHTML += `<span style="color:var(--success);">[GET] /api/v1/flight_risk_registry?limit=10 ➔ 200 OK (Key: fs_partner_ave_98...)</span>`;
        }
        if (state.activation.marketplaceSubscribed.retentionbot) {
          logs.innerHTML += `<span style="color:var(--success);">[POST] /api/v1/webhooks/triggers ➔ 201 Created (RetentionBot Campaign Initiated)</span>`;
        }
        if (state.activation.marketplaceSubscribed.alco) {
          logs.innerHTML += `<span style="color:var(--success);">[GET] /api/v1/runoff_forecast?months=12 ➔ 200 OK (QuantFin client connected)</span>`;
        }
        logs.scrollTop = logs.scrollHeight;
      }
    }
  }
};

function renderDecisionsSimulation(container) {
  const isNassauApproved = state.activation.decisionsApproved.nassau;
  const isCd80Approved = state.activation.decisionsApproved.cd80;

  container.innerHTML = `
    <h3 style="font-family:'Outfit'; font-size:1.15rem; margin-bottom:16px;">Simulation: Augmented Execution Maker/Checker Approval Queue</h3>
    <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:16px; line-height:1.5;">
      Workflows stage autonomous optimization recommendations for augmented execution requiring human compliance Checker sign-off. Compliance and finance executives must authorize tuned rates before core database write-back.
    </p>

    <div class="decision-queue">
      <!-- Item 1: CRE Repricing -->
      <div class="decision-item">
        <div class="decision-meta">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="decision-title">Nassau CRE Repricing Scenario (12-Mo Defensive matching)</span>
            <span class="decision-status-tag ${isNassauApproved ? 'approved' : 'staged'}" id="nassau-status-badge">
              ${isNassauApproved ? 'Approved &amp; Pushed' : 'Staged (Needs Checker Review)'}
            </span>
          </div>
          <span class="decision-sub">Maker: E. Bernstein (CTO) | Targets: 14 CRE cohort accounts ($280.0M balances) | Proposed Yield: 4.85% APY</span>
        </div>
        <div class="decision-actions" id="nassau-actions-box">
          ${isNassauApproved
      ? `<span style="color:var(--success); font-weight:700; font-size:0.75rem;">Published to Core ledger ✔</span>`
      : `<button class="decision-btn-deny" onclick="denyDecision('nassau')">Reject</button>
               <button class="action-btn" onclick="approveDecision('nassau')" style="padding:6px 12px; font-size:0.72rem; background:linear-gradient(135deg, var(--success), #00b4d8);">Checker Approve</button>`
    }
        </div>
      </div>

      <!-- Item 2: HNW CD Ladder Promo -->
      <div class="decision-item">
        <div class="decision-meta">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="decision-title">6-Month Promotional CD repricing ladder (Flight Risk > 80)</span>
            <span class="decision-status-tag ${isCd80Approved ? 'approved' : 'staged'}" id="cd80-status-badge">
              ${isCd80Approved ? 'Approved &amp; Pushed' : 'Staged (Needs Checker Review)'}
            </span>
          </div>
          <span class="decision-sub">Maker: System Algorithmic Engine | Targets: 84 accounts ($684.2M balances) | Proposed APY Increase: +35bps</span>
        </div>
        <div class="decision-actions" id="cd80-actions-box">
          ${isCd80Approved
      ? `<span style="color:var(--success); font-weight:700; font-size:0.75rem;">Published to Core ledger ✔</span>`
      : `<button class="decision-btn-deny" onclick="denyDecision('cd80')">Reject</button>
               <button class="action-btn" onclick="approveDecision('cd80')" style="padding:6px 12px; font-size:0.72rem; background:linear-gradient(135deg, var(--success), #00b4d8);">Checker Approve</button>`
    }
        </div>
      </div>
    </div>

    <!-- API Write-back Output -->
    <div id="decisions-write-back-log" style="display:${(isNassauApproved || isCd80Approved) ? 'block' : 'none'}; margin-top:16px;">
      <span class="form-label" style="display:block; margin-bottom:8px; font-size:0.7rem;">Ledger Writeback Transactions API response</span>
      <pre id="decisions-terminal-json" style="background:#07080a; border:1px solid var(--card-border); border-radius:8px; padding:12px; font-family:monospace; font-size:0.68rem; color:#00f2fe; max-height:140px; overflow-y:auto; line-height:1.35; white-space:pre-wrap;"></pre>
    </div>
  `;

  if (isNassauApproved || isCd80Approved) {
    updateDecisionsPayload();
  }
}

window.approveDecision = function (key) {
  state.activation.decisionsApproved[key] = true;

  if (key === 'nassau') {
    state.flightRiskAccounts.forEach(acc => {
      if (acc.id >= 101 && acc.id <= 114) {
        acc.status = 'Mitigated';
        acc.riskScore = 23;
        acc.driver = `Defensive CD Exception Applied (4.85% APY)`;
        acc.destination = '-';
      }
    });
    renderFlightRiskRegistry();
    showNotification("Maker/Checker writeback approved. Nassau CRE rates published successfully to Core ledger.", "success");
  } else if (key === 'cd80') {
    showNotification("Maker/Checker writeback approved. 6-Month Promo CD rules published to core engine.", "success");
  }

  const container = document.getElementById('sim-content-placeholder');
  if (container) {
    renderDecisionsSimulation(container);
  }

  // Tabletop checklist tracking: Step 3 completed
  if (state.tabletop.active && key === 'nassau' && !state.tabletop.step3) {
    state.tabletop.step3 = true;
    const chk = document.getElementById('chk-step-3');
    if (chk) chk.checked = true;
    showNotification("Tabletop Step 3 Complete: Exceptions authorized to Core ledger.", "success");

    setTimeout(() => {
      showNotification("🏆 Tabletop Exercise Scenario 1 successfully mitigated! Balance runoff stopped and NIM impact minimized.", "success");
    }, 1000);
  }
};

window.denyDecision = function (key) {
  showNotification(`Optimization proposal for '${key === 'nassau' ? 'Nassau CRE' : 'HNW CD Ladder'}' rejected and archived.`, 'warning');
  state.activation.decisionsApproved[key] = false;

  const container = document.getElementById('sim-content-placeholder');
  if (container) {
    renderDecisionsSimulation(container);
  }
};

function updateDecisionsPayload() {
  const writeBackObj = {
    core_ledger_handshake: "OK",
    api_endpoint: "https://ledger-core.fiserv-bank.com/api/v2/pricing/writeback",
    checker_authorizations: [],
    timestamp: new Date().toISOString()
  };

  if (state.activation.decisionsApproved.nassau) {
    writeBackObj.checker_authorizations.push({
      item_id: "DEC-CRE-NAS-01",
      authorized_by: "E. Bernstein (CTO) as Checker",
      exception_rate: "4.85%",
      impact_accounts_count: 14,
      ledger_write_status: "SUCCESS_COMMITTED"
    });
  }

  if (state.activation.decisionsApproved.cd80) {
    writeBackObj.checker_authorizations.push({
      item_id: "DEC-HNW-CD-02",
      authorized_by: "System Admin Checker override",
      exception_rate: "+35bps",
      impact_accounts_count: 84,
      ledger_write_status: "SUCCESS_COMMITTED"
    });
  }

  const box = document.getElementById('decisions-terminal-json');
  if (box) {
    box.textContent = JSON.stringify(writeBackObj, null, 2);
  }
}
