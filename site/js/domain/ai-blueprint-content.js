export const STAGE_AI_DEEPDIVES = Object.freeze({
  collect: Object.freeze({
    stageKey: 'collect',
    kicker: 'STAGE 1｜文件蒐集、原件數位化與雙向核對',
    title: '從 2～3 週人工翻找抄表，升級為地端 OCR／VLM 結構化把關',
    summary:
      '傳統流程卡在「客戶提供的是地政謄本、保單 PDF、網銀截圖等非結構化原件」，人工逐欄抄進試算表極易出錯。本階段先以四天 MVP 建齊資料契約與缺件壓力測試主體，再往企業落地補齊周邊文件 AI。',
    mvpLabel: '4 天 MVP 已完成主體骨架',
    mvpItems: Object.freeze([
      '標準化 5 大類台灣實務文件清單與線上調閱管道（集保 e 手掌握、保險存摺、地政電子謄本），壓縮準備期。',
      '全文件皆可反選為「未繳交」，即時連動階段 2 估價表、缺件盲區與階段 3 雙軌試算誤差。',
      '區分金額類與非金額類（戶籍謄本、分配意願書）之真實法稅缺件影響。'
    ]),
    enterpriseLabel: '企業落地周邊 AI 補強（原件全程留地端）',
    enterpriseItems: Object.freeze([
      Object.freeze({
        title: 'PDF 轉出與 OCR 結構化抽取',
        layer: '地端 OCR・文件解析',
        detail: '自動讀懂地政謄本（標示部／他項權利部）、保單首頁與未上市公司資產負債表，產出結構化欄位草稿。'
      }),
      Object.freeze({
        title: '地端 VLM ＋ OCR「原始文件對照手動填報」雙向核對',
        layer: '地端 VLM 驗證',
        detail: '交叉比對原始文件影本與人工填報數值，主動抓出少打一個零、市價與公告現值填反或持股比例誤植，杜絕後續引用錯資料。'
      }),
      Object.freeze({
        title: '跨文件主動缺件反推與口述訪談結構化',
        layer: '地端 VLM・ASR',
        detail: '讀到謄本他項權利部載有抵押權即自動追補銀行貸款證明；並可將長輩 20 分鐘訪談錄音轉為初始分配意願表。'
      })
    ]),
    targetGovernanceTab: 'roadmap'
  }),
  audit: Object.freeze({
    stageKey: 'audit',
    kicker: 'STAGE 2｜機敏資料保護、法規核對與跨文件 AI 初判',
    title: '原件地端脫敏不出境 × 法規前沿篩選 × 去識別化跨文件推理',
    summary:
      '法規不是靜態文字、傳統爬蟲抓回來的也只是純數據。我們將敏感個資留在確定性閘道與地端環境，把「法規異動語意篩選」與「去識別化後的風險初判」交給最適合的前沿模型。',
    mvpLabel: '4 天 MVP 已完成主體骨架',
    mvpItems: Object.freeze([
      '前後端共用確定性 PII 預脫敏閘道（含現場實測盒）與 CI 發布阻擋，嚴禁未遮罩身分證、手機與帳號外流。',
      '建立 13 條台灣 115 年官方 `.gov.tw` 單一法源真值庫，全結論直連全國法規資料庫原文。',
      '階段 2 紅旗隨家庭參數與缺件即時重算，並自動標示「缺件盲區」與資深顧問 HITL 覆核紀錄。'
    ]),
    enterpriseLabel: '企業落地周邊 AI 補強（安全分層演進）',
    enterpriseItems: Object.freeze([
      Object.freeze({
        title: '地端語意型個資二次遮罩',
        layer: '地端模型＋確定性閘道',
        detail: '在正則遮罩固定證號／帳號之外，以地端模型補抓完整門牌地址、人名與公司全稱，確保敏感原件絕不出境。'
      }),
      Object.freeze({
        title: '法規資料庫定期掃描＋前沿模型語意篩選',
        layer: '排程爬蟲＋雲端前沿模型',
        detail: '傳統爬蟲僅取得原始網頁數據、不知業務用途；透過前沿模型從大量公報中精準挑出影響家族傳承的修法與實質課稅函釋，產出法源庫更新提案交專家簽核。'
      }),
      Object.freeze({
        title: '去識別化跨文件綜合風險初判',
        layer: 'AWS Bedrock Private VPC',
        detail: '因資料已完成去識別化，可安心調用雲端前沿模型串聯多份文件特徵（如高齡＋躉繳＋低保障槓桿），產出可溯源的紅旗初判。'
      })
    ]),
    targetGovernanceTab: 'roadmap'
  }),
  sandbox: Object.freeze({
    stageKey: 'sandbox',
    kicker: 'STAGE 3｜確定性精算引擎、前沿處置判讀與專家派工',
    title: '確定性程式鎖死零算稅幻覺，去識別化前沿模型放大顧問判斷效率',
    summary:
      '遺產稅級距與特留分絕不能讓 LLM 心算；但算完法規與數字之後的「整體處置策略分析、家族溝通翻譯與跨專業排程」，正是去識別化後交給雲端前沿模型最能替顧問省時的環節。',
    mvpLabel: '4 天 MVP 已完成主體骨架',
    mvpItems: Object.freeze([
      '民國 115 年純函數確定性算稅引擎（10%/15%/20% 累進、§1030-1、分年贈與上限），通過 35 項自動化與瀏覽器即時驗算。',
      '支援跨階段家庭結構調整（子女 0–5 人、有無配偶、配偶婚後財產）與聯動 100% 特留分滑桿，原地局部更新不失焦。',
      '依策略與特留分紅綠燈動態產生合作律師、會計師、公司法務與地政士派工清單。'
    ]),
    enterpriseLabel: '企業落地周邊 AI 補強（顧問決策與閉環）',
    enterpriseItems: Object.freeze([
      Object.freeze({
        title: '去識別化前沿模型整體處置分析與說帖生成',
        layer: '雲端前沿模型（Private VPC）',
        detail: '核對完法規與確定性試算結果後，因已去除識別資訊，直接由前沿模型產出多套處置權衡、白話家族溝通草稿與執業專家交辦單，大幅節省顧問前期判讀時間。'
      }),
      Object.freeze({
        title: '資深顧問人工覆核與執業系統串接',
        layer: 'HITL＋事務所派工整合',
        detail: '內部資深顧問聚焦婚前財產舉證、舊保單解約折損等實務灰區把關，正式遺囑與稅務申報無縫派單予合作律師與會計師。'
      }),
      Object.freeze({
        title: '年度資產淨值與法規漂移自動複檢',
        layer: '持續監測閉環',
        detail: '每年公告現值調整、企業未分配盈餘累積（防範自然跨入 15% 級距）或家庭成員變動時，自動重跑試算提醒回訪。'
      })
    ]),
    targetGovernanceTab: 'roadmap'
  })
});

export const WORKFLOW_COMPARISON_ROWS = Object.freeze([
  Object.freeze({
    stepCode: 'a',
    stepTitle: '蒐集文件與數位化',
    traditional: '客戶翻找 7～8 類紙本與網銀截圖，顧問肉眼判讀再逐筆手打進 Excel（耗時 2～3 週）。',
    aiEnabled: '線上調閱指引搭配 PDF 轉出、OCR 結構化抽取與跨文件缺件反推，將冷啟動準備期壓縮至 1～2 天。',
    techLayers: Object.freeze([
      Object.freeze({ label: '地端 OCR・解析', tone: 'local' }),
      Object.freeze({ label: 'MVP 已含調閱指引', tone: 'deterministic' })
    ])
  }),
  Object.freeze({
    stepCode: 'b',
    stepTitle: '去機敏資料與填報核對',
    traditional: '人工塗黑或僅靠基本規則遮罩；手動抄表缺乏複核，易填錯數字或把市價與公告現值填反。',
    aiEnabled: '地端 VLM＋OCR 針對「原始文件對照手動填報」雙向查核防誤，並以確定性 PII 閘道＋地端語意遮罩確保原件不出境。',
    techLayers: Object.freeze([
      Object.freeze({ label: '確定性 PII 閘道', tone: 'deterministic' }),
      Object.freeze({ label: '地端 VLM 驗表', tone: 'local' })
    ])
  }),
  Object.freeze({
    stepCode: 'c',
    stepTitle: '法規核對與真值庫更新',
    traditional: '法務／會計師人工定期翻公報再請工程師改程式；傳統爬蟲僅取得純數據，無法判斷業務用途。',
    aiEnabled: '排程爬蟲定期掃描全國法規資料庫與財政部公告，由前沿模型語意挑出應納入判斷的新法規／函釋，經專家簽核更新單一真值庫。',
    techLayers: Object.freeze([
      Object.freeze({ label: '單一 .gov.tw 真值庫', tone: 'deterministic' }),
      Object.freeze({ label: '雲端前沿篩選', tone: 'frontier' })
    ])
  }),
  Object.freeze({
    stepCode: 'd',
    stepTitle: '算稅檢驗與處置判斷',
    traditional: '純程式僅產出冰冷稅額表，全靠資深顧問從頭交叉判讀風險、擬定方案與撰寫溝通說帖，工時極長。',
    aiEnabled: '確定性引擎零幻覺算準稅額與特留分；因資料已去識別化，交由雲端前沿模型優先產出處置分析與派工草稿，資深顧問聚焦關鍵 HITL 把關。',
    techLayers: Object.freeze([
      Object.freeze({ label: '確定性零幻覺算稅', tone: 'deterministic' }),
      Object.freeze({ label: '脫敏前沿初判', tone: 'frontier' })
    ])
  })
]);

export const ENTERPRISE_ROADMAP_STEPS = Object.freeze([
  Object.freeze({
    phase: 'STEP 01｜4 天 MVP 主體',
    statusBadge: '目前已實作驗證',
    statusTone: 'ok',
    title: '完成核心資料契約、確定性引擎與互動骨架',
    subtitle: '先打通端到端可驗證的主幹，杜絕算稅幻覺與個資外洩風險',
    bullets: Object.freeze([
      '四階段個案留痕資料契約與 CI 自動化 PII／.gov.tw 發布阻擋門檻',
      '民國 115 年確定性遺產稅、§1030-1、動態家庭參數與聯動 100% 特留分引擎',
      '全文件缺件壓力測試、階段 2 動態紅旗盲區與純靜態 Cloudflare Pages 正式部署'
    ])
  }),
  Object.freeze({
    phase: 'STEP 02｜周邊 AI 補強（Phase 1）',
    statusBadge: '企業落地第一期',
    statusTone: 'gold',
    title: '補齊地端 OCR／VLM 雙向驗表與私雲前沿初判',
    subtitle: '讓真實紙本／PDF 原件安全入庫，並加速顧問前期分析產出',
    bullets: Object.freeze([
      '導入 PDF 轉出、OCR 與地端 VLM 比對「原始文件與手動填報」，防範錯引資料與漏看抵押權',
      '補齊地端語意個資二次遮罩與長輩口述訪談（ASR）轉結構化意願草稿',
      '去識別化後串接 AWS Bedrock Private VPC 前沿模型，自動產出整體處置判讀與白話家族說帖'
    ])
  }),
  Object.freeze({
    phase: 'STEP 03｜法規保鮮與系統閉環（Phase 2）',
    statusBadge: '企業落地第二期',
    statusTone: 'navy',
    title: '法規前沿篩選自動化與跨事務所執業閉環',
    subtitle: '從單次專案升級為可長期維運的企業級傳承作業平台',
    bullets: Object.freeze([
      '建立全國法規資料庫與財政部公告排程爬蟲，由前沿模型篩選應納入判斷的新法規與函釋供專家簽核',
      '串接合作執業律師與會計師事務所派工系統，追蹤遺囑公證、閉鎖性公司修章與稅務申報進度',
      '導入年度公告現值與企業財報淨值漂移監測，在資產自然跨入 15% 級距前主動預警回訪'
    ])
  })
]);

export const ROLE_BOUNDARY_CARDS = Object.freeze([
  Object.freeze({
    iconKey: 'cpu',
    title: '預脫敏閘道與 AI 代理',
    subtitle: '本機預脫敏・商轉 AWS Bedrock VPC',
    description:
      '先以確定性程式遮罩身分證與帳號，再由 AI 抽取欄位與索引法條（商轉採金融級零留存私有通道），絕不憑空捏造稅額。'
  }),
  Object.freeze({
    iconKey: 'shield',
    title: '內部資深資產顧問',
    subtitle: 'Family PM 中立總架構師',
    description:
      '人工覆核 AI 紅旗（Human-in-the-Loop），引導家族溝通與方案取捨，並負責統籌各專業專家之執行順序。'
  }),
  Object.freeze({
    iconKey: 'layers',
    title: '合作執業律師',
    subtitle: '遺囑・特留分・閉鎖性公司',
    description:
      '承接藍圖負責撰擬公證遺囑、家族股權信託契約、閉鎖性公司章程修訂與意定監護等具法律效力文件。'
  }),
  Object.freeze({
    iconKey: 'file',
    title: '合作執業會計師／地政士',
    subtitle: '稅務申報・淨值估值・過戶',
    description:
      '核算婚前財產舉證、未上市股權淨值、剩餘財產差額分配及遺產贈與稅正式申報與不動產登記作業。'
  })
]);

const VALID_GOVERNANCE_TABS = new Set(['comparison', 'roadmap', 'roles']);

export function getStageAiDeepDive(stageKey) {
  if (!stageKey || typeof stageKey !== 'string') return null;
  return STAGE_AI_DEEPDIVES[stageKey] || null;
}

export function normalizeGovernanceTab(tabKey) {
  return VALID_GOVERNANCE_TABS.has(tabKey) ? tabKey : 'comparison';
}
