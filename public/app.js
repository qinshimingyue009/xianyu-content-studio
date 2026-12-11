(() => {
  'use strict';

  const STORAGE_KEY = 'xianyu-content-studio-v1';
  const DIRECT_KEY_STORAGE = 'xianyu-content-studio-api-key';
  const DIRECT_MODEL_STORAGE = 'xianyu-content-studio-api-model';
  const DIRECT_ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/images/generations';
  const DEFAULT_MODEL = 'doubao-seedream-5-0-flash-260915';
  const SAMPLE_MAIN = window.__XIANYU_SAMPLE_MAIN__ || 'assets/samples/xianyu-main.jpg';
  const DEFAULT_STATE = {
    styleId: 'minimal_healing_metaphor_comic',
    title: '当你开始享受冲突',
    subtitle: '100个人际关系困境的清醒答案',
    count: '100篇',
    pages: '175页',
    price: '9.90',
    format: 'PDF',
    benefitsText: [
      '看懂关系和职场里的试探与边界',
      '停止反复自证与情绪内耗',
      '在冲突中保护自己，而不是讨好',
    ].join('\n'),
    audienceText: [
      '总被人拿捏，不会回怼',
      '一发生冲突就反复复盘',
      '想提升边界感与表达力',
    ].join('\n'),
    highlightsText: [
      '冲突不是比赛，目标是保护自己',
      '先问依据，别急着证明自己',
      '敢说不，才守得住自己的位置',
    ].join('\n'),
    topicsText: '需求拆解\n功能落地\n本地保存\n直接复用',
    audienceSummary: '正在经历关系内耗、边界模糊的人',
    tone: '温柔、清醒、有力量',
    notice: '下单前请确认内容与格式；虚拟内容请遵守平台规则。',
    mainImageUrl: '',
    mainPrompt: '',
    mainGeneratedAt: '',
    sourceUrl: '',
    sourceText: '',
  };

  const TEMPLATE_DEFS = [
    { key: 'benefits', label: '核心价值', file: '01-core-benefits.png' },
    { key: 'overview', label: '内容概览', file: '02-content-overview.png' },
    { key: 'audience', label: '适合人群', file: '03-for-you.png' },
    { key: 'quotes', label: '内容金句', file: '04-core-ideas.png' },
    { key: 'details', label: '购买说明', file: '05-before-order.png' },
  ];

  const inputBindings = {
    titleInput: 'title',
    subtitleInput: 'subtitle',
    countInput: 'count',
    pagesInput: 'pages',
    priceInput: 'price',
    formatInput: 'format',
    benefitsInput: 'benefitsText',
    audienceInput: 'audienceText',
    highlightsInput: 'highlightsText',
    topicsInput: 'topicsText',
    audienceSummaryInput: 'audienceSummary',
    toneInput: 'tone',
    noticeInput: 'notice',
    sourceUrl: 'sourceUrl',
    sourceText: 'sourceText',
  };

  let styles = [];
  let state = loadState();
  let activeView = 'main';
  let activeCategory = '全部';
  let apiReady = false;
  let toastTimer = null;
  let saveTimer = null;

  const elements = {
    apiStatus: document.getElementById('apiStatus'),
    previewContent: document.getElementById('previewContent'),
    previewHint: document.getElementById('previewHint'),
    downloadCurrent: document.getElementById('downloadCurrent'),
    exportAll: document.getElementById('exportAll'),
    generateMain: document.getElementById('generateMain'),
    styleModal: document.getElementById('styleModal'),
    styleGrid: document.getElementById('styleGrid'),
    styleSearch: document.getElementById('styleSearch'),
    categoryFilters: document.getElementById('categoryFilters'),
    selectedStyleImage: document.getElementById('selectedStyleImage'),
    selectedStyleCategory: document.getElementById('selectedStyleCategory'),
    selectedStyleName: document.getElementById('selectedStyleName'),
    selectedStyleBestFor: document.getElementById('selectedStyleBestFor'),
    exportStage: document.getElementById('exportStage'),
    toast: document.getElementById('toast'),
    sourceText: document.getElementById('sourceText'),
    sourceUrl: document.getElementById('sourceUrl'),
    sourceFile: document.getElementById('sourceFile'),
    sourceStatus: document.getElementById('sourceStatus'),
    analyzeSource: document.getElementById('analyzeSource'),
    readSourceLink: document.getElementById('readSourceLink'),
    directApiPanel: document.getElementById('directApiPanel'),
    directApiKey: document.getElementById('directApiKey'),
    directModel: document.getElementById('directModel'),
    rememberApiKey: document.getElementById('rememberApiKey'),
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved && typeof saved === 'object'
        ? { ...DEFAULT_STATE, ...saved }
        : { ...DEFAULT_STATE };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }

  function saveStateSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const persisted = {
        ...state,
        mainImageUrl: String(state.mainImageUrl || '').startsWith('data:') ? '' : state.mainImageUrl,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    }, 180);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function lines(value, limit = 8) {
    return String(value || '')
      .split(/\n+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, limit);
  }

  function compactLines(value, fallback, count = 3) {
    const result = lines(value, count);
    while (result.length < count) result.push(fallback[result.length] || '');
    return result.slice(0, count);
  }

  function splitNumberUnit(value, fallbackUnit) {
    const text = String(value || '').trim();
    const match = text.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
    if (!match) return { value: text || '0', unit: fallbackUnit };
    return { value: match[1], unit: match[2] || fallbackUnit };
  }

  function currentStyle() {
    return styles.find((item) => item.id === state.styleId) || styles[0] || {
      id: state.styleId,
      name: '治愈漫画风',
      category: '人文情绪',
      bestFor: '情绪、关系与自我照顾',
      thumbnail: 'assets/styles/minimal_healing_metaphor_comic.jpg',
      anchor: '',
    };
  }

  function showToast(message, type = '') {
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.className = `toast${type ? ` ${type}` : ''}`;
    elements.toast.hidden = false;
    toastTimer = setTimeout(() => {
      elements.toast.hidden = true;
    }, 3600);
  }

  function bindInputs() {
    syncInputsFromState();
    for (const [id, key] of Object.entries(inputBindings)) {
      const element = document.getElementById(id);
      if (!element) continue;
      element.addEventListener('input', () => {
        state[key] = element.value;
        if (state.mainImageUrl && !['price', 'format', 'notice'].includes(key)) {
          state.mainImageUrl = '';
          state.mainPrompt = '';
          state.mainGeneratedAt = '';
        }
        saveStateSoon();
        renderActiveView();
      });
    }
  }

  function syncInputsFromState() {
    for (const [id, key] of Object.entries(inputBindings)) {
      const element = document.getElementById(id);
      if (element) element.value = state[key] || '';
    }
  }

  function setSourceStatus(message, type = '') {
    elements.sourceStatus.textContent = message;
    elements.sourceStatus.className = `source-status${type ? ` ${type}` : ''}`;
  }

  function cleanExtractedText(value) {
    return String(value || '')
      .replace(/\u0000/g, '')
      .replace(/\r/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/([\u4e00-\u9fff])[ \t]+([\u4e00-\u9fff])/g, '$1$2')
      .trim();
  }

  function htmlToSourceText(html) {
    const documentNode = new DOMParser().parseFromString(html, 'text/html');
    const pageTitle = cleanExtractedText(documentNode.querySelector('title')?.textContent || '')
      .replace(/\s*[-_|｜].*$/, '')
      .slice(0, 60);
    documentNode.querySelectorAll('script,style,nav,footer,header,aside,form,svg').forEach((node) => node.remove());
    const text = cleanExtractedText(documentNode.body?.innerText || documentNode.body?.textContent || '');
    return { title: pageTitle, text };
  }

  const ANALYSIS_STOPWORDS = new Set([
    '自己', '我们', '你们', '他们', '什么', '这个', '那个', '就是', '不是',
    '可以', '没有', '因为', '所以', '但是', '然后', '已经', '时候', '一个',
    '一种', '这些', '那些', '这样', '那样', '如果', '还是', '其实', '真的',
    '非常', '很多', '事情', '东西', '问题', '开始', '需要', '不要', '不会',
    '可能', '觉得', '知道', '进行', '通过', '以及', '或者', '并且', '而且',
    '这里', '那里', '现在', '过去', '以后', '之前', '之后', '一直', '越来越',
    '别人', '你的', '我的', '他的', '她的', '的人', '时候', '的时', '真的',
    '关系里', '关系中',
  ]);

  const DOMAIN_TERMS = [
    '冲突', '边界', '关系', '内耗', '情绪', '讨好', '沟通', '表达', '自我',
    '职场', '成长', '勇气', '尊重', '孤立', '反击', '人性', '心理', '亲密关系',
    '自证', '回怼', '止损', '人际交往', '人际关系', '人际', '认可', '安全感',
    '底线', '拒绝', '攻击性',
  ];

  function analyzeText(text, metadata = {}) {
    const source = cleanExtractedText(text);
    if (source.length < 60) throw new Error('可读取的正文太少，请粘贴完整内容或换一个文件');
    const frequencies = new Map();
    for (const sequence of source.match(/[\u4e00-\u9fff]{2,36}/g) || []) {
      const maxSize = Math.min(4, sequence.length);
      for (let size = 2; size <= maxSize; size += 1) {
        for (let index = 0; index <= sequence.length - size; index += 1) {
          const word = sequence.slice(index, index + size);
          if (ANALYSIS_STOPWORDS.has(word)) continue;
          if (/^[一二三四五六七八九十百千万]+$/.test(word)) continue;
          frequencies.set(word, (frequencies.get(word) || 0) + 1);
        }
      }
    }
    DOMAIN_TERMS.forEach((term) => {
      if (source.includes(term)) frequencies.set(term, (frequencies.get(term) || 0) + 45);
    });
    const topicCounts = DOMAIN_TERMS
      .map((word) => [word, source.split(word).length - 1])
      .filter(([, count]) => count > 0)
      .sort((left, right) => right[1] - left[1])
      .map(([word]) => word);
    const supplementalKeywords = [...frequencies.entries()]
      .filter(([word, count]) => (
        count >= 3
        && /^[\u4e00-\u9fff]{2,4}$/.test(word)
        && !ANALYSIS_STOPWORDS.has(word)
        && !/[的了是在和就都也又还把被让给对从到中里上下你我他她]/.test(word)
      ))
      .sort((left, right) => right[1] - left[1])
      .map(([word]) => word);
    const keywords = [...new Set([...topicCounts, ...supplementalKeywords])].slice(0, 10);

    const sentences = source
      .split(/[。！？!?]\s*|\n+/)
      .map((sentence) => cleanExtractedText(sentence).replace(/^[\s#>*+\-\d、.．]+/, ''))
      .map((sentence) => sentence.replace(/^[\s，,、；;：:"“”'‘’]+|[\s，,、；;：:"“”'‘’]+$/g, ''))
      .filter((sentence) => sentence.length >= 8 && sentence.length <= 40)
      .filter((sentence) => !/(目录|扫码|微信|公众号|更多资料|关注我们|版权|转载|第[一二三四五六七八九十百]+[章节篇])/.test(sentence));
    const sentenceScores = sentences.map((sentence) => ({
      sentence,
      score: keywords.reduce((total, word) => total + (sentence.includes(word) ? 1 : 0), 0)
        + (/(不是|而是|真正|关键|不要|一定|学会|记住|目标|边界|冲突|关系)/.test(sentence) ? 2 : 0),
    })).sort((left, right) => right.score - left.score);
    const bestSentences = sentenceScores
      .map((item) => item.sentence)
      .filter((sentence, index, list) => list.indexOf(sentence) === index)
      .slice(0, 8);

    const filenameTitle = cleanExtractedText(metadata.fileName || '')
      .replace(/\.[^.]+$/, '')
      .replace(/\s*\(\d+\)$/, '')
      .replace(/[_]+/g, ' ')
      .trim();
    const firstLineTitle = sentences.find((sentence) => sentence.length >= 4 && sentence.length <= 28 && !/^(前言|目录|序言|引言)$/.test(sentence));
    const title = (metadata.title || filenameTitle || firstLineTitle || `${keywords.slice(0, 2).join('与') || '精选内容'}指南`)
      .replace(/^[\s#>*+\-]+/, '')
      .slice(0, 40);
    const topicOne = keywords[0] || '关系';
    const topicTwo = keywords[1] || '情绪';
    const topicThree = keywords[2] || '边界';
    const subtitleCandidate = bestSentences.find((sentence) => (
      sentence !== title
      && sentence.length >= 10
      && sentence.length <= 32
      && /(不是|而是|真正|关系|边界|冲突|情绪|自我)/.test(sentence)
    ));
    let subtitle = (subtitleCandidate || `把${topicOne}、${topicTwo}与${topicThree}讲清楚`).slice(0, 48);

    let audiences = [
      `总在${topicOne}里反复内耗的人`,
      `想建立${topicTwo}边界，却不敢表达的人`,
      `希望看清${topicThree}、保护自己的人`,
    ]
      .map((item) => item.slice(0, 24));

    let benefits = [
      `看清${topicOne}背后的真实问题`,
      `减少${topicTwo}带来的情绪消耗`,
      `学会在${topicThree}中保护自己`,
    ];
    const highlightSeed = bestSentences
      .filter((sentence) => sentence.length >= 10 && sentence.length <= 32)
      .slice(0, 3);
    let highlights = [
      ...highlightSeed,
      `冲突不是比赛，目标是保护自己。`,
      `先问依据，别急着证明自己。`,
      `敢说不，才守得住自己的位置。`,
    ]
      .filter((item, index, list) => list.indexOf(item) === index)
      .slice(0, 3)
      .map((item) => item.replace(/^["“”'‘’]+|["“”'‘’]+$/g, ''));

    const countMatch = source.match(/(\d{1,3})\s*篇/);
    const pageMatch = source.match(/(\d{1,4})\s*页/);
    const count = countMatch ? `${countMatch[1]}篇` : (metadata.count || state.count);
    const pages = metadata.pageCount ? `${metadata.pageCount}页` : (pageMatch ? `${pageMatch[1]}页` : state.pages);
    const relationshipScore = ['关系', '冲突', '讨好', '边界', '孤立', '内耗', '自证', '回怼']
      .reduce((total, word) => total + (source.split(word).length - 1), 0);
    const careerScore = ['职场', '领导', '同事', '工作', '办公室']
      .reduce((total, word) => total + (source.split(word).length - 1), 0);
    const learningScore = ['学习', '笔记', '复习', '课程', '知识']
      .reduce((total, word) => total + (source.split(word).length - 1), 0);
    let audienceSummary = `正在处理${topicOne}、${topicTwo}与${topicThree}的人`.slice(0, 60);
    if (relationshipScore >= 4) {
      const countNumber = String(count).match(/\d+/)?.[0] || '';
      subtitle = `${countNumber}个人际关系困境的清醒答案`.slice(0, 48);
      benefits = [
        '看懂关系中的试探与边界',
        '停止反复自证与情绪内耗',
        '在冲突中保护自己，而不是讨好',
      ];
      audiences = [
        '总被人拿捏、不会回怼的人',
        '一发生冲突就反复内耗的人',
        '想建立边界感与表达力的人',
      ];
      highlights = [
        '冲突不是比赛，目标是保护自己',
        '先问依据，别急着证明自己',
        '敢说不，才守得住自己的位置',
      ];
      audienceSummary = '正在经历关系冲突、边界模糊与情绪内耗的人';
    } else if (careerScore >= 2) {
      subtitle = '看懂职场关系里的隐性规则与边界';
      benefits = [
        '看懂职场关系里的试探与规则',
        '减少无效内耗，把精力放回工作',
        '学会表达、拒绝与保护边界',
      ];
      audiences = [
        '总被同事拿捏、不会回怼的人',
        '在领导面前不敢表达的人',
        '想把职场关系处理得更稳的人',
      ];
      audienceSummary = '正在处理职场沟通、边界与同事关系的人';
    } else if (learningScore >= 3) {
      subtitle = '把复杂知识整理成可反复使用的方法';
      benefits = [
        '快速抓住内容里的核心结构',
        '把零散知识整理成自己的方法',
        '减少无效重复，提高学习效率',
      ];
      audienceSummary = '想系统学习、整理知识与提升效率的人';
    }
    const emotional = /(情绪|关系|心理|内耗|孤独|讨好|亲密|自我|成长)/.test(source);
    const recommended = emotional
      ? 'minimal_healing_metaphor_comic'
      : /(职场|人际|沟通|小人|回怼|冲突)/.test(source)
        ? 'editorial_object_annotation_card'
        : /(学习|笔记|复习|知识)/.test(source)
          ? 'study_note_card'
          : /(历史|文化|哲学|古代|传统)/.test(source)
            ? 'oriental_editorial_illustration'
            : 'handdrawn_knowledge_card';

    return {
      title,
      subtitle: subtitle.replace(/[。！？]$/, ''),
      count,
      pages,
      benefitsText: benefits.join('\n'),
      audienceText: audiences.join('\n'),
      highlightsText: highlights.join('\n'),
      audienceSummary,
      tone: emotional ? '温柔、清醒、有力量' : '清晰、克制、有行动感',
      keywords,
      recommended,
    };
  }

  function applyAnalyzedContent(analysis, sourceUrl = '') {
    state.title = analysis.title;
    state.subtitle = analysis.subtitle;
    state.count = analysis.count;
    state.pages = analysis.pages;
    state.benefitsText = analysis.benefitsText;
    state.audienceText = analysis.audienceText;
    state.highlightsText = analysis.highlightsText;
    state.topicsText = analysis.keywords.slice(0, 4).join('\n');
    state.audienceSummary = analysis.audienceSummary;
    state.tone = analysis.tone;
    state.sourceUrl = sourceUrl || state.sourceUrl;
    state.mainImageUrl = '';
    state.mainPrompt = '';
    state.mainGeneratedAt = '';
    if (styles.some((style) => style.id === analysis.recommended)) {
      state.styleId = analysis.recommended;
    }
    syncInputsFromState();
    saveStateSoon();
    renderActiveView();
    const recommendedStyle = currentStyle();
    setSourceStatus(
      `分析完成：提炼出 ${analysis.keywords.slice(0, 5).join('、')}；推荐 ${recommendedStyle.name}。`,
      'success',
    );
  }

  async function ensurePdfWorker() {
    if (!window.pdfjsLib) throw new Error('PDF 解析组件未加载');
    if (window.pdfjsLib.GlobalWorkerOptions.workerPort || window.pdfjsLib.GlobalWorkerOptions.workerSrc) return;
    if (window.__PDF_WORKER_BASE64__) {
      const binary = atob(window.__PDF_WORKER_BASE64__);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      const workerUrl = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
      window.pdfjsLib.GlobalWorkerOptions.workerPort = new Worker(workerUrl);
      return;
    }
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', location.href).href;
  }

  async function extractPdfSource(file) {
    await ensurePdfWorker();
    const buffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      useWorkerFetch: false,
    }).promise;
    const pageCount = pdf.numPages;
    const pageLimit = Math.min(pageCount, 250);
    const chunks = [];
    let characters = 0;
    for (let pageNumber = 1; pageNumber <= pageLimit && characters < 120_000; pageNumber += 1) {
      if (pageNumber === 1 || pageNumber % 10 === 0 || pageNumber === pageLimit) {
        setSourceStatus(`正在读取 PDF：${pageNumber} / ${pageLimit} 页`, 'busy');
      }
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => item.str || '').join(' ');
      chunks.push(pageText);
      characters += pageText.length;
      page.cleanup();
    }
    await pdf.destroy();
    return { text: cleanExtractedText(chunks.join('\n\n')), pageCount };
  }

  async function extractDocxSource(file) {
    if (typeof window.JSZip !== 'function') throw new Error('DOCX 解析组件未加载');
    const zip = await window.JSZip.loadAsync(file);
    const documentXml = zip.file('word/document.xml');
    if (!documentXml) throw new Error('DOCX 中没有正文内容');
    const xml = await documentXml.async('string');
    const documentNode = new DOMParser().parseFromString(xml, 'application/xml');
    const paragraphs = [...documentNode.getElementsByTagNameNS('*', 'p')]
      .map((paragraph) => [...paragraph.getElementsByTagNameNS('*', 't')].map((node) => node.textContent || '').join(''))
      .filter(Boolean);
    return { text: cleanExtractedText(paragraphs.join('\n')) };
  }

  async function readSourceFile(file) {
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    if (extension === 'pdf') return extractPdfSource(file);
    if (extension === 'docx') return extractDocxSource(file);
    const raw = await file.text();
    if (extension === 'html' || extension === 'htm') {
      return { ...htmlToSourceText(raw), pageCount: undefined };
    }
    return { text: cleanExtractedText(raw), pageCount: undefined };
  }

  async function analyzeCurrentSource(metadata = {}) {
    const sourceText = elements.sourceText.value.trim() || state.sourceText;
    if (!sourceText) {
      throw new Error('请先粘贴正文、上传文件或读取链接');
    }
    setSourceStatus('正在提炼标题、卖点、人群与金句…', 'busy');
    const analysis = analyzeText(sourceText, metadata);
    state.sourceText = sourceText;
    applyAnalyzedContent(analysis, metadata.sourceUrl);
  }

  async function handleFileUpload(file) {
    if (!file) return;
    elements.analyzeSource.disabled = true;
    setSourceStatus(`正在读取：${file.name}`, 'busy');
    try {
      const source = await readSourceFile(file);
      if (!source.text || source.text.length < 60) {
        throw new Error('没有提取到足够的文字。如果是扫描版 PDF，请改用文本型 PDF 或粘贴正文。');
      }
      state.sourceText = source.text;
      elements.sourceText.value = source.text;
      await analyzeCurrentSource({
        fileName: file.name,
        pageCount: source.pageCount,
        title: source.title,
      });
    } catch (error) {
      setSourceStatus(error.message || '文件读取失败', 'error');
    } finally {
      elements.analyzeSource.disabled = false;
      elements.sourceFile.value = '';
    }
  }

  async function readSourceLink() {
    const rawInput = elements.sourceUrl.value.trim();
    const urlMatch = rawInput.match(/https?:\/\/[^\s<>"']+/i);
    const url = (urlMatch?.[0] || rawInput)
      .replace(/[，。！？、；：,.!;:)\]}）】]+$/gu, '');
    state.sourceUrl = url;
    saveStateSoon();
    if (!url) {
      setSourceStatus('请先粘贴内容链接', 'error');
      return;
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error();
    } catch {
      setSourceStatus('链接格式不正确', 'error');
      return;
    }
    elements.sourceUrl.value = parsedUrl.href;
    if (/(pan\.quark\.cn|pan\.baidu\.com|aliyundrive\.com|alipan\.com|115\.com|123pan\.com)/.test(parsedUrl.hostname)) {
      setSourceStatus('已识别到网盘链接。网盘内容需要登录且禁止网页跨域读取；请下载文件后上传，或复制正文粘贴到下方。', 'error');
      return;
    }
    elements.readSourceLink.disabled = true;
    setSourceStatus('正在读取公开链接…', 'busy');
    try {
      const response = await fetch(parsedUrl.href, {
        mode: 'cors',
        credentials: 'omit',
        headers: { Accept: 'text/html,text/plain,application/json;q=0.9,*/*;q=0.5' },
      });
      if (!response.ok) throw new Error(`链接返回 HTTP ${response.status}`);
      const contentType = response.headers.get('content-type') || '';
      const raw = await response.text();
      const source = /html/i.test(contentType) || /<html|<body/i.test(raw)
        ? htmlToSourceText(raw)
        : { title: '', text: cleanExtractedText(raw) };
      if (source.text.length < 60) {
        throw new Error('链接没有返回足够正文，可能需要登录或由 JavaScript 动态加载');
      }
      state.sourceText = source.text;
      elements.sourceText.value = source.text;
      await analyzeCurrentSource({ title: source.title, sourceUrl: parsedUrl.href });
    } catch (error) {
      setSourceStatus(
        `读取失败：${error.message}。若页面需要登录或禁止跨域，请复制正文或上传文件。`,
        'error',
      );
    } finally {
      elements.readSourceLink.disabled = false;
    }
  }

  function setActiveView(view) {
    activeView = view;
    document.querySelectorAll('.view-tab').forEach((tab) => {
      const active = tab.dataset.view === view;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    renderActiveView();
  }

  function renderActiveView() {
    if (!styles.length) return;
    updateSelectedStyleSummary();
    if (activeView === 'main') renderMainView();
    if (activeView === 'templates') renderTemplatesView();
    if (activeView === 'copy') renderCopyView();
    updatePreviewActions();
  }

  function updatePreviewActions() {
    if (activeView === 'main') {
      elements.previewHint.textContent = state.mainImageUrl
        ? 'AI 主图已生成'
        : '当前显示风格参考图';
      elements.downloadCurrent.textContent = '下载主图';
      return;
    }
    if (activeView === 'templates') {
      elements.previewHint.textContent = '5 张模板副图，无需调用生图';
      elements.downloadCurrent.textContent = '下载 5 张副图';
      return;
    }
    elements.previewHint.textContent = '标题、上架文案与导出文本';
    elements.downloadCurrent.textContent = '下载文案';
  }

  function mainPreviewSource() {
    if (state.mainImageUrl) return state.mainImageUrl;
    if (state.styleId === 'minimal_healing_metaphor_comic') {
      return SAMPLE_MAIN;
    }
    return currentStyle().thumbnail;
  }

  function renderMainView() {
    const style = currentStyle();
    const copy = buildListingCopy();
    const benefits = compactLines(state.benefitsText, ['读懂关系中的边界', '减少自证和内耗', '学会保护自己']);
    elements.previewContent.innerHTML = `
      <div class="main-preview-layout">
        <div class="main-image-card">
          <img src="${escapeHtml(mainPreviewSource())}" alt="${escapeHtml(state.title)}主图预览">
          <span class="image-state-label">${state.mainImageUrl ? '火山引擎生成' : '风格参考 · 尚未生成主图'}</span>
        </div>
        <aside class="main-sidebar">
          <section class="info-card">
            <h3>主图只保留 3 组文字</h3>
            <ul>
              <li>标题：${escapeHtml(state.title)}</li>
              <li>副标题：${escapeHtml(state.subtitle)}</li>
              <li>角标：${escapeHtml(state.count)} · ${escapeHtml(state.pages)}</li>
            </ul>
          </section>
          <section class="info-card">
            <h3>当前风格</h3>
            <p><strong>${escapeHtml(style.name)}</strong><br>${escapeHtml(style.bestFor)}</p>
            <button class="text-button" data-open-styles type="button">更换风格</button>
          </section>
          <section class="info-card">
            <h3>主图文案策略</h3>
            <p>${escapeHtml(state.audienceSummary)}<br>${escapeHtml(state.tone)}</p>
            <p>${escapeHtml(benefits[0])}</p>
            ${state.mainPrompt ? `
              <details class="prompt-details">
                <summary>查看本次生图提示词</summary>
                <pre>${escapeHtml(state.mainPrompt)}</pre>
              </details>
            ` : ''}
          </section>
          <section class="info-card">
            <h3>建议标题</h3>
            <p>${escapeHtml(copy.titles[0])}</p>
            <button class="text-button" data-go-copy type="button">查看全部标题与文案</button>
          </section>
        </aside>
      </div>
    `;
  }

  function pageHeader(number, eyebrow, title, subtitle) {
    return `
      <div class="page-topline">
        <span class="page-brand"><span class="page-brand-mark"></span>内容精选</span>
        <span class="page-number">${escapeHtml(number)} / 05</span>
      </div>
      <header class="page-header">
        <span class="page-eyebrow">${escapeHtml(eyebrow)}</span>
        <h2 class="page-title">${escapeHtml(title)}</h2>
        <p class="page-subtitle">${escapeHtml(subtitle)}</p>
      </header>
    `;
  }

  function pageFooter(leftText) {
    return `
      <footer class="page-footer">
        <span>${escapeHtml(leftText)}</span>
        <span>${escapeHtml(state.title)}</span>
      </footer>
    `;
  }

  function templateMarkup(type) {
    const count = splitNumberUnit(state.count, '篇');
    const pages = splitNumberUnit(state.pages, '页');
    const benefits = compactLines(state.benefitsText, [
      '看清楚关系里的试探与边界',
      '停止反复自证的情绪循环',
      '把勇气用在保护自己',
    ]);
    const audiences = compactLines(state.audienceText, [
      '总被人拿捏，不会回怼',
      '一发生冲突就反复内耗',
      '想建立边界感与表达力',
    ]);
    const highlights = compactLines(state.highlightsText, [
      '冲突不是比赛，目标是保护自己',
      '先问依据，别急着证明自己',
      '敢说不，才守得住自己的位置',
    ]);
    const topics = lines(state.topicsText, 4);
    [
      '需求拆解',
      '功能落地',
      '本地保存',
      '直接复用',
    ].forEach((fallback) => {
      if (topics.length < 4) topics.push(fallback);
    });
    const priceText = state.price ? `¥${state.price}` : '以实际标价为准';

    if (type === 'benefits') {
      return `
        ${pageHeader('01', '为什么值得读', '这套内容，能帮你什么', '把零散需求整理成可以直接照着执行的完整方案。')}
        <div class="benefit-list">
          ${benefits.map((benefit, index) => `
            <article class="benefit-item">
              <span class="benefit-index">0${index + 1}</span>
              <div class="benefit-copy">
                <strong>${escapeHtml(benefit)}</strong>
                <span>${escapeHtml(['先从场景出发，再明确页面与功能。', '把重复劳动交给模板，把时间留给使用。', '先做出可用版本，再逐步完善细节。'][index])}</span>
              </div>
            </article>
          `).join('')}
        </div>
        ${pageFooter(state.tone)}
      `;
    }

    if (type === 'overview') {
      return `
        ${pageHeader('02', '内容概览', '一次看清整套内容结构', state.subtitle)}
        <div class="stat-layout">
          <section class="stat-card">
            <span class="stat-value">${escapeHtml(count.value)}</span>
            <p class="stat-unit">${escapeHtml(count.unit)}现成工作台方案</p>
          </section>
          <section class="stat-card accent">
            <span class="stat-value">${escapeHtml(pages.value)}</span>
            <p class="stat-unit">${escapeHtml(pages.unit)}系统整理内容</p>
          </section>
        </div>
        <div class="theme-strip">
          ${topics.map((topic) => `<span class="theme-chip">${escapeHtml(topic)}</span>`).join('')}
        </div>
        ${pageFooter(`适合：${state.audienceSummary}`)}
      `;
    }

    if (type === 'audience') {
      return `
        ${pageHeader('03', '适合这样的你', '这套内容适合谁', '找到最接近自己的场景，直接复制对应方案。')}
        <div class="audience-list">
          ${audiences.map((audience) => `
            <div class="audience-row">
              <span class="audience-check">✓</span>
              <span>${escapeHtml(audience)}</span>
            </div>
          `).join('')}
        </div>
        ${pageFooter('先找到场景，再套用方案')}
      `;
    }

    if (type === 'quotes') {
      return `
        ${pageHeader('04', '核心观点', '先记住这三句话', '真正有力量的内容，不靠喊口号。')}
        <div class="quote-list">
          ${highlights.map((quote) => `<article class="quote-card">${escapeHtml(quote)}</article>`).join('')}
        </div>
        ${pageFooter(state.subtitle)}
      `;
    }

    return `
      ${pageHeader('05', '下单须知', '购买前请确认', '把信息说清楚，彼此都更安心。')}
      <div class="details-grid">
        <section class="detail-card"><span>内容数量</span><strong>${escapeHtml(state.count)}</strong></section>
        <section class="detail-card"><span>内容体量</span><strong>${escapeHtml(state.pages)}</strong></section>
        <section class="detail-card"><span>文件格式</span><strong>${escapeHtml(state.format)}</strong></section>
        <section class="detail-card"><span>标价</span><strong>${escapeHtml(priceText)}</strong></section>
      </div>
      <div class="notice-card">
        <strong>购买说明</strong>
        ${escapeHtml(state.notice)}
      </div>
      ${pageFooter('请核对版权与平台规则后再发布')}
    `;
  }

  function createTemplatePage(type) {
    const page = document.createElement('div');
    page.className = 'template-page';
    page.dataset.template = type;
    page.innerHTML = templateMarkup(type);
    return page;
  }

  function renderTemplatesView() {
    elements.previewContent.innerHTML = `
      <div class="template-grid">
        ${TEMPLATE_DEFS.map((definition) => `
          <article class="template-card">
            <div class="page-preview-frame" data-page-frame="${definition.key}"></div>
            <div class="template-card-head">
              <strong>${escapeHtml(definition.label)}</strong>
              <button class="text-button" data-download-template="${definition.key}" type="button">下载图片</button>
            </div>
          </article>
        `).join('')}
      </div>
    `;
    requestAnimationFrame(() => {
      document.querySelectorAll('[data-page-frame]').forEach((frame) => {
        mountScaledPage(frame, createTemplatePage(frame.dataset.pageFrame));
      });
    });
  }

  function mountScaledPage(frame, page) {
    frame.textContent = '';
    page.style.transformOrigin = '0 0';
    frame.appendChild(page);
    const fit = () => {
      const scale = frame.clientWidth / 1080;
      page.style.transform = `scale(${scale})`;
    };
    fit();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(fit);
      observer.observe(frame);
    }
  }

  function buildListingCopy() {
    const benefits = compactLines(state.benefitsText, ['看清关系边界', '减少情绪内耗', '学会保护自己']);
    const audiences = compactLines(state.audienceText, ['想改善关系内耗的人', '不会回怼的人', '想建立边界的人']);
    const highlights = compactLines(state.highlightsText, [
      '冲突不是比赛，目标是保护自己。',
      '先问依据，别急着证明自己。',
      '敢说不，才守得住自己的位置。',
    ]);
    const numericCount = String(state.count || '').match(/\d+/)?.[0] || state.count;
    const titles = [
      `《${state.title}》｜${state.subtitle}`,
      `${benefits[1] || benefits[0]}｜${state.count}现成方案`,
      `不想从零开始？${state.count}现成方案直接照着做`,
      `${state.title}｜${state.format}，打开就能用`,
      `${audiences[0]}，建议先看看这${numericCount}套模板`,
    ];
    const body = `《${state.title}》
${state.subtitle}

这套内容围绕“${state.audienceSummary || state.subtitle}”整理，重点不是堆砌概念，而是把需求、功能和使用步骤拆成可以直接照着执行的结构。

这套内容适合：
${audiences.map((item) => `· ${item}`).join('\n')}

你会得到：
${benefits.map((item, index) => `${index + 1}. ${item}`).join('\n')}

先记住三句话：
${highlights.map((item) => `“${item}”`).join('\n')}

内容信息：
· 数量：${state.count}
· 内容体量：${state.pages}
· 格式：${state.format}
· 标价：${state.price ? `¥${state.price}` : '以实际标价为准'}

购买说明：
${state.notice}`;
    return { titles, body };
  }

  function renderCopyView() {
    const copy = buildListingCopy();
    elements.previewContent.innerHTML = `
      <div class="copy-layout">
        <section class="copy-card">
          <h3>5 个标题备选</h3>
          <p>点击任意标题即可复制，优先选信息最直接的一条作为闲鱼标题。</p>
          <div class="title-options">
            ${copy.titles.map((title, index) => `
              <button class="title-option" data-copy-title="${index}" type="button">
                <span>0${index + 1}</span>
                <span>${escapeHtml(title)}</span>
              </button>
            `).join('')}
          </div>
        </section>
        <section class="copy-card">
          <h3>上架文案</h3>
          <p>已按“价值、适合人群、内容收获、购买说明”顺序整理。</p>
          <textarea id="copyOutput" class="copy-output">${escapeHtml(copy.body)}</textarea>
          <div class="copy-actions">
            <button id="copyListing" class="button button-primary" type="button">复制全部文案</button>
            <button id="downloadCopy" class="button button-secondary" type="button">下载 Markdown</button>
          </div>
        </section>
      </div>
    `;
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('已复制到剪贴板');
    } catch {
      showToast('复制失败，请手动选择文本', 'error');
    }
  }

  function openStyleModal() {
    elements.styleModal.hidden = false;
    document.body.style.overflow = 'hidden';
    elements.styleSearch.value = '';
    renderStyleGrid();
    setTimeout(() => elements.styleSearch.focus(), 40);
  }

  function closeStyleModal() {
    elements.styleModal.hidden = true;
    document.body.style.overflow = '';
  }

  function renderCategoryFilters() {
    const categories = ['全部', ...new Set(styles.map((style) => style.category))];
    elements.categoryFilters.innerHTML = categories.map((category) => `
      <button class="category-chip${category === activeCategory ? ' active' : ''}" data-category="${escapeHtml(category)}" type="button">
        ${escapeHtml(category)}
      </button>
    `).join('');
  }

  function renderStyleGrid() {
    const query = elements.styleSearch.value.trim().toLowerCase();
    const filtered = styles.filter((style) => {
      const categoryMatch = activeCategory === '全部' || style.category === activeCategory;
      const haystack = `${style.name} ${style.category} ${style.bestFor}`.toLowerCase();
      return categoryMatch && (!query || haystack.includes(query));
    });
    elements.styleGrid.innerHTML = filtered.length
      ? filtered.map((style) => `
          <button class="style-card${style.id === state.styleId ? ' selected' : ''}" data-style-id="${escapeHtml(style.id)}" type="button">
            <img src="${escapeHtml(style.thumbnail)}" alt="${escapeHtml(style.name)}示例" loading="lazy">
            <span class="style-card-copy">
              <strong>${escapeHtml(style.name)}</strong>
              <span>${escapeHtml(style.category)} · ${escapeHtml(style.bestFor)}</span>
            </span>
          </button>
        `).join('')
      : '<div class="empty-state">没有找到匹配风格</div>';
  }

  function updateSelectedStyleSummary() {
    const style = currentStyle();
    elements.selectedStyleImage.src = style.thumbnail;
    elements.selectedStyleImage.alt = `${style.name}示例`;
    elements.selectedStyleCategory.textContent = style.category;
    elements.selectedStyleName.textContent = style.name;
    elements.selectedStyleBestFor.textContent = style.bestFor;
  }

  function selectStyle(styleId) {
    if (!styles.some((style) => style.id === styleId)) return;
    state.styleId = styleId;
    state.mainImageUrl = '';
    state.mainPrompt = '';
    state.mainGeneratedAt = '';
    saveStateSoon();
    updateSelectedStyleSummary();
    closeStyleModal();
    setActiveView('main');
    showToast(`已切换到${currentStyle().name}，需要重新生成主图`);
  }

  async function checkApiStatus() {
    if (location.protocol === 'file:') {
      elements.directApiPanel.hidden = false;
      const key = elements.directApiKey.value.trim();
      apiReady = Boolean(key);
      elements.apiStatus.className = `status-pill ${apiReady ? 'ready' : 'error'}`;
      elements.apiStatus.querySelector('span:last-child').textContent = apiReady
        ? `浏览器直连就绪 · ${elements.directModel.value || DEFAULT_MODEL}`
        : '请填写火山 API Key';
      elements.generateMain.disabled = !apiReady;
      elements.generateMain.title = apiReady ? '' : '请填写火山方舟 API Key';
      return;
    }
    try {
      const response = await fetch('/api/status');
      const result = await response.json();
      apiReady = Boolean(result.keyConfigured);
      elements.apiStatus.className = `status-pill ${apiReady ? 'ready' : 'error'}`;
      elements.apiStatus.querySelector('span:last-child').textContent = apiReady
        ? `火山接口就绪 · ${result.model}`
        : '火山 Key 未配置';
      elements.generateMain.disabled = !apiReady;
      elements.generateMain.title = apiReady ? '' : '请先配置火山方舟 API Key';
    } catch {
      apiReady = false;
      elements.apiStatus.className = 'status-pill error';
      elements.apiStatus.querySelector('span:last-child').textContent = '本地服务连接失败';
      elements.generateMain.disabled = true;
    }
  }

  function loadDirectConfig() {
    const localKey = localStorage.getItem(DIRECT_KEY_STORAGE) || '';
    const sessionKey = sessionStorage.getItem(DIRECT_KEY_STORAGE) || '';
    elements.directApiKey.value = localKey || sessionKey;
    elements.rememberApiKey.checked = Boolean(localKey);
    elements.directModel.value =
      localStorage.getItem(DIRECT_MODEL_STORAGE)
      || DEFAULT_MODEL;
  }

  function persistDirectKey() {
    const key = elements.directApiKey.value.trim();
    if (key) sessionStorage.setItem(DIRECT_KEY_STORAGE, key);
    else sessionStorage.removeItem(DIRECT_KEY_STORAGE);
    if (elements.rememberApiKey.checked && key) {
      localStorage.setItem(DIRECT_KEY_STORAGE, key);
    } else {
      localStorage.removeItem(DIRECT_KEY_STORAGE);
    }
    checkApiStatus();
  }

  function buildDirectPrompt(style) {
    const benefits = compactLines(state.benefitsText, []);
    return `生成一张 1:1 方形中文内容商品主图，用于移动端商品卡片缩略图。商品标题是「${state.title}」，副标题是「${state.subtitle || '更清醒地处理关系与冲突'}」，角标信息是「${state.count} · ${state.pages}」。目标人群是「${state.audienceSummary || '希望改善关系与边界感的人'}」。核心价值是「${benefits[0] || '看清关系中的边界'}」。画面只表达一个清楚的情绪或观点，让用户在缩略图中一眼看懂，文字要少而准确。

视觉风格必须遵循：${style.name}。${style.anchor}

构图要求：标题是绝对主视觉，放在上方或大面积留白处；标题必须清楚、完整、无错字。下方只保留一个核心隐喻或一个角色动作。副标题和角标只作为辅助，不要抢标题。画面适合商品卡片，高对比、主体集中、留白充足，不能依赖微小文字。

只允许出现标题、副标题和角标这三组短文字，不要增加其他标签、英文、二维码、联系方式、网盘字样、价格、促销章或水印。不要拼贴多张图，不要知识长图，不要复杂流程图，不要拥挤小字，不要3D渲染。中文必须准确可读。`;
  }

  async function generateDirectMain(style) {
    const apiKey = elements.directApiKey.value.trim().replace(/\s+/g, '');
    if (!apiKey) throw new Error('请先填写火山 API Key');
    const model = elements.directModel.value.trim() || DEFAULT_MODEL;
    const prompt = buildDirectPrompt(style);
    const response = await fetch(DIRECT_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        prompt,
        size: '2048x2048',
        watermark: false,
        response_format: 'b64_json',
      }),
    });
    const text = await response.text();
    let result;
    try {
      result = text ? JSON.parse(text) : {};
    } catch {
      result = { message: text };
    }
    if (!response.ok || result?.error) {
      throw new Error(result?.error?.message || result?.message || `火山接口返回 HTTP ${response.status}`);
    }
    const first = Array.isArray(result.data) ? result.data[0] : null;
    if (!first) throw new Error('火山接口没有返回图片');
    let imageUrl = '';
    if (first.b64_json) {
      imageUrl = `data:image/jpeg;base64,${first.b64_json}`;
    } else if (first.url) {
      imageUrl = first.url;
    }
    if (!imageUrl) throw new Error('火山接口响应中没有图片数据');
    state.mainImageUrl = imageUrl;
    state.mainPrompt = prompt;
    state.mainGeneratedAt = new Date().toISOString();
    saveStateSoon();
  }

  async function generateMainImage() {
    if (!apiReady) {
      showToast('火山 API Key 未配置，请先完成密钥设置', 'error');
      return;
    }
    if (!state.title.trim()) {
      showToast('请先填写商品标题', 'error');
      return;
    }
    const style = currentStyle();
    const benefits = compactLines(state.benefitsText, []);
    const buttonText = elements.generateMain.textContent;
    elements.generateMain.disabled = true;
    elements.generateMain.textContent = '正在生成主图…';
    try {
      if (location.protocol === 'file:') {
        await generateDirectMain(style);
        setActiveView('main');
        showToast('主图已生成');
        return;
      }
      const response = await fetch('/api/generate-main', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: state.title,
          subtitle: state.subtitle,
          badge: `${state.count} · ${state.pages}`,
          audience: state.audienceSummary,
          tone: state.tone,
          keyBenefit: benefits[0] || '',
          styleId: style.id,
          styleName: style.name,
          styleAnchor: style.anchor,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        throw new Error(result.error || `生成失败：HTTP ${response.status}`);
      }
      state.mainImageUrl = result.imageUrl;
      state.mainPrompt = result.prompt;
      state.mainGeneratedAt = new Date().toISOString();
      saveStateSoon();
      setActiveView('main');
      showToast('主图已生成');
    } catch (error) {
      showToast(error.message || '主图生成失败', 'error');
    } finally {
      elements.generateMain.disabled = !apiReady;
      elements.generateMain.textContent = buttonText;
    }
  }

  function sanitizeFilename(value) {
    return String(value || '闲鱼商品')
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 42) || '闲鱼商品';
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function downloadImageUrl(url, filename) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('图片下载失败');
    const blob = await response.blob();
    downloadBlob(blob, filename);
  }

  async function pageToPng(type) {
    const page = createTemplatePage(type);
    elements.exportStage.textContent = '';
    elements.exportStage.appendChild(page);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    try {
      return await window.htmlToImage.toPng(page, {
        width: 1080,
        height: 1440,
        pixelRatio: 1,
        cacheBust: true,
        backgroundColor: '#f7f2e8',
      });
    } finally {
      page.remove();
    }
  }

  async function downloadTemplate(type) {
    try {
      showToast('正在渲染模板图片…');
      const dataUrl = await pageToPng(type);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${TEMPLATE_DEFS.find((item) => item.key === type)?.label || type}.png`;
      link.click();
      showToast('模板图片已下载');
    } catch (error) {
      showToast(error.message || '模板渲染失败', 'error');
    }
  }

  async function downloadMain() {
    if (!state.mainImageUrl) {
      showToast('当前只是风格参考图，请先生成 AI 主图');
      return;
    }
    try {
      await downloadImageUrl(state.mainImageUrl, `${sanitizeFilename(state.title)}-主图.jpg`);
      showToast('主图已下载');
    } catch (error) {
      showToast(error.message || '主图下载失败', 'error');
    }
  }

  function downloadCopy() {
    const copy = buildListingCopy();
    const markdown = `# ${state.title}\n\n## 标题备选\n\n${copy.titles.map((title) => `- ${title}`).join('\n')}\n\n## 上架文案\n\n${copy.body}\n`;
    downloadBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), `${sanitizeFilename(state.title)}-文案.md`);
    showToast('文案已下载');
  }

  async function exportKit({ main = true, templates = true, copy = true } = {}) {
    if (typeof window.JSZip !== 'function') {
      showToast('导出组件未加载，请重新打开页面', 'error');
      return;
    }
    elements.exportAll.disabled = true;
    elements.downloadCurrent.disabled = true;
    const oldLabel = elements.exportAll.textContent;
    elements.exportAll.textContent = '正在打包…';
    try {
      const zip = new window.JSZip();
      let imageIndex = 1;
      if (main && state.mainImageUrl) {
        const response = await fetch(state.mainImageUrl);
        if (!response.ok) throw new Error('主图读取失败');
        zip.file('00-main.jpg', await response.blob());
        imageIndex += 1;
      }
      if (templates) {
        for (const definition of TEMPLATE_DEFS) {
          showToast(`正在渲染：${definition.label}`);
          const dataUrl = await pageToPng(definition.key);
          zip.file(definition.file, dataUrl.split(',')[1], { base64: true });
          imageIndex += 1;
        }
      }
      const copyData = buildListingCopy();
      if (copy) {
        zip.file(
          'listing.md',
          `# ${state.title}\n\n## 标题备选\n\n${copyData.titles.map((title) => `- ${title}`).join('\n')}\n\n## 上架文案\n\n${copyData.body}\n`,
        );
        zip.file('listing.json', JSON.stringify({
          title: state.title,
          titles: copyData.titles,
          copy: copyData.body,
          style: currentStyle(),
        }, null, 2));
      }
      zip.file('studio-state.json', JSON.stringify(state, null, 2));
      const blob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });
      downloadBlob(blob, `${sanitizeFilename(state.title)}-闲鱼套图.zip`);
      if (main && !state.mainImageUrl) {
        showToast('主图尚未生成，本次已导出副图与文案');
      } else {
        showToast('整套内容已打包下载');
      }
    } catch (error) {
      showToast(error.message || '打包失败', 'error');
    } finally {
      elements.exportAll.disabled = false;
      elements.downloadCurrent.disabled = false;
      elements.exportAll.textContent = oldLabel;
    }
  }

  function handlePreviewClick(event) {
    const styleButton = event.target.closest('[data-open-styles]');
    if (styleButton) {
      openStyleModal();
      return;
    }
    const copyButton = event.target.closest('[data-go-copy]');
    if (copyButton) {
      setActiveView('copy');
      return;
    }
    const templateButton = event.target.closest('[data-download-template]');
    if (templateButton) {
      downloadTemplate(templateButton.dataset.downloadTemplate);
      return;
    }
    const titleButton = event.target.closest('[data-copy-title]');
    if (titleButton) {
      const copy = buildListingCopy();
      const index = Number(titleButton.dataset.copyTitle);
      copyText(copy.titles[index]);
      return;
    }
    if (event.target.closest('#copyListing')) {
      copyText(document.getElementById('copyOutput').value);
      return;
    }
    if (event.target.closest('#downloadCopy')) {
      downloadCopy();
    }
  }

  async function init() {
    if (location.protocol === 'file:' && !window.__XIANYU_STYLES__?.styles) {
      const standaloneUrl = new URL('../dist/闲鱼内容工作台-Windows.html', location.href).href;
      elements.previewContent.innerHTML = `
        <div class="empty-state">
          <div>
            <p>当前打开的是源码入口，需要本地服务器。</p>
            <p>正在切换到 Windows 单文件版。</p>
            <p><a class="button button-primary" href="${escapeHtml(standaloneUrl)}">如果没有自动跳转，请点这里</a></p>
          </div>
        </div>
      `;
      setTimeout(() => location.replace(standaloneUrl), 900);
      return;
    }
    bindInputs();
    if (location.protocol === 'file:') loadDirectConfig();
    try {
      if (window.__XIANYU_STYLES__?.styles) {
        styles = window.__XIANYU_STYLES__.styles;
      } else {
        const response = await fetch('data/styles.json');
        const result = await response.json();
        styles = result.styles || [];
      }
      if (!styles.some((style) => style.id === state.styleId)) {
        state.styleId = styles[0]?.id || DEFAULT_STATE.styleId;
      }
      renderCategoryFilters();
      renderStyleGrid();
      updateSelectedStyleSummary();
      renderActiveView();
      checkApiStatus();
    } catch (error) {
      elements.previewContent.innerHTML = `<div class="empty-state">风格目录加载失败：${escapeHtml(error.message)}</div>`;
    }
  }

  document.querySelectorAll('.view-tab').forEach((tab) => {
    tab.addEventListener('click', () => setActiveView(tab.dataset.view));
  });
  document.getElementById('openStylePicker').addEventListener('click', openStyleModal);
  document.getElementById('openStylePickerInline').addEventListener('click', openStyleModal);
  document.getElementById('selectedStyleCard').addEventListener('click', openStyleModal);
  document.getElementById('closeStyleModal').addEventListener('click', closeStyleModal);
  document.querySelector('[data-close-modal]').addEventListener('click', closeStyleModal);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !elements.styleModal.hidden) closeStyleModal();
  });
  elements.styleSearch.addEventListener('input', renderStyleGrid);
  elements.categoryFilters.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-category]');
    if (!chip) return;
    activeCategory = chip.dataset.category;
    renderCategoryFilters();
    renderStyleGrid();
  });
  elements.styleGrid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-style-id]');
    if (card) selectStyle(card.dataset.styleId);
  });
  elements.generateMain.addEventListener('click', generateMainImage);
  elements.analyzeSource.addEventListener('click', async () => {
    try {
      await analyzeCurrentSource();
    } catch (error) {
      setSourceStatus(error.message || '内容分析失败', 'error');
    }
  });
  elements.readSourceLink.addEventListener('click', readSourceLink);
  elements.sourceFile.addEventListener('change', () => {
    handleFileUpload(elements.sourceFile.files?.[0]);
  });
  elements.directApiKey.addEventListener('input', persistDirectKey);
  elements.rememberApiKey.addEventListener('change', persistDirectKey);
  elements.directModel.addEventListener('input', () => {
    localStorage.setItem(DIRECT_MODEL_STORAGE, elements.directModel.value.trim() || DEFAULT_MODEL);
    checkApiStatus();
  });
  document.getElementById('regenerateCopy').addEventListener('click', () => {
    renderActiveView();
    showToast('标题与文案已按当前内容重新生成');
  });
  elements.downloadCurrent.addEventListener('click', () => {
    if (activeView === 'main') downloadMain();
    else if (activeView === 'templates') exportKit({ main: false, templates: true, copy: false });
    else downloadCopy();
  });
  elements.exportAll.addEventListener('click', () => exportKit());
  elements.previewContent.addEventListener('click', handlePreviewClick);

  init();
})();
