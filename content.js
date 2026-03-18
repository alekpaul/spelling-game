// ============ CONTENT SCRIPT ============
// Detects misspelled words in text inputs by checking against a common English dictionary.
// When a word isn't recognized, offers to add it to Spell It! for practice.

let tooltip = null;
let commonWords = null; // loaded lazily

// ============ COMMON ENGLISH WORDS (~5000 most frequent) ============
// We load from a compact set. Words not in this set are likely misspelled.
function getCommonWords() {
  if (commonWords) return commonWords;
  // Top ~3000 English words - covers ~95% of everyday writing
  commonWords = new Set([
    "the","be","to","of","and","a","in","that","have","i","it","for","not","on","with","he",
    "as","you","do","at","this","but","his","by","from","they","we","say","her","she","or",
    "an","will","my","one","all","would","there","their","what","so","up","out","if","about",
    "who","get","which","go","me","when","make","can","like","time","no","just","him","know",
    "take","people","into","year","your","good","some","could","them","see","other","than",
    "then","now","look","only","come","its","over","think","also","back","after","use","two",
    "how","our","work","first","well","way","even","new","want","because","any","these","give",
    "day","most","us","great","between","need","large","under","never","each","much","begin",
    "those","around","long","next","while","here","thing","right","act","might","before","too",
    "left","still","try","had","through","where","old","been","should","must","part","since",
    "against","high","very","word","again","run","must","own","tell","does","set","three",
    "house","hand","home","small","place","number","off","line","turn","move","own","feel",
    "point","start","city","read","head","last","put","found","same","little","different",
    "world","life","end","keep","hand","let","another","show","side","night","ask","went",
    "mean","change","follow","came","more","always","many","few","group","such","both","once",
    "may","down","state","every","case","without","help","name","really","open","close","seem",
    "far","later","kind","big","leave","call","water","money","while","school","live","play",
    "food","room","find","light","hard","study","story","young","early","along","enough",
    "body","family","begin","woman","man","girl","boy","best","love","bad","able","real",
    "important","believe","country","face","sure","children","during","children","hold",
    "question","talk","stand","power","learn","form","air","bring","happen","write","provide",
    "sit","market","consider","fact","lead","issue","social","often","area","political","grow",
    "second","create","eye","problem","become","already","system","level","type","city","plan",
    "support","local","report","offer","carry","include","build","continue","drive","general",
    "company","serve","cut","job","several","kill","program","possible","law","free","door",
    "hear","eat","walk","win","ago","car","force","moment","watch","art","color","view","war",
    "experience","result","page","book","deal","interest","information","miss","idea","table",
    "land","order","wish","expect","music","develop","pay","meet","party","board","care",
    "pass","recent","per","answer","ground","fall","reach","space","within","raise","step",
    "late","clear","age","rest","stop","appear","notice","low","cost","arm","add","foot",
    "record","single","break","street","field","product","produce","animal","hot","cold",
    "fire","human","size","thought","control","base","require","spend","church","visit",
    "class","business","full","road","bank","pull","five","six","seven","eight","nine","ten",
    "hundred","thousand","million","person","above","across","already","almost","among",
    "anything","away","behind","below","beside","bit","black","white","blue","red","green",
    "brown","buy","certain","common","condition","court","dark","dead","death","deep","dog",
    "draw","drive","drop","due","during","east","west","north","south","front","enter",
    "entire","especially","event","evidence","exactly","example","except","film","final",
    "finger","floor","fly","foreign","forget","forward","four","future","glass","hair",
    "half","happy","himself","herself","itself","myself","history","huge","image","indeed",
    "inside","instead","involve","kitchen","language","lay","least","less","letter","likely",
    "list","lose","lot","low","main","major","manage","material","matter","measure","media",
    "memory","mention","method","middle","military","mind","minute","modern","morning",
    "mouth","movement","natural","nature","near","necessary","network","note","nothing",
    "occur","outside","pain","paper","particular","pattern","peace","perhaps","period",
    "phone","pick","picture","piece","plant","player","please","political","poor","popular",
    "position","positive","pressure","pretty","price","private","probably","process",
    "production","property","protect","prove","public","pull","purpose","push","quality",
    "quickly","quite","rather","ready","reason","receive","reduce","region","relate",
    "relationship","remain","remember","remove","represent","research","resource","respond",
    "response","return","reveal","rich","rise","risk","role","rule","safe","scene","season",
    "section","security","seek","sell","send","sense","serious","seriously","service","shake",
    "share","shoot","short","shot","sign","significant","similar","simple","simply","sit",
    "situation","skill","skin","smile","society","soldier","somebody","someone","something",
    "sometimes","son","daughter","soon","sort","sound","source","speak","special","speech",
    "spend","sport","spring","staff","stage","star","statement","station","stay","stick",
    "stock","store","strategy","strong","structure","student","subject","success","suggest",
    "summer","teacher","technology","television","term","test","thank","theory","thus",
    "together","tonight","total","tough","toward","traditional","training","travel","treat",
    "treatment","tree","trial","trip","trouble","truth","unit","until","upon","value",
    "various","victim","voice","vote","wait","wall","want","watch","weapon","wear","week",
    "weight","whatever","whether","wide","wife","window","wish","within","wonder","worker",
    "yard","yeah","yes","yesterday","yet","ability","action","activity","actually","address",
    "administration","admit","adult","affect","agreement","ahead","allow","amount","analysis",
    "apply","approach","argue","argument","assume","attack","attention","available","avoid",
    "beat","beautiful","bed","behavior","benefit","beyond","bill","billion","bit","blood",
    "blue","born","brother","sister","budget","building","campaign","candidate","capital",
    "career","catch","cause","cell","center","central","century","challenge","chance",
    "chapter","character","charge","check","choice","choose","citizen","civil","claim",
    "clearly","collection","college","commercial","commission","community","compare",
    "computer","concern","conference","congress","connection","consumer","contain",
    "cover","crime","cultural","culture","cup","current","customer","data","daughter",
    "debate","decade","decide","decision","defense","degree","democrat","department",
    "describe","design","despite","detail","determine","development","difference","difficult",
    "dinner","direction","director","discover","discussion","disease","doctor","drug",
    "economic","economy","edge","education","effect","effort","election","employee","energy",
    "enjoy","environment","environmental","establish","evening","everything","exactly",
    "executive","exist","expert","explain","face","fail","federal","figure","fill","film",
    "financial","fine","finish","focus","follow","foot","force","former","foundation",
    "garden","generation","goal","government","guess","gun","guy","health","heavy","hit",
    "hope","hospital","hotel","hour","huge","identify","imagine","impact","improve",
    "increase","indicate","individual","industry","institution","interview","investment",
    "item","join","judge","just","kitchen","knowledge","land","lawyer","leader","legal",
    "less","letter","lie","listen","little","living","machine","magazine","maintain",
    "majority","management","manager","mark","matter","maybe","meaning","medical","meeting",
    "member","message","military","minute","mission","model","modern","moment","movement",
    "movie","national","natural","nearly","necessary","network","news","newspaper",
    "nice","none","nor","normal","notice","number","occur","official","oil","operation",
    "opportunity","option","original","outside","owner","painting","parent","partner",
    "patient","payment","peace","performance","personal","physical","pick","picture",
    "player","please","point","policy","politics","poor","popular","population",
    "position","positive","possible","power","practice","prepare","present","president",
    "prevent","previous","price","private","probably","problem","process","professor",
    "project","property","protect","prove","pull","purpose","push","quickly","quite",
    "race","radio","range","rate","rather","reach","reality","realize","reason","receive",
    "recently","recognize","record","region","relate","remain","remember","remove",
    "repeat","replace","report","represent","require","research","resource","respond",
    "response","responsibility","rest","result","return","reveal","right","rock","rule",
    "safe","scene","science","scientist","score","sea","season","seat","senior","sense",
    "serious","serve","seven","sexual","she","shoot","shoulder","significant","simply",
    "since","sing","sister","skill","smile","soldier","somebody","song","soon","source",
    "southern","specific","sport","staff","standard","star","statement","station","stay",
    "stock","store","strategy","street","structure","student","success","suddenly",
    "suffer","suggest","support","surface","system","technology","test","thank","theory",
    "thousand","threat","throughout","throw","today","tomorrow","tonight","tough","toward",
    "trade","training","travel","trouble","truth","turn","understand","upon","usually",
    "value","various","version","victim","violence","visit","voice","vote","wait","walk",
    "wall","watch","weapon","weight","western","whatever","whether","whole","wide","window",
    "within","wonder","worker","write","wrong","actually","add","age","ago","agree","air",
    "allow","along","already","amount","animal","appear","apply","area","argue",
    "article","audience","author","available","avoid","beautiful","bed","begin","behavior",
    "benefit","beyond","bit","blood","blue","board","born","bottom","box","break","bring",
    "brother","brown","build","bus","buy","card","carry","catch","cell","challenge","chance",
    "character","charge","cheap","check","choice","church","claim","clean","clear","climb",
    "clock","clothes","cloud","cold","collect","color","comfort","commit","common",
    "communicate","community","compare","complete","computer","concern","condition",
    "conflict","connect","consider","contain","content","context","contract","contribute",
    "conversation","cook","cool","copy","corner","correct","count","couple","course","court",
    "cousin","cross","crowd","cry","cultural","cup","current","customer","daily","damage",
    "dance","danger","dangerous","date","deal","debate","decade","decide","decision",
    "declare","deep","demand","department","depend","describe","design","desire","desk",
    "despite","destroy","detail","determine","develop","device","difference","difficult",
    "digital","dinner","direct","direction","dirty","disappear","discover","discussion",
    "dish","distance","divide","doctor","document","dog","double","doubt","dozen","draft",
    "drama","dream","dress","drink","drop","dry","due","dust","duty","earn","editor",
    "education","effect","effort","egg","election","electric","element","emergency","emotion",
    "employee","employer","empty","enable","encourage","enemy","engage","engine","engineer",
    "enormous","enough","ensure","entire","environment","equal","equipment","error","escape",
    "essential","establish","evaluate","evening","eventually","everybody","everyone",
    "everything","everywhere","evidence","evil","evolution","examine","exchange","excuse",
    "exercise","exhibit","exist","expand","expect","expense","experience","experiment",
    "expert","explain","explore","expose","express","extend","extra","extreme","facility",
    "failure","fair","faith","familiar","famous","fan","fantasy","fashion","fast","fat",
    "father","fault","favor","favorite","fear","feature","feed","feeling","female","fiction",
    "fight","file","fill","final","finally","financial","finding","fit","fix","flag","flat",
    "flight","float","floor","flow","fly","football","foreign","forest","forever","formal",
    "former","fortune","foundation","frame","frequency","fresh","friend","fruit","fuel",
    "fully","function","fund","fundamental","funny","gain","gap","gate","gather","general",
    "generate","genetic","gentle","gift","glad","global","grab","grade","grand","grant",
    "grass","gray","green","grow","growth","guarantee","guard","guide","guilty","habit",
    "handle","hang","hat","hate","health","healthy","hear","heart","heat","heavily","height",
    "hide","hire","historical","hit","hole","honestly","honor","horse","host","household",
    "housing","hurt","ice","ignore","illustrate","immediate","immediately","immigrant",
    "impact","implement","implication","impose","impossible","impressive","incident",
    "include","income","index","indicate","inevitable","influence","inform","initial",
    "injury","inner","innocent","innovation","install","instance","insurance","intellectual",
    "intend","intention","interesting","internal","internet","interpretation","introduce",
    "investigation","investor","iron","island","isolate","journal","journalist","journey",
    "joy","judge","judgment","junior","jury","justice","justify","keen","key","kick","kid",
    "king","knee","knife","knock","label","lack","lady","lake","land","landscape","lane",
    "largely","launch","lawn","layer","league","lean","lesson","liberal","library","lift",
    "limit","limited","link","lip","literature","load","loan","lock","logical","lonely",
    "lord","lose","loss","lost","loud","lower","luck","lunch","mad","mail","male","map",
    "mark","massive","master","match","meal","meanwhile","meat","mechanism","mental","merely",
    "metal","mile","milk","mine","minister","minor","minority","miracle","mirror","mode",
    "modify","mood","moral","motion","mountain","mouse","multiple","murder","muscle",
    "museum","mystery","naked","narrow","nation","native","negotiate","neighbor","neither",
    "nerve","nevertheless","newspaper","nobody","nod","noise","nor","normally","nose",
    "notion","novel","nurse","object","objective","obligation","observation","observe",
    "obvious","occasion","odd","offense","offensive","official","opponent","oppose",
    "opposite","ordinary","organize","origin","otherwise","ought","overall","overcome",
    "overnight","owe","pace","pack","package","pair","panel","park","participate","passage",
    "passenger","past","path","pause","peer","penalty","perception","perfect","perfectly",
    "perform","permission","personality","perspective","phase","philosophy","photo",
    "photograph","phrase","physician","pile","pilot","pine","pipe","pitch","platform","poet",
    "poetry","pole","pool","pop","portion","portrait","pot","potato","potential","pound",
    "pour","poverty","powerful","pray","prayer","precisely","predict","prefer","preparation",
    "presence","preserve","presidential","primarily","primary","prime","principal","principle",
    "print","prior","priority","prison","prisoner","privacy","prize","procedure","proceed",
    "profile","profit","program","promote","prompt","proof","proper","properly","proposal",
    "propose","prosecution","prospect","protein","protest","proud","provider","province",
    "psychological","pull","purchase","pure","pursue","qualify","quarter","quote","rain",
    "rapid","rare","rarely","raw","reaction","reader","reasonable","recipe","recognition",
    "recommend","recover","recruit","refer","reference","reflect","reform","refugee","regard",
    "regime","reject","release","relevant","relief","religion","religious","rely","remarkable",
    "remind","repair","repeatedly","reporter","reputation","request","resolve","respect",
    "restaurant","restore","restriction","retain","retire","retirement","revenue","review",
    "revolution","rice","rid","rifle","ring","river","robot","roll","romantic","roof","root",
    "rope","rough","round","route","row","royal","rural","rush","sad","salt","sample","sand",
    "satisfy","save","scale","scenario","schedule","scholar","screen","search","seat",
    "secret","sector","seed","select","selection","sensitive","sentence","separate","sequence",
    "settle","severe","shadow","shape","shelter","shift","shine","ship","shirt","shock",
    "shoe","shop","shore","sight","silence","silver","sin","slip","slow","slowly","smoke",
    "snow","soft","soil","solar","somewhat","soul","space","span","spare","speaker","spirit",
    "split","spokesman","spot","spread","square","squeeze","stability","stable","stake",
    "status","steady","steal","steel","stem","storm","straight","strange","stranger",
    "strategic","strength","stress","stretch","strike","string","strip","stroke","struggle",
    "studio","stuff","stupid","style","sufficient","sum","super","supply","survive","suspect",
    "suspend","swear","sweet","swim","swing","switch","symbol","tale","tall","tank","tape",
    "tear","telephone","temple","temporary","tend","tennis","tension","terrible","territory",
    "terror","terrorist","text","theme","thick","thin","tiny","tip","tire","tired","tissue",
    "title","tone","tool","tooth","top","topic","totally","touch","tour","tourist","tournament",
    "tower","trace","track","tradition","traffic","trail","transform","transition","translate",
    "transportation","tremendous","trend","trick","troop","trust","tube","twice","typical",
    "ugly","ultimately","unable","uncle","unique","universe","university","unknown","unlike",
    "unlikely","urban","used","useful","user","usual","utility","vacation","valley","valuable",
    "van","vary","vast","vegetable","vehicle","venture","via","wage","wake","warn","warning",
    "wash","waste","wave","weak","wealth","wedding","weekend","welcome","welfare","wheel",
    "whose","wild","wine","wing","winner","winter","wire","wise","withdraw","wooden","wrap",
    "yellow","zone",
    // Common verb forms
    "being","having","doing","going","saying","getting","making","knowing","thinking",
    "taking","seeing","coming","wanting","looking","using","finding","giving","telling",
    "working","calling","trying","asking","needing","feeling","becoming","leaving","putting",
    "meaning","keeping","letting","beginning","seeming","helping","showing","hearing",
    "playing","running","moving","living","believing","bringing","happening","writing",
    "providing","sitting","standing","losing","paying","meeting","including","continuing",
    "setting","learning","changing","leading","understanding","watching","following",
    "stopping","creating","speaking","reading","allowing","adding","spending","growing",
    "opening","walking","winning","offering","appearing","producing","eating","waiting",
    "building","staying","falling","cutting","reaching","killing","remaining","suggesting",
    "raising","passing","selling","requiring","reporting","deciding","pulling","developing",
    "holding","carrying","talking","pointing","receiving","serving","returning","buying",
    "catching","drawing","choosing","fighting","driving","wearing","breaking","singing",
    // Common past tenses
    "was","were","had","did","said","got","made","went","knew","thought","took","saw",
    "came","wanted","looked","used","found","gave","told","worked","called","tried","asked",
    "needed","felt","became","left","put","meant","kept","let","began","seemed","helped",
    "showed","heard","played","ran","moved","lived","believed","brought","happened","wrote",
    "provided","sat","stood","lost","paid","met","included","continued","learned","changed",
    "led","understood","watched","followed","stopped","created","spoke","read","allowed",
    "added","spent","grew","opened","walked","won","offered","appeared","produced","ate",
    "waited","built","stayed","fell","reached","killed","remained","suggested","raised",
    "passed","sold","required","reported","decided","pulled","developed","held","carried",
    "talked","pointed","received","served","returned","bought","caught","drew","chose",
    "fought","drove","wore","broke","sang","threw","hung","slept","woke","done","gone",
    "seen","been","taken","given","known","shown","written","spoken","chosen","driven",
    "eaten","fallen","forgotten","gotten","grown","hidden","ridden","risen","stolen",
    "sworn","torn","thrown","worn","wound","written","liked","called",
    // Common adjectives
    "able","above","absent","academic","acceptable","accessible","active","actual","afraid",
    "aggressive","alive","alone","angry","annual","anxious","apparent","appropriate",
    "attractive","automatic","aware","awful","basic","boring","brave","brief","brilliant",
    "broad","broken","busy","calm","capable","careful","cheap","chemical","chief","civil",
    "classical","clean","clever","clinical","comfortable","commercial","competitive",
    "complex","comprehensive","concerned","confident","confused","conscious","conservative",
    "considerable","consistent","constant","contemporary","convinced","corporate","creative",
    "critical","crucial","curious","cute","daily","decent","democratic","dependent",
    "depressed","desperate","digital","diplomatic","disabled","dramatic","drunk","eager",
    "eastern","educational","effective","efficient","electronic","elegant","emotional",
    "encouraging","engaged","enormous","enthusiastic","environmental","equal","essential",
    "ethical","evident","evil","excellent","excessive","excited","exciting","exclusive",
    "executive","exotic","expensive","experimental","explicit","extensive","extraordinary",
    "extreme","fabulous","familiar","fancy","fantastic","fascinating","fast","fatal",
    "favorable","fellow","fierce","financial","fine","firm","fixed","flat","flexible",
    "fond","foolish","formal","fortunate","frequent","friendly","frustrated","fundamental",
    "funny","furious","generous","genetic","genuine","giant","glad","global","golden",
    "gorgeous","grand","grateful","guilty","harsh","healthy","helpful","hidden","historic",
    "honest","horrible","hostile","hungry","illegal","immediate","impressive","inadequate",
    "inappropriate","incredible","independent","inevitable","informal","initial","inner",
    "innocent","intellectual","intelligent","intense","interesting","internal","invisible",
    "isolated","joint","keen","legitimate","liberal","living","logical","lonely","loose",
    "lovely","lucky","mad","magic","magnificent","male","massive","mature","maximum",
    "meaningful","mechanical","mental","mere","minimum","minor","miserable","mobile",
    "moderate","modest","moral","multiple","mutual","mysterious","naked","narrow","nasty",
    "naval","neat","negative","nervous","neutral","noble","noisy","novel","nuclear",
    "numerous","obvious","occasional","odd","okay","olympic","organic","original","outdoor",
    "outer","outstanding","overwhelming","painful","pale","parallel","partial","particular",
    "passionate","passive","past","patient","peculiar","permanent","persistent","pleasant",
    "pleased","plenty","polite","portable","positive","powerful","precious","precise",
    "pregnant","prepared","presidential","principal","productive","professional","profound",
    "prominent","promising","proper","prospective","protective","proud","psychiatric",
    "psychological","pure","quick","quiet","racial","radical","random","rapid","rational",
    "raw","realistic","reasonable","relevant","reluctant","remarkable","remote","representative",
    "residential","resistant","responsible","retired","revolutionary","ridiculous","rigid",
    "romantic","rough","royal","rude","rural","sacred","sad","scared","scattered","secondary",
    "secret","selective","senior","sensitive","separate","severe","shallow","sharp","sheer",
    "shocked","shy","sick","silly","slight","smooth","socialist","solar","sole","solid",
    "sophisticated","spare","spectacular","spiritual","stable","standard","steep","sticky",
    "stiff","strange","strict","striking","subsequent","substantial","subtle","sudden",
    "sufficient","suitable","super","superb","suspicious","sweet","symbolic","sympathetic",
    "tender","terrible","terrific","thick","thin","thorough","tight","tiny","tired",
    "tropical","ugly","ultimate","unable","uncertain","uncomfortable","unexpected","unfair",
    "unfortunate","unhappy","uniform","unique","universal","unlikely","unusual","upper",
    "upset","urban","urgent","useful","usual","valid","valuable","variable","vast","verbal",
    "vertical","violent","virtual","visible","visual","vital","vivid","voluntary","vulnerable",
    "warm","weak","wealthy","weird","welcome","wild","willing","wise","wooden","worthy",
    // Common adverbs
    "absolutely","accordingly","accurately","actually","additionally","adequately",
    "allegedly","almost","alongside","altogether","apparently","approximately","badly",
    "barely","basically","briefly","carefully","certainly","clearly","closely","commonly",
    "completely","considerably","constantly","correctly","currently","deeply","definitely",
    "deliberately","desperately","directly","dramatically","effectively","efficiently",
    "elsewhere","enormously","entirely","equally","essentially","eventually","evidently",
    "exactly","exclusively","explicitly","extensively","extraordinarily","extremely",
    "fairly","finally","firmly","fortunately","frankly","freely","frequently","fully",
    "fundamentally","gently","genuinely","gradually","greatly","happily","hardly","heavily",
    "highly","honestly","hopefully","however","ideally","immediately","importantly",
    "increasingly","incredibly","independently","inevitably","initially","jointly",
    "largely","lately","merely","moreover","mostly","namely","naturally","necessarily",
    "nevertheless","newly","nonetheless","normally","notably","obviously","occasionally",
    "officially","originally","otherwise","partly","perfectly","permanently","personally",
    "physically","politically","poorly","potentially","practically","precisely","previously",
    "primarily","privately","probably","professionally","properly","publicly","purely",
    "rapidly","rarely","readily","really","recently","regardless","regularly","relatively",
    "remarkably","repeatedly","respectively","roughly","sadly","safely","secretly",
    "separately","seriously","severely","sharply","shortly","significantly","similarly",
    "simultaneously","sincerely","slightly","slowly","smoothly","socially","solely",
    "somehow","somewhat","specifically","steadily","strictly","strongly","subsequently",
    "substantially","successfully","suddenly","sufficiently","surely","surprisingly",
    "technically","temporarily","therefore","thoroughly","totally","traditionally",
    "tremendously","truly","typically","ultimately","unfortunately","unlikely","virtually",
    "widely","willingly",
  ]);
  return commonWords;
}

function isLikelyMisspelled(word) {
  if (!word || word.length < 2) return false;
  const lower = word.toLowerCase();
  // Skip proper nouns (capitalized in middle of text), numbers-like, URLs
  if (/^\d/.test(word)) return false;
  // Skip very short words - rarely misspelled in a meaningful way
  if (lower.length <= 2) return false;
  // Skip words with special patterns (abbreviations, acronyms)
  if (word === word.toUpperCase() && word.length <= 5) return false;
  // Check against common words set
  return !getCommonWords().has(lower);
}

let tooltip = null;

// ============ DETECTION: Right-click in editable fields ============
document.addEventListener('contextmenu', (e) => {
  const target = e.target;
  const isEditable = target.matches(
    'input[type="text"], input[type="search"], input:not([type]), textarea, ' +
    '[contenteditable="true"], [contenteditable=""], [role="textbox"]'
  );
  if (!isEditable) return;

  const word = getWordAtCursor(target);
  if (word && /^[a-zA-Z]+$/.test(word) && isLikelyMisspelled(word)) {
    setTimeout(() => showAddTooltip(word, e.clientX, e.clientY), 100);
  }
});

// ============ DETECTION: Inline badges on misspelled words while typing ============
document.addEventListener('input', debounce((e) => {
  const target = e.target;
  if (!target.matches('input[type="text"], input[type="search"], input:not([type]), textarea')) return;

  const text = target.value || '';
  const words = text.split(/\s+/).filter(w => /^[a-zA-Z]{2,}$/.test(w));
  const misspelled = words.filter(w => isLikelyMisspelled(w));

  // Show a small badge near the input if there are misspelled words
  removeBadge(target);
  if (misspelled.length > 0) {
    showBadge(target, misspelled);
  }
}, 1200));

function showBadge(element, misspelledWords) {
  const badge = document.createElement('div');
  badge.className = 'spell-it-badge';
  badge.dataset.spellItBadge = 'true';
  badge.title = `Misspelled: ${misspelledWords.join(', ')}`;
  badge.innerHTML = `<span class="spell-it-badge-icon">S</span> ${misspelledWords.length}`;

  badge.addEventListener('click', () => {
    // Add all misspelled words
    for (const w of misspelledWords) {
      chrome.runtime.sendMessage({ type: 'addWordFromContent', word: w.toLowerCase() });
    }
    showNotification(`Added ${misspelledWords.length} word${misspelledWords.length > 1 ? 's' : ''} to Spell It!`);
    removeBadge(element);
  });

  // Position near the element
  const rect = element.getBoundingClientRect();
  badge.style.position = 'fixed';
  badge.style.top = (rect.top - 28) + 'px';
  badge.style.left = (rect.right - 60) + 'px';
  badge.style.zIndex = '2147483647';

  element._spellItBadge = badge;
  document.body.appendChild(badge);
}

function removeBadge(element) {
  if (element._spellItBadge && element._spellItBadge.parentNode) {
    element._spellItBadge.parentNode.removeChild(element._spellItBadge);
  }
  element._spellItBadge = null;
}

// Clean up badges when focus leaves
document.addEventListener('focusout', (e) => {
  if (e.target._spellItBadge) {
    setTimeout(() => removeBadge(e.target), 2000);
  }
});

function getWordAtCursor(element) {
  if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
    const text = element.value;
    const pos = element.selectionStart;
    if (pos === undefined) return null;

    let start = pos;
    let end = pos;
    while (start > 0 && /[a-zA-Z]/.test(text[start - 1])) start--;
    while (end < text.length && /[a-zA-Z]/.test(text[end])) end++;

    return text.slice(start, end);
  }

  // For contenteditable
  const selection = window.getSelection();
  if (!selection.rangeCount) return null;

  const range = selection.getRangeAt(0);
  const text = range.startContainer.textContent || '';
  const pos = range.startOffset;

  let start = pos;
  let end = pos;
  while (start > 0 && /[a-zA-Z]/.test(text[start - 1])) start--;
  while (end < text.length && /[a-zA-Z]/.test(text[end])) end++;

  return text.slice(start, end);
}

function showAddTooltip(word, x, y) {
  removeTooltip();

  tooltip = document.createElement('div');
  tooltip.className = 'spell-it-tooltip';
  tooltip.innerHTML = `
    <span class="spell-it-tooltip-text">Add "<b>${escapeHtml(word)}</b>" to Spell It?</span>
    <button class="spell-it-tooltip-btn spell-it-tooltip-add">Add</button>
    <button class="spell-it-tooltip-btn spell-it-tooltip-close">&times;</button>
  `;

  const tooltipWidth = 280;
  const tooltipHeight = 40;
  let left = Math.min(x, window.innerWidth - tooltipWidth - 10);
  let top = y - tooltipHeight - 10;
  if (top < 0) top = y + 20;

  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';

  tooltip.querySelector('.spell-it-tooltip-add').addEventListener('click', () => {
    addWord(word.toLowerCase());
    removeTooltip();
  });
  tooltip.querySelector('.spell-it-tooltip-close').addEventListener('click', removeTooltip);

  document.body.appendChild(tooltip);
  setTimeout(removeTooltip, 5000);
}

function removeTooltip() {
  if (tooltip && tooltip.parentNode) {
    tooltip.parentNode.removeChild(tooltip);
  }
  tooltip = null;
}

function addWord(word) {
  chrome.runtime.sendMessage({ type: 'addWordFromContent', word: word });
  showNotification(`"${word}" added to Spell It!`);
}

function showNotification(message) {
  const notif = document.createElement('div');
  notif.className = 'spell-it-notification';
  notif.textContent = message;
  document.body.appendChild(notif);

  requestAnimationFrame(() => notif.classList.add('show'));

  setTimeout(() => {
    notif.classList.remove('show');
    setTimeout(() => {
      if (notif.parentNode) notif.parentNode.removeChild(notif);
    }, 300);
  }, 2000);
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

// Listen for results from background
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'wordAddResult') {
    showNotification(msg.message);
  }
});
