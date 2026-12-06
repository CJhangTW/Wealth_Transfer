import { ICONS } from '../ui/icons.js';

const COLOR_MAP = {
  gold: '#8C6A14',
  navy: '#1E3A5F',
  danger: '#B91C1C'
};

export function renderMarketBand({ cardsEl, chartEl, wealthData, cases, caseOrder, activeCaseId, onSelectCase, onLaunchCase }) {
  cardsEl.innerHTML = caseOrder
    .map(id => {
      const item = cases[id];
      const active = item.id === activeCaseId;
      return `
        <article class="result-card ${active ? 'active' : ''}" data-pick="${item.id}">
          <div class="result-amount">
            <div class="big num">${item.amountLabel}</div>
            <span class="tag">${item.tagLabel}</span>
          </div>
          <div class="result-body">
            <h3>${item.title}</h3>
            <p>${item.familyDesc}</p>
            <button class="btn ${active ? 'btn-gold' : 'btn-outline'} btn-sm" data-launch="${item.id}">
              ${active ? '目前選定案例・前往流程' : '切換為此案例體驗'}
              ${ICONS.arrowRight}
            </button>
          </div>
        </article>
      `;
    })
    .join('');

  cardsEl.querySelectorAll('[data-pick]').forEach(el => {
    el.onclick = () => onSelectCase(el.dataset.pick);
  });
  cardsEl.querySelectorAll('[data-launch]').forEach(el => {
    el.onclick = e => {
      e.stopPropagation();
      onLaunchCase(el.dataset.launch);
    };
  });

  const deciles = wealthData.deciles;
  const maxWan = 10500;
  const w = 720;
  const h = 232;
  const padL = 52;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const yOf = wan => padT + innerH - (Math.min(wan, maxWan) / maxWan) * innerH;
  const xOf = idx => padL + (idx / (deciles.length - 1)) * (innerW * 0.76);
  const pts = deciles.map((d, i) => `${xOf(i)},${yOf(d.netWorthWan)}`).join(' ');

  const caseAx = padL + innerW * 0.86;
  const caseBx = padL + innerW * 0.95;

  chartEl.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;" role="img" aria-label="台灣家庭財富分布圖">
      ${wealthData.thresholds
        .map(t => {
          const color = COLOR_MAP[t.colorToken] || '#1E3A5F';
          return `
            <line x1="${padL}" y1="${yOf(t.amountWan)}" x2="${w - padR}" y2="${yOf(t.amountWan)}" stroke="${color}" stroke-dasharray="5 4" stroke-width="1.3" opacity="0.85"/>
            <text x="${padL + 6}" y="${yOf(t.amountWan) - 6}" font-size="11" font-weight="700" fill="${color}">${t.label}</text>
          `;
        })
        .join('')}
      <polyline fill="none" stroke="#1E3A5F" stroke-width="2.5" points="${pts}"/>
      ${deciles
        .map(
          (d, i) => `
        <circle cx="${xOf(i)}" cy="${yOf(d.netWorthWan)}" r="4" fill="#1E3A5F"/>
        <text x="${xOf(i)}" y="${h - 10}" text-anchor="middle" font-size="10.5" fill="#55657A">${d.label.split(' ')[0]}</text>
      `
        )
        .join('')}
      <circle cx="${caseAx}" cy="${yOf(6800)}" r="${activeCaseId === 'case-a-taipei-retiree' ? 8.5 : 6}" fill="${activeCaseId === 'case-a-taipei-retiree' ? '#C8A23E' : '#94A3B8'}" stroke="#152A47" stroke-width="2"/>
      <text x="${caseAx}" y="${yOf(6800) - 13}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#152A47">案例 A（6,800 萬）</text>
      <circle cx="${caseBx}" cy="${yOf(9800)}" r="${activeCaseId === 'case-b-sme-owner' ? 8.5 : 6}" fill="${activeCaseId === 'case-b-sme-owner' ? '#C8A23E' : '#94A3B8'}" stroke="#152A47" stroke-width="2"/>
      <text x="${caseBx - 12}" y="${yOf(9800) - 11}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#152A47">案例 B（9,800 萬）</text>
    </svg>
  `;
}
