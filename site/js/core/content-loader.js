export async function loadAppData(basePath = './data') {
  const fetchJson = async file => {
    const res = await fetch(`${basePath}/${file}`);
    if (!res.ok) throw new Error(`無法載入靜態資料 ${file} (HTTP ${res.status})`);
    return res.json();
  };

  const [wealthData, legalSources, caseA, caseB] = await Promise.all([
    fetchJson('wealth-distribution.json'),
    fetchJson('legal-sources.json'),
    fetchJson('case-a-taipei-retiree.json'),
    fetchJson('case-b-sme-owner.json')
  ]);

  return {
    wealthData,
    legalSources,
    cases: {
      [caseA.id]: caseA,
      [caseB.id]: caseB
    },
    caseOrder: [caseA.id, caseB.id]
  };
}
