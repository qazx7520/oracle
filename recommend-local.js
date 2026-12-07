'use strict';

const WakaLocal = (() => {
  const MAX_INPUT=500;
  // Match stems in Korean and Japanese, then rank the non-negated matches.
  const EMOTIONS={
    설렘:/기대|설레|설렘|두근|기다려져|わくわく|ワクワク|楽しみ|期待|ときめ|胸が躍/gu,
    그리움:/그리[워움운]|그립|보고\s*싶|생각나|懐かし|なつかし|会いた|逢いた|恋し/gu,
    슬픔:/슬[프픔퍼픈]|서럽|서글|울적|눈물|悲し|かなしい|落ち込|涙/gu,
    희망:/희망|용기|해낼|잘\s*될|다시\s*만나|希望|前向き|きっとうまく|また会え/gu,
    외로움:/외롭|외로[움워운]|쓸쓸|고독|寂し|淋し|さびし|さみし|孤独|ひとりぼっち/gu,
    행복:/기[쁘쁨뻐쁜]|행복|즐겁|즐거|뿌듯|嬉し|うれし|喜び|幸せ|楽しかっ/gu,
    불안:/불안|걱정|초조|긴장|두려|두렵|무서|不安|心配|緊張|怖[いく]|心細/gu,
    평온:/차분|평온|평화|안심|편안|고요|마음이\s*놓|穏やか|落ち着|安心|静か|のどか/gu
  };
  const TOPICS={
    travel:{pattern:/여행|여행길|旅行|旅立|旅先/gu,label:['여행길','旅路']},
    study:{pattern:/유학|留学/gu,label:['유학','留学']},
    friend:{pattern:/친구|벗|友達|友人/gu,label:['친구','友人']},
    family:{pattern:/가족|부모|엄마|아빠|형제|자매|家族|両親|母親|父親|兄弟|姉妹/gu,label:['가족','家族']},
    start:{pattern:/새\s*생활|새(로운)?\s*(시작|도시|학교|직장|곳)|새\s*출발|첫\s*(출근|등교)|이사|유학|졸업|新生活|新しい(職場|学校|街|環境|暮らし)|引っ越|留学|卒業/gu,label:['새 출발','新しい生活']},
    people:{pattern:/가족|부모|엄마|아빠|친구|동료|연인|사랑|家族|両親|友人|友達|恋人|仲間|片思い/gu,label:['가까운 사람','身近な人']},
    romance:{pattern:/짝사랑|연인|고백|좋아하는\s*사람|片思い|恋人|告白|好きな人/gu,label:['사랑의 마음','恋心']},
    apart:{pattern:/떨어져|떨어졌|헤어|멀리|떠나|이별|離れ|遠く|別れ|会え[なず]/gu,label:['떨어져 지냄','離れて過ごすこと']},
    place:{pattern:/고향|옛\s*(동네|집|기차역|역|학교|길|거리)|철거|사라진\s*(곳|장소|집|역)|故郷|ふるさと|地元|昔の(街|家|駅|道)|取り壊|なくなった(駅|場所|家)/gu,label:['장소의 기억','場所の記憶']},
    alone:{pattern:/혼자|혼밥|한\s*사람도\s*없|아무도\s*없|ひとり|一人|誰もい[なず]/gu,label:['홀로 보내는 시간','一人で過ごす時間']},
    milestone:{pattern:/합격|성공|축하|좋은\s*소식|승진|合格|成功|お祝い|いい知らせ|昇進/gu,label:['기쁜 소식','うれしい知らせ']},
    direction:{pattern:/낯선|어떻게\s*될|어디로|모르겠|앞날|慣れない|どうなる|行き先|先が見え/gu,label:['낯선 앞날','先の見えない状況']},
    weather:{pattern:/비(가|는)?\s*(그쳤|그친|갠)|안개|맑은\s*하늘|바람이\s*(?:불|잔잔)|雨上がり|雨が上が|霧|晴れた空|風(?:が吹|の音|景|が止)/gu,label:['날씨와 풍경','天気と風景']},
    night:{pattern:/달빛|밤하늘|잠들지\s*못|달을\s*보|月明かり|夜空|眠れ|月を見/gu,label:['밤의 풍경','夜の景色']}
  };
  const EMOTION_JA={설렘:'ときめき',그리움:'恋しさ',슬픔:'悲しみ',희망:'希望',외로움:'孤独',행복:'喜び',불안:'不安',평온:'安らぎ'};
  const SPECIFIC_TOPICS=new Set(['study','start','place','milestone','weather','family','friend']);
  const CLAUSE_BREAK=/(?:[\n。！!？?、,.;；]+|그런데|그러나|다만|하지만|지만|는데도?|면서도|반면|一方で|けれど(?:も)?|けど|しかし|のに|とはいえ)/u;
  const NEGATED_BEFORE=/(?:^|\s)(?:안|못)\s*$|(?:아닌|아니라)\s*$/u;
  const NEGATED_AFTER=/^\s*(?:(?:하다|하진|하진\s*않|하다고|하다는|한|해|이란|이진|이|을|를|은|는|도|에)?\s*(?:건|것은|생각은|편은)?\s*(?:하지\s*않|하진\s*않|지\s*않|지\s*못|아니|없|안\s*(?:되|돼|해|하|들|느껴))|(?:だ|な|と)?\s*(?:いうより|というわけではな|ほどではな|じゃ\s*(?:な|ありま)|で(?:は|も)?\s*(?:な|ありま)|(?:は|も|が)?\s*な(?:い|く|かった)|く(?:は|も)?\s*(?:な|ありま)|(?:し|して|には|が)?\s*(?:ていな|ていません|ません)|(?:た|し)くな(?:い|かった)))/u;
  const SAFETY_SIGNAL=/죽고\s*싶|자살하고\s*싶|자해하고\s*싶|목숨을\s*끊고\s*싶|消えた(?:い|く)|死にた(?:い|く)|自殺した(?:い|く)|自傷した(?:い|く)/gu;

  // The evidence phrase must still occur in the current card. The two glosses
  // describe the cited verse, while the scene and mood lists guide matching.
  const NOTES=[
    [1,['milestone'],'をとめの姿','구름길을 막아 춤추는 이의 모습을 조금 더 붙들고 싶은 마음이 담겨 있어요.','雲の通い路を閉ざし、舞う乙女の姿をもう少しとどめたい心が詠まれています。'],
    [2,['romance'],'恋ぞつもりて 淵となりける','산에서 흘러내리는 강물이 깊은 소를 이루듯 사랑이 쌓여 깊어졌다고 노래해요.','山から流れる川が深い淵をなすように、恋心が積もって深まったと詠みます。',{requires:'romance'}],
    [7,['romance'],'色に出でにけり','감추던 사랑이 얼굴빛에 드러나 주위에서도 알아차립니다.','忍んでいた恋が顔色に表れ、周りの人にも気づかれます。',{requires:'romance'}],
    [11,['family','people','apart','night'],'三笠の山','먼 곳에서 바라본 달이 가스가의 미카사산에 떠오르던 달을 떠올리게 합니다.','遠くから見上げた月が、春日の三笠の山に出た月を思い出させます。'],
    [12,['study','start','apart','family','people'],'まつとし聞かば 今帰り来む','떠나는 사람은 기다린다는 말을 들으면 곧 돌아오겠다고 노래해요.','旅立つ人は、待っていると聞けばすぐに帰ろうと詠みます。',{moods:['그리움','설렘','희망','외로움'],bridge:true,contextOnly:['start','apart']}],
    [17,['place'],'花ぞ昔の','낯익은 곳의 꽃향기가 옛날을 떠올리게 하고, 사람의 마음은 알 수 없다고 노래합니다.','なじみの場所の花の香りが昔を呼び起こし、人の心は分からないと詠みます。'],
    [21,['weather'],'鳴く鹿','깊은 산 단풍 속에서 들려오는 사슴 울음이 가을의 쓸쓸함을 드러냅니다.','奥山の紅葉の中で聞こえる鹿の声に、秋の悲しさが表れます。'],
    [23,['night'],'千々に物こそ','달을 바라보는 순간 온갖 생각이 밀려오고, 시인은 자신만의 가을이 아님을 되새깁니다.','月を見てさまざまな物思いが押し寄せ、秋は自分だけのものではないと振り返ります。'],
    [31,['travel','start','apart'],'行くも帰るも 別れつつ','오사카 고개의 관문에서 오가는 사람들이 거듭 헤어지는 모습을 노래해요.','逢坂の関で、行く人も帰る人も別れを重ねる姿を詠みます。',{association:['설렘','travel']}],
    [32,['people','start'],'若菜つむ','봄 들에서 그대를 위해 어린 나물을 뜯는 동안 소매에 눈이 내립니다.','春の野で相手のために若菜を摘む間、袖に雪が降りかかります。'],
    [38,['family','people','apart'],'われても末に','바위에 부딪혀 갈라지는 급류에 헤어짐을 빗대며, 훗날 다시 만날 것을 바랍니다.','岩にせき止められて分かれる流れに別れを重ね、いつかの再会を願います。'],
    [43,['friend','people','apart','alone'],'友ならなくに','오래된 다카사고의 소나무 앞에서 옛 벗의 빈자리를 헤아립니다.','高砂の古い松を前に、昔の友がいない寂しさを思います。',{association:['그리움','people']}],
    [44,['alone','place'],'人こそ見えね','사람의 발길이 없는 덩굴 우거진 집에도 가을은 찾아옵니다.','人の姿が見えない草の茂った家にも、秋は訪れます。'],
    [51,['study','start','weather'],'夏来にけらし','카구야마에 널린 흰 옷에서 봄이 지나고 여름이 온 기척을 알아차립니다.','香具山に干された白い衣から、春が過ぎて夏が来た気配を感じ取ります。',{association:['설렘','start']}],
    [60,['milestone','place'],'八重桜','옛 나라 도읍의 겹벚꽃이 오늘 궁궐을 환히 물들이는 모습을 노래합니다.','かつての奈良の都の八重桜が、今日の宮中を華やかに彩る様子を詠みます。'],
    [62,['direction','start'],'ゆくへも知らぬ 恋の道かも','노를 잃고 방향을 알 수 없는 배에, 앞날을 알 수 없는 사랑을 빗댑니다.','かじを失って行き先の分からない舟に、先の見えない恋を重ねます。'],
    [63,['night','people'],'衛士のたく火','밤에 타오르고 낮에 잦아드는 경비병의 불에 마음의 시름을 겹쳐 놓았습니다.','夜に燃え、昼に消えてゆく衛士の火に、尽きない物思いを重ねます。'],
    [75,['weather'],'宇治の川霧','새벽 우지강의 안개가 군데군데 걷히면서 여울의 어살 말뚝이 모습을 드러냅니다.','明け方の宇治川の霧がところどころ晴れ、瀬の網代木が現れます。'],
    [79,['weather','night'],'影のさやけさ','가을바람에 길게 흐르는 구름의 틈 사이로 맑은 달빛이 비칩니다.','秋風にたなびく雲の切れ間から、澄んだ月の光がこぼれます。',{contextOnly:['weather','night']}]
  ];

  const length=text=>[...text].length;
  function labels(clauses,patterns){
    const matched=new Map(),negated=new Set();
    for(const [label,pattern] of Object.entries(patterns)){
      for(const [clauseIndex,clause] of clauses.entries()){
        for(const found of clause.matchAll(pattern)){
          const before=clause.slice(0,found.index);
          const after=clause.slice(found.index+found[0].length);
          if(NEGATED_BEFORE.test(before)||NEGATED_AFTER.test(after)){
            negated.add(label);
            continue;
          }
          const previous=matched.get(label);
          matched.set(label,{count:(previous?.count||0)+1,clauseIndex,position:found.index});
        }
      }
    }
    return {matched,negated};
  }

  function reasonsFor(match,moods,topics){
    const joinKo=items=>items.length<2?items[0]:items.slice(0,-1).join(', ')+' 그리고 '+items.at(-1);
    const emotionJa=moods.map(mood=>EMOTION_JA[mood]).join('と');
    const situation=match.situations[0]||[...topics][0];
    const scene=situation?TOPICS[situation].label:null;
    const quote='「'+match.phrase+'」';
    const shareBridge=match.bridge&&topics.has('family')&&topics.has('start')&&moods.includes('설렘');
    if(shareBridge&&(moods.includes('그리움')||moods.includes('외로움'))){
      const study=topics.has('study');
      const beginKo=study?'유학을 앞둔':'새 출발을 앞둔';
      const beginJa=study?'留学を前にした':'新生活を前にした';
      const familyKo=moods.includes('그리움')?'가족을 보고 싶은 마음을':'가족과 떨어져 느끼는 외로움을';
      const familyJa=moods.includes('그리움')?'家族に会いたい気持ち':'家族と離れて感じる寂しさ';
      return {
        ko:`${beginKo} 설렘과 ${familyKo}, 길을 떠나면서도 돌아올 날을 떠올리는 이 와카에 겹쳐 읽을 수 있어요. ${quote}는 기다린다는 말을 들으면 곧 돌아오겠다는 뜻이에요.`,
        ja:`${beginJa}楽しみと${familyJa}を、旅立ちながら帰る日を思うこの歌に重ねて読めます。${quote}は、待っていると聞けばすぐに帰るという意味です。`
      };
    }
    const sceneLabels=scene&&!moods.length?match.situations.map(key=>TOPICS[key].label):scene?[scene]:[];
    const contextKo=joinKo([...sceneLabels.map(([ko])=>ko),...moods]);
    const contextJa=[...sceneLabels.map(([,ja])=>ja),emotionJa].filter(Boolean).join('や');
    return {
      ko:`${match.ko} 문장에서 읽은 ${contextKo}에 ${quote}의 장면을 겹쳐 읽어 보세요.`,
      ja:`${match.ja}${contextJa}を思いながら、${quote}の情景を重ねて読んでみてください。`
    };
  }

  function recommend(text,cards){
    const source=text.trim();
    if(!source||length(text)>MAX_INPUT)return {status:'invalid'};
    const clauses=source.normalize('NFKC').split(CLAUSE_BREAK);
    if(labels(clauses,{risk:SAFETY_SIGNAL}).matched.size)return {status:'support'};
    const emotions=labels(clauses,EMOTIONS);
    const moods=[...emotions.matched].sort(([,a],[,b])=>
      b.count-a.count||b.clauseIndex-a.clauseIndex||b.position-a.position
    ).slice(0,3).map(([mood])=>mood);
    const topics=new Set(labels(clauses,Object.fromEntries(Object.entries(TOPICS).map(([key,value])=>[key,value.pattern]))).matched.keys());
    if(!moods.length&&emotions.negated.size)return {status:'uncertain'};

    let best;
    for(const [deckId,scenes,phrase,ko,ja,{requires,association,moods:related=[],bridge=false,contextOnly}={}] of NOTES){
      const card=cards.get(deckId);
      if(!card||card.browseOnly||!card.original.includes(phrase)||requires&&!topics.has(requires))continue;
      if(emotions.negated.has(card.tag)&&!emotions.matched.has(card.tag))continue;
      const situations=scenes.filter(scene=>{
        if(!topics.has(scene))return false;
        // The specific cue already accounts for its broader category.
        if(scene==='people'&&(scenes.includes('family')&&topics.has('family')||scenes.includes('friend')&&topics.has('friend')))return false;
        return !(scene==='start'&&scenes.includes('study')&&topics.has('study'));
      });
      const covered=new Set([card.tag]);
      if(association&&topics.has(association[1]))covered.add(association[0]);
      if(bridge&&topics.has('start')&&(topics.has('family')||topics.has('apart'))){
        for(const mood of related)covered.add(mood);
      }
      const moodScore=moods.reduce((total,mood,index)=>total+(covered.has(mood)?[6,4,2][index]:0),0);
      if(!moodScore&&(moods.length||!contextOnly?.every(topic=>topics.has(topic))))continue;
      const score=moodScore+situations.reduce((total,scene)=>total+(SPECIFIC_TOPICS.has(scene)?3:2),0);
      if(!best||score>best.score)best={deckId,phrase,ko,ja,situations,score,bridge};
    }
    if(!best)return {status:'uncertain'};
    return {
      status:'ok',
      primaryMood:moods[0]||null,
      secondaryMoods:moods.slice(1),
      situations:[...topics],
      recommendation:{deckId:best.deckId,phrase:best.phrase,reasons:reasonsFor(best,moods,topics)}
    };
  }

  return {MAX_INPUT,length,recommend};
})();

if(typeof module!=='undefined')module.exports=WakaLocal;
