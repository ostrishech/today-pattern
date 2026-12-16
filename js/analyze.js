/*
 * 오늘의 패턴 · 일기 분석기 (규칙 기반)
 * - AI 모델을 쓰지 않습니다. 미리 정해 둔 한국어 단어 사전과 글자 통계만 사용합니다.
 * - 같은 일기는 항상 같은 패턴이 나오도록, 일기 본문으로 숫자 시드를 만듭니다.
 */
(function (global) {
  'use strict';

  // 감정 단어 사전: 감정 → 원단 색 팔레트
  // 단어는 어간(기본형의 앞부분)으로 적습니다. 예: '슬프' → 슬프다, 슬퍼서, 슬픈, 슬펐다 모두 잡힘.
  // 한 글자 단어는 넣지 않습니다(다른 낱말과 헷갈리기 때문).
  const MOOD_RULES = [
    {
      key: 'joy', label: '기쁨',
      stems: [
        '기쁘', '기뻐', '기뻤', '기쁨', '기쁜', '행복', '즐거', '즐겁', '신나', '신났',
        '흥겨', '흥이', '웃었', '웃으', '웃음', '웃기', '웃겼', '미소', '활짝', '좋았', '좋은', '좋다',
        '재밌', '재미있', '재미났', '유쾌', '상쾌', '통쾌', '후련', '만족', '훈훈', 
      ],
    },
    {
      key: 'excite', label: '설렘',
      stems: [
        '설레', '설렜', '설렘', '두근', '기대', '기다려', '기다렸', '들떴', '들떠', '궁금',
        '벅차', '두근거',
      ],
    },
    {
      key: 'calm', label: '평온',
      stems: [
        '평온', '평화', '평안', '편안', '편했', '편해', '여유', '한적', '고요', '조용', '잔잔', '포근',
        '차분', '쉬었', '쉬면서', '쉬는', '휴식', '느긋', '안정', '안심', '아늑', '온화', '따뜻', '따스',
        '몽글', '포근하', '나긋',
      ],
    },
    {
      key: 'grateful', label: '감사',
      stems: [
        '고맙', '고마워', '고마운', '감사', '감동', '감격', '든든', '은혜', '덕분', '뭉클', '고스란',
      ],
    },
    {
      key: 'sad', label: '슬픔',
      stems: [
        '슬프', '슬펐', '슬퍼', '슬픈', '슬픔', '울었', '울고', '울컥', '울먹', '눈물', '외롭', '외로움',
        '그리웠', '그리워', '그립', '그리움', '쓸쓸', '서운', '서러', '허전', '허무', '우울', '속상',
        '아쉬', '먹먹', '애틋', '아련', '처연', '짠했', '짠하', '미어', '잃었', '이별', '헤어졌', '떠나보내',
      ],
    },
    {
      key: 'anxious', label: '불안',
      stems: [
        '불안', '걱정', '초조', '긴장', '두려', '무서', '겁이', '겁났', '조마조마', '막막', '불편', 
        '신경이', '전전긍긍', '염려', '근심', '찜찜', '찝찝', '부담', '조급', '불길', 
      ],
    },
    {
      key: 'tired', label: '피로',
      stems: [
        '피곤', '피로', '지쳤', '지쳐', '지친', '지치', '힘들', '힘겹', '졸렸', '졸려', '졸음', '무거',
        '녹초', '방전', '번아웃', '고단', '고됐', '늘어지', '노곤', '나른', '지루', '파김치',
      ],
    },
    {
      key: 'angry', label: '짜증',
      stems: [
        '화났', '화가', '화나', '화를', '화내', '짜증', '답답', '억울', '분하', '분노', '열받', '빡치',
        '어이없', '얄밉', '불쾌', '못마땅', '치밀', '울화', '격분', '싫었', '싫어', '싸웠', '다투었',
      ],
    },
    {
      key: 'proud', label: '뿌듯함',
      stems: [
        '뿌듯', '자랑스', '자부', '성취', '해냈', '성공', '대견', '보람', '당당', '기특', '으쓱',
      ],
    },
  ];

  // 장면 단어 사전: 장면 → 모티프(무늬 모양)
  const SCENE_RULES = [
    { key: 'rain', label: '비', motif: 'drop', stems: ['비', '빗', '장마', '소나기', '우산'] },
    { key: 'sea', label: '바다·물', motif: 'wave', stems: ['바다', '파도', '호수', '강가', '강물', '바닷', '계곡', '냇가'] },
    { key: 'sky', label: '하늘·구름', motif: 'cloud', stems: ['하늘', '구름', '바람'] },
    { key: 'tree', label: '숲·나무', motif: 'leaf', stems: ['나무', '숲', '공원', '잎', '산책', '초록'] },
    { key: 'flower', label: '꽃', motif: 'flower', stems: ['꽃', '벚꽃', '장미', '정원', '수국'] },
    { key: 'night', label: '밤·별', motif: 'star', stems: ['밤', '별이', '별빛', '별을', '별처럼', '달빛', '달이', '새벽', '야경'] },
    { key: 'sun', label: '해·아침', motif: 'sun', stems: ['아침', '햇살', '햇빛', '노을', '석양', '해가', '일출'] },
    { key: 'snow', label: '눈·겨울', motif: 'snow', stems: ['눈이', '눈송이', '첫눈', '함박눈', '겨울', '눈썰매'] },
    { key: 'love', label: '사람·사랑', motif: 'heart', stems: ['친구', '가족', '사랑', '엄마', '아빠', '연인', '동생', '언니', '오빠', '누나', '좋아해'] },
    { key: 'mountain', label: '산', motif: 'mountain', stems: ['등산', '언덕', '정상', '산에', '산이', '산을', '산길', '뒷산', '앞산'] },
  ];

  // 감정별 원단 색 (주조색 3개 + 밝은 바탕 톤 1개)
  const PALETTES = {
    joy: ['#E07A3F', '#F0B84E', '#C9503F', '#F4D9A8'],
    excite: ['#D9739A', '#EFA9BE', '#A9466F', '#F6D5E0'],
    calm: ['#5F8F80', '#9CBFAF', '#3D6459', '#D3E4DA'],
    grateful: ['#B98A2C', '#DDBB73', '#7F5F2A', '#F1E3B5'],
    sad: ['#4A6686', '#8CA5C1', '#2E4358', '#C7D4E3'],
    anxious: ['#70618A', '#A393B8', '#473B5C', '#D8CEE2'],
    tired: ['#8A7050', '#B9A282', '#5A4835', '#DBCDB4'],
    angry: ['#AF4F38', '#D68D70', '#74342A', '#EAC4B4'],
    proud: ['#2F7F8F', '#84BFCB', '#1F5C69', '#CFE8EC'],
    neutral: ['#72826A', '#AFA287', '#4A5644', '#DCD3BE'],
  };

  const MOTIF_LABELS = {
    drop: '빗방울', wave: '물결', cloud: '구름', leaf: '잎', flower: '꽃',
    star: '별', sun: '햇살', snow: '눈송이', heart: '하트', mountain: '산',
    dot: '점', ring: '동그라미', dash: '선',
  };

  // 한글·영문·숫자 기준으로 단어를 나눕니다.
  function tokenize(text) {
    return text.split(/[^가-힣A-Za-z0-9]+/).filter(Boolean);
  }

  // 단어가 사전 항목으로 시작하는지 확인합니다.
  // 한 글자 항목은 조사 한 글자까지만 허용합니다 (예: '비가'는 되고 '비싸다'는 안 됨).
  function matchStem(token, stem) {
    if (!token.startsWith(stem)) return false;
    if (stem.length >= 2) return true;
    return token.length <= stem.length + 1;
  }

  function findStem(token, stems) {
    return stems.find((s) => matchStem(token, s)) || null;
  }

  // 사전 규칙별로 단어가 몇 번 나왔는지 셉니다.
  // skipNegated가 true면 '않았다', '못했다' 앞의 감정 단어는 세지 않습니다.
  function scoreRules(tokens, rules, skipNegated) {
    const hits = rules.map((rule) => ({ rule, count: 0, firstIndex: Infinity, words: [] }));
    tokens.forEach((tok, i) => {
      const next = tokens[i + 1] || '';
      const negated = skipNegated && (next.startsWith('않') || next.startsWith('못'));
      hits.forEach((h) => {
        if (negated || !findStem(tok, h.rule.stems)) return;
        h.count += 1;
        if (h.firstIndex === Infinity) h.firstIndex = i;
        if (!h.words.includes(tok)) h.words.push(tok);
      });
    });
    return hits
      .filter((h) => h.count > 0)
      .sort((a, b) => b.count - a.count || a.firstIndex - b.firstIndex);
  }

  // FNV-1a 해시: 같은 글자는 항상 같은 숫자가 나옵니다.
  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function countSentences(text) {
    return text.split(/[.!?。…\n]+/).map((s) => s.trim()).filter(Boolean).length;
  }

  /**
   * 일기 한 편을 분석해서 패턴을 만들 설계도를 돌려줍니다.
   */
  function analyze(rawText) {
    const text = String(rawText || '').trim();
    const tokens = tokenize(text);

    const moods = scoreRules(tokens, MOOD_RULES, true);
    const scenes = scoreRules(tokens, SCENE_RULES, false).slice(0, 3);

    const mainMood = moods[0] ? moods[0].rule : null;
    const subMood = moods[1] ? moods[1].rule : null;
    const paletteKey = mainMood ? mainMood.key : 'neutral';

    // 장면 단어가 없으면 무늬를 임의로 고르지 않고, 점·선 기본 무늬만 씁니다.
    const hasScene = scenes.length > 0;
    const mainMotif = hasScene ? scenes[0].rule.motif : 'dot';
    const accentMotifs = hasScene
      ? scenes.slice(1).map((s) => s.rule.motif)
      : ['ring', 'dash'];
    if (accentMotifs.length === 0) accentMotifs.push(mainMotif);

    const moodText = mainMood
      ? (subMood ? `${mainMood.label} (곁들임: ${subMood.label})` : mainMood.label)
      : '감정 단어 없음 (중립 색 사용)';

    const keywords = [...new Set([
      ...moods.flatMap((h) => h.words),
      ...scenes.flatMap((h) => h.words),
    ])].slice(0, 8);

    return {
      text,
      seed: hashString(text),
      paletteKey,
      secondKey: subMood ? subMood.key : null,
      moodLabel: mainMood ? mainMood.label : '중립',
      moodText,
      mainMotif,
      accentMotifs,
      scenes: scenes.map((s) => ({ key: s.rule.key, label: s.rule.label, motif: s.rule.motif })),
      keywords,
      // 글이 길수록 무늬 칸을 촘촘하게 나눕니다.
      cols: tokens.length <= 30 ? 4 : 6,
      stats: {
        tokenCount: tokens.length,
        sentenceCount: countSentences(text),
        exclaim: (text.match(/!/g) || []).length,
      },
    };
  }

  global.DiaryAnalyzer = { analyze, PALETTES, MOTIF_LABELS };
})(window);
