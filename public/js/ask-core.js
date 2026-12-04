/* Ask Fursat core: turns what a guest types into an answer. Pure logic (no DOM), so it runs in the browser and in node tests.
   FKAsk.answer(text, items, {mode}) -> {type, title, lead, items, ctas, chips, fine, mode, sig}
   type: dishes | route | info | talk | fallback | empty.  Words live in LEX (one list, edit here); facts we do not have (calories, gluten, wifi...) never get a made-up answer:
   they go to the team. Dish results come only from `items` (menu.json rows that passed the food.json / drinks.json check). */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory();else root.FKAsk=factory()})(typeof self!=="undefined"?self:this,function(){
"use strict";
var WA="919059670033";
function waUrl(t){return"https://wa.me/"+WA+"?text="+encodeURIComponent(t)}
/* ---------- text clean-up ---------- */
var EMO={0x1F336:"spicy",0x1F525:"spicy",0x2764:"love",0x1F60D:"love",0x1F970:"love",0x1F495:"love",0x1F496:"love",0x1F618:"love",0x1F37A:"beer",0x1F37B:"beer",0x1F942:"wine",0x1F377:"wine",0x1F378:"cocktail",0x1F379:"mocktail",0x1F355:"pizza",0x1F354:"burger",0x2615:"coffee",0x1F370:"dessert",0x1F382:"birthday",0x1F366:"ice cream",0x1F957:"salad",0x1F357:"chicken",0x1F356:"mutton",0x1F364:"prawn",0x1F41F:"fish",0x1F966:"veg",0x1F35C:"noodles",0x1F35B:"biryani",0x1F35A:"rice",0x1F964:"soft drink",0x1F476:"kids",0x1F46A:"family",0x1F924:"hungry",0x1F634:"tired",0x1F622:"sad",0x1F62D:"sad",0x1F37D:"menu",0x1F6D2:"order"};
function norm(t){
  t=String(t||"").toLowerCase().replace(/[\u2019\u2018`]/g,"'");
  t=t.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu,function(c){return" "+(EMO[c.codePointAt(0)]||"")+" "});
  t=t.replace(/\bnon[\s.\-_]*veg(etarian)?\b/g," nonveg ").replace(/\bn\.?v\b/g," nonveg ").replace(/\bpure[\s-]*veg\b/g," veg ")
     .replace(/\bb'?day\b/g," birthday ").replace(/&/g," and ").replace(/\bu\b/g," you ").replace(/\bur\b/g," your ")
     .replace(/\bwi[\s-]*fi\b/g," wifi ").replace(/\bice[\s-]*cream\b/g," icecream ").replace(/\b(\d+)\s*k\b/g,function(m,n){return String(+n*1000)});
  t=t.replace(/[^a-z0-9'\u20b9/ ]+/g," ").replace(/\s+/g," ").trim();
  return t}
function stem(w){
  if(w.length<4||/\d/.test(w))return w;
  if(/ies$/.test(w))return w.slice(0,-3)+"y";
  if(/(ch|sh|x|ss|z)es$/.test(w))return w.slice(0,-2);
  if(/ss$|us$|is$/.test(w))return w;
  if(/s$/.test(w))return w.slice(0,-1);
  return w}
function toks(t){return norm(t).split(" ").filter(Boolean).map(stem)}
/* ---------- the word lists ---------- */
function L(s){return s.split("|")}
var STOP={};L("i|im|i'm|am|a|an|the|and|or|for|with|me|my|to|of|in|it|its|it's|is|some|something|want|wanna|feel|feeling|like|looking|need|give|show|find|please|pls|plz|can|could|you|your|we|us|have|has|get|got|do|does|what|whats|what's|which|any|eat|eating|food|dish|dishe|good|tonight|today|now|here|there|option|item|list|under|below|than|less|rs|inr|rupee|more|very|really|bit|also|just|plus|then|so|too|hey|hi|hello|ok|okay|yes|no|not|don't|dont|ya|yaar|bhai|bro|sir|madam|fursat|ask|tell|will|would|should|going|go|come|bring|take|got|let|lets|let's|ill|i'll|can't|cant|how|when|where|why|who|that|this|these|those|want|one|two|three|four|five|six|up|upto|max|budget|about|around|only|all|day|time|but|if|be|at|on|by|from|are|was|were|ke|ka|ki|hai|ho|chahiye|kuch|mujhe|mere|aur|bhi|na|toh|to|ni|naku|undi|kavali").forEach(function(w){STOP[w]=1});
/* signal phrases. Each phrase list is matched on whole words (plurals are stemmed). Hinglish and Telugu words sit beside the English ones. */
var LEX={
 veg:L("veg|vegetarian|veggie|vegetable|plant based|shakahari|no meat|without meat|meatless|pure veg|only veg"),
 nonveg:L("nonveg|non vegetarian|meat|chicken|mutton|lamb|fish|prawn|seafood|egg|kodi|chepa|royyalu|keema|kheema|tangdi|kebab|kabab|murgh|gosht|boti|bone"),
 special_diet:L("vegan|jain|eggless|no egg|no onion|no garlic|satvik|sattvic|no dairy|dairy free|lactose|halal|kosher|gluten|gluten free|glutenfree|celiac|allergy|allergic|allergen|nut free|nuts allergy|peanut allergy|intolerant|intolerance"),
 nutrition:L("clarioe|calary|calory|kalori|kalories|calorie|calories|kcal|macros|macro|nutrition|nutritional|carb|carbs|low carb|keto|sugar free|low fat|oil less|oilless|oil free|less oil|no oil|without oil|low oil|zero oil|diabetic|diabetes|cholesterol|bp|sodium|weight loss|lose weight"),
 spicy:L("spicy|spice|fiery|kick|hot and spicy|very hot|extra hot|karam|teekha|tikha|tikhaa|mirchi|chilli|chili|guntur|masaledar|jhal|ghatu|khara|ugra|burn"),
 mild:L("mild|less spicy|not spicy|no spice|non spicy|low spice|kids spice|bland|less spice|zero spice"),
 hungry:L("hungry|starving|famished|heavy|filling|full meal|meal|big appetite|stomach filling|stomach full|fill my stomach|fill my belly|pet bhar|bhook|bhookh|bhuk|aakali|lunch|dinner|supper|thali|main course|main|tummy full|belly full|hunger|craving|stomach|tummy|belly|hungry hungry|heavy meal|satisfying"),
 comfort:L("rain|rainy|raining|monsoon|barish|baarish|varsham|cold weather|winter|sardi|cosy|cozy|comfort|comfort food|feeling low|sad|tired|stressed|stress|homesick|home food|ghar ka|mood off|bored|boredom|lonely|fever|sick|unwell|headache"),
 sweet:L("sweet|dessert|cake|chocolate|choco|treat|meetha|mithai|icecream|pastry|brownie|cheesecake|sugar|sweet tooth|pudding|mishti|chocolaty|cream|kheer|halwa|gulab jamun"),
 coffee:L("coffee|latte|espresso|cappuccino|americano|mocha|caffeine|wake up|frappe|cold coffee|filter coffee|kaapi|kapi|flat white|macchiato|caffeinated"),
 tea:L("tea|chai|chaay|masala tea|green tea|iced tea|cutting chai|black tea|assam"),
 cool:L("cool|chilled|chill|thanda|refresh|refreshing|thirsty|thirst|pyaas|summer|heat|hot weather|garmi|beat the heat|something cold|cool drink|cooler|mocktail|mocktel|moctail|mocktial|virgin|juice|lime|lemonade|nimbu|soda|sip|sipper|ice|iced|dahaga|daaham"),
 soft:L("soft|soft drink|softdrink|cold drink|cooldrink|aerated|fizzy|coke|pepsi|cola|thum|thums up|sprite|fanta|limca|tonic|ginger ale|water|bottle water|mineral water|diet coke|canned|canned juice|fresh juice|packaged"),
 shake:L("shake|milkshake|milk shake|thick shake|smoothie|frappe|lassi|buttermilk|milk"),
 energy:L("energy|energy drink|red bull|redbull|boost|pick me up|power|energetic|stamina|gym|workout|post workout|pre workout|energise|energize|tired and need|wake me up|caffeine boost|sleepy"),
 light:L("light|healthy|health|diet|dieting|salad|fit|fitness|lean|low cal|low calorie|steamed|grilled|boiled|nutritious|clean eating|detox|greens|green|bowl|sprout|oats|wellness"),
 protein:L("protein|high protein|proteins|muscle|bulking|gym diet|protein rich|egg white|lean protein|protein bowl|whey"),
 breakfast:L("breakfast|morning|brunch|omelette|omelet|french toast|early|savera|nashta|tiffin|all day breakfast|toast|pancake"),
 kids:L("kid|child|children|baby|toddler|little one|bachcha|bacchon|chota|junior|kids menu|small kid|pillalu|chinna"),
 snack:L("snack|starter|appetizer|appetiser|finger|munch|munchie|bite|bar bite|chakna|tidbit|nibble|small plate|tapas|quick bite|side|sides|sharing plate|tikki|pakoda|pakora|fry|fries|crispy|crunchy|chaat"),
 party:L("party|friend|group|sharing|share|celebrate|celebration|gang|get together|gathering|platter|hangout|hang out|buddy|squad|team lunch|office lunch|office|office party|team outing|colleague|kitty|birthday|bachelor|reunion|farewell|treat party|potluck"),
 romantic:L("romantic|romance|date|date night|dinner date|couple|lover|husband wife|husband and wife|wife|hubby|husband|spouse|partner|girlfriend|boyfriend|gf|bf|anniversary|valentine|candle light|candlelight|proposal|propose|table for two|sweetheart|honeymoon|bae|soulmate|special someone|love birds|lovebird|date spot"),
 family:L("family|parent|mom|mother|dad|father|grandparent|grandma|grandpa|relative|in law|inlaws|elder|joint family|whole family|big family|family dinner|family lunch|aunty|uncle|cousin|ammamma|nanna|amma"),
 vibe:L("vibe|vibes|good vibes|masti|fun|enjoy|enjoyment|lit|cheers|mood|chill vibes"),
 rock:L("rock|lets rock|let's rock|rock on|rocking|rockstar|rock it|party mood|full josh|josh|dhamaal|kaka|jhakaas|mass"),
 love:L("love|love you|luv you|i love you|luv|ilu|loved it|awesome|amazing|wonderful|superb|great job|well done|best restaurant|you are great|you are the best|good bot|fantastic|brilliant|mast|bagundi"),
 hello:L("hi|hii|hiii|hello|hey|heyy|hola|namaste|namaskaram|good morning|good afternoon|good evening|yo|sup"),
 thanks:L("thanks|thank you|thankyou|thx|thanku|tq|ty|dhanyavad|shukriya|nandri|dhanyavadalu|thank"),
 bye:L("bye|goodbye|see you|see ya|tata|cya|take care|good night|gn|later|ok bye"),
 who:L("fursat|who are you|what are you|are you a bot|are you real|are you human|your name|who made you|what can you do|help|help me|how does this work|how to use|option|what can i ask|capabilities|what do you do|are you ai|are you chatgpt"),
 joke:L("joke|funny|make me laugh|riddle|pun|tell me a joke"),
 menu:L("menu|full menu|menu card|see menu|show menu|view menu|food menu|print menu|pdf menu|whole menu|all dish|all item|everything|what do you serve|what do you have|what is there|on the menu|categories|category|price list|rate card|prices|price"),
 order:L("order|order now|order online|order food|place order|place an order|takeaway|take away|parcel|pickup|pick up|delivery|home delivery|deliver|swiggy|zomato|online order|ordering|buy|checkout|pay online|cart|packing|pack|to go|doordash|dunzo"),
 catering:L("catering|caterer|bulk|bulk order|large order|office catering|pre order|preorder|function|functions|marriage|wedding|buffet|tiffin service|corporate order"),
 bar:L("restaurant|dine in|dining|dine|sit down|bar|pub|lounge|nightlife|night out"),
 cafe:L("cafe|coffee shop|work from cafe|laptop|work friendly|study|remote work|wfh|meeting|co working|coworking"),
 story:L("story|about|about us|history|founder|owner|chef|brand|mascot|elephant|why fursat|fursat meaning|meaning of fursat|how did you start|since when|established|our story|who owns|lalaji|team"),
 latest:L("latest|new|newest|new arrival|new dish|what's new|whats new|new on menu|trending|special|specials|chef special|chef's special|todays special|today's special|just launched|launched|seasonal|limited|new launch|fresh"),
 suggest:L("suggest|suggestion|recommend|recommended|recommendation|surprise|surprise me|popular|famous|signature|best seller|bestseller|top|what to eat|what to order|what should i eat|decide|cant decide|can't decide|confused|anything|random|something good|chef choice|your pick|best dish|must try|must have|favourite|favorite|best"),
 offers:L("offer|deal|discount|coupon|promo|promotion|happy hour|combo|cashback|voucher|gift card|loyalty|freebie|free food|free drink|buy one get one|bogo|student discount|membership"),
 liquor:L("hard|hard drink|liquor|alcohol|alcoholic|booze|beer|whisky|whiskey|scotch|rum|vodka|gin|tequila|brandy|wine|champagne|cocktail|shot|b52|cosmopolitan|bar menu|liquor menu|kingfisher|budweiser|old monk|jack daniels|breezer|spirit|tipsy|drunk|bottle|pitcher|tower|stag|draught|draft|whisky sour|long island|margarita|sangria|pint|mug|ladies night|cheers hard|peg|large peg|quarter|half bottle|daaru|sharab|mandhu|sarayi|taddi|toddy"),
 drinks:L("drink|beverage|beverages|drinks menu|something to drink|what to drink|sip|refreshments|refreshment"),
 anyfood:L("food|eat|dish|something to eat|what is good|anything to eat|hungry for something|snack time"),
 venue:L("wifi|internet|ac|air conditioning|air conditioned|valet|live music|music|dj|pet|dog|smoking|smoking area|hookah|rooftop|terrace|outdoor|seating|wheelchair|accessible|play area|lift|washroom|toilet|power backup|credit card|card|upi|cash|payment|gst|bill|tip|service charge|dress code|age limit|id proof|corkage|byob|cake allowed|outside food|decoration|decor|photography|photoshoot|shoot|reel|content creator|influencer|crowd|rush|queue|waiting|wait time|noise|ambience|ambiance|lighting|view|capacity|how many people|seats|seat|sports|ipl|cricket|match|screening|big screen|tv|karaoke|open mic|stand up|comedy|event|karaoke night|ladies|couple entry|stag entry|entry fee|cover charge|reservation fee|booking fee|parking fee|smoking zone|vegan options|jain food|kids play|baby chair|high chair|birthday decoration|balloon|cake cutting|candle|surprise setup")
};
/* category words: a guest naming a menu section */
var CATW=[
 [L("pizza|margherita|pepperoni"),["Pizza"]],[L("pasta|spaghetti|penne|alfredo|arrabiata|pesto|aglio|lasagna|macaroni|fettuccine"),["Pasta"]],
 [L("momo|dumpling|dim sum|dimsum"),["Momos"]],[L("burger|sandwich|sub|slider|panini|wrap|hot dog"),["Sandwiches & burgers"]],
 [L("salad"),["Salads"]],[L("soup|broth|shorba|rasam"),["Soups"]],
 [L("biryani|biriyani|pulao|pulav|dum biryani|handi|rice bowl|haleem"),["Biryani & rice"]],
 [L("dosa|idli|vada|uttapam|south indian|andhra|telangana|ragi|sangati|pulusu|pappu|avakaya|gongura|chettinad|chettinadu|natukodi|annam|curd rice|meals"),["South Indian","Regional specials"]],
 [L("regional|telugu|desi|local|traditional|homestyle|home style|vepudu|iguru|royyalu|hyderabadi|nizami|nawabi|mughlai|punjabi|north indian"),["Regional specials","South Indian","Mains"]],
 [L("naan|roti|chapati|kulcha|paratha|bread|phulka|rumali|tandoori roti|garlic bread"),["Breads"]],
 [L("noodle|chinese|asian|manchurian|schezwan|szechuan|hakka|chow|chowmein|thai|wok|stir fry|dragon|hot garlic|fried rice|indo chinese|indo-chinese|chilli garlic"),["Asian mains"]],
 [L("dessert|cheesecake|brulee|tiramisu|mousse|pudding"),["Desserts"]],[L("cookie|biscuit|biscoff cookie"),["Cookies"]],
 [L("kebab|kabab|tikka|tandoori|tangdi|seekh|malai|starter|appetizer|appetiser|hariyali|reshmi|angara"),["Starters"]],
 [L("curry|gravy|masala|butter masala|kadai|mains|main course|korma|stroganoff|butter chicken|dal makhani|palak"),["Mains"]],
 [L("fries|nugget|popper|garlic bread|finger bite|bun|maska|kheema bun|korean bun"),["Finger bites","Quick bites","Kids menu"]],
 [L("mocktail|virgin mojito|blue lagoon|punch|pina colada"),["Mocktails"]],[L("milkshake|shake|thick shake"),["Milk shakes"]],[L("smoothie"),["Smoothies"]],
 [L("espresso|cappuccino|latte|americano|mocha|flat white|macchiato|hot coffee|filter coffee"),["Hot coffee"]],[L("iced coffee|iced latte|iced americano|iced mocha"),["Iced coffee"]],
 [L("cold coffee|frappe|frappes"),["Cold coffee & frappes"]],[L("tea|chai|green tea|black tea|masala chai|ginger tea|honey tea"),["Tea"]],
 [L("soft drink|soda|coke|pepsi|sprite|thums up|tonic|ginger ale|water|juice|lime soda|fresh lime|canned"),["Soft drinks"]],
 [L("breakfast|omelette|omelet|french toast"),["All day breakfast"]],[L("kids menu|kid menu"),["Kids menu"]],[L("healthy bowl|protein bowl|bowl"),["Healthy bowls"]]
];
/* themes: what the guest feels like -> which sections fit */
var TH={
 hungry:{cats:["Biryani & rice","Mains","South Indian","Regional specials"],w:3,why:"Filling"},
 comfort:{cats:["Soups","Hot coffee","Tea","Quick bites","Regional specials"],kw:/pakodi|soup|chai|paya|hot chocolate|masala tea|ginger|rasam|pulusu/i,w:3,why:"Warm and comforting"},
 sweet:{cats:["Desserts","Cookies","Milk shakes"],w:4,why:"Sweet"},
 coffee:{cats:["Hot coffee","Cold coffee & frappes","Iced coffee"],single:1,w:4,why:"Coffee",kind:"drink"},
 tea:{cats:["Tea"],single:1,w:4,why:"Tea",kind:"drink"},
 cool:{cats:["Mocktails","Soft drinks","Smoothies","Milk shakes","Iced coffee"],single:1,w:4,why:"Refreshing",kind:"drink"},
 soft:{cats:["Soft drinks"],single:1,w:6,why:"Soft drink",kind:"drink"},
 shake:{cats:["Milk shakes","Smoothies"],single:1,w:6,why:"Shake or smoothie",kind:"drink"},
 energy:{cats:["Cold coffee & frappes","Smoothies"],single:1,kw:/red bull|energy/i,kwW:8,w:2,why:"Energy",kind:"drink"},
 light:{cats:["Salads","Healthy bowls","Soups"],kw:/grill|steam|tandoori|tikka|salad|soup|bowl|boiled|sprout|diet|healthy/i,kwW:3,w:4,why:"Lighter pick"},
 protein:{cats:["Healthy bowls"],kw:/protein|egg|chicken|paneer|fish|prawn|mutton|lamb|tofu|soya|dal|nuts/i,kwW:4,w:3,why:"Protein-led (by ingredient)"},
 breakfast:{cats:["All day breakfast","Finger bites","Cookies"],w:4,why:"Breakfast"},
 kids:{cats:["Kids menu","Pizza","Cookies","Milk shakes"],w:4,why:"Kid friendly"},
 snack:{cats:["Starters","Quick bites","Finger bites"],w:3,why:"Snack"},
 party:{cats:["Starters","Pizza","Quick bites","Desserts","Finger bites","Mocktails"],w:2,why:"Good to share"},
 romantic:{cats:["Desserts","Mocktails","Pasta","Pizza","Starters"],w:2,why:"Date night"},
 family:{cats:["Biryani & rice","Mains","Pizza","Starters","Breads","Desserts"],w:2,why:"Good for the family table"},
 vibe:{cats:["Starters","Mocktails","Pizza","Finger bites"],w:2,why:"Good to share"},
 rock:{cats:["Starters","Mocktails","Finger bites","Pizza"],w:2,why:"Let\u2019s rock"}
};
var FOOD_PRIO=["Biryani & rice","Starters","Mains","Regional specials","Pizza","Pasta","Sandwiches & burgers","Momos","Asian mains","South Indian","Breads","Desserts"];
var DRINK_PRIO=["Mocktails","Soft drinks","Milk shakes","Smoothies","Hot coffee","Cold coffee & frappes","Tea","Iced coffee"];
/* build the phrase index once */
var IDX={},CIDX=[];
function phr(s){return s.split(" ").map(stem).filter(Boolean)}
Object.keys(LEX).forEach(function(k){IDX[k]=LEX[k].map(function(p){return phr(norm(p))}).filter(function(a){return a.length})});
CATW.forEach(function(c){CIDX.push({p:c[0].map(function(p){return phr(norm(p))}).filter(function(a){return a.length}),cats:c[1]})});
var LEXVOC={};Object.keys(IDX).forEach(function(k){IDX[k].forEach(function(a){a.forEach(function(w){LEXVOC[w]=1})})});CIDX.forEach(function(c){c.p.forEach(function(a){a.forEach(function(w){LEXVOC[w]=1})})});
/* ---------- helpers ---------- */
function lev(a,b,max){
  if(Math.abs(a.length-b.length)>max)return max+1;
  var d=[],i,j,c;for(i=0;i<=a.length;i++){d[i]=[i];}for(j=0;j<=b.length;j++)d[0][j]=j;
  for(i=1;i<=a.length;i++)for(j=1;j<=b.length;j++){c=a[i-1]===b[j-1]?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}
  return d[a.length][b.length]}
function findSub(tk,ph,used){
  for(var i=0;i+ph.length<=tk.length;i++){var ok=true;for(var j=0;j<ph.length;j++)if(tk[i+j]!==ph[j]){ok=false;break}
    if(ok){for(j=0;j<ph.length;j++)used[i+j]=1;return true}}
  return false}
function hasAny(tk,list,used){var hit=false;for(var i=0;i<list.length;i++)if(findSub(tk,list[i],used))hit=true;return hit}
function money(n){return"\u20b9"+n}
/* items: index words once */
function prep(items){
  if(items._fk)return items._fk;
  var W={},V={};
  var meta=items.map(function(it,i){
    var nw={},dw={};toks(it.n).forEach(function(w){nw[w]=1;V[w]=1});toks((it.d||"")+" "+(it.t||"")+" "+it.c).forEach(function(w){dw[w]=1;V[w]=1});
    return{it:it,i:i,nw:nw,dw:dw}});
  items._fk={meta:meta,V:V};return items._fk}
/* ---------- the answer ---------- */
var BTN={menu:{t:"See the full menu",h:"/menu/"},order:{t:"Order now",h:"/order/"},bar:{t:"Restaurant & bar",h:"/restaurant-bar/"},cafe:{t:"Visit the caf\u00e9",h:"/cafe/"},story:{t:"Our story",h:"/story/"},catering:{t:"Catering",h:"/catering/"},
  reserve:{t:"Reserve a table",h:"/reserve/"},party:{t:"Party packages",h:"/party/"},news:{t:"See what\u2019s new",h:"#"+"whats-new"}};
function cta(k,primary){var b=BTN[k];return{t:b.t,h:k==="news"?"/#whats-new":b.h,k:primary?"primary":"secondary"}}
function wa(t,label,primary){return{t:label||"WhatsApp us",h:waUrl(t),k:primary?"primary":"secondary",ext:1}}
var TEAM=[{t:"Call us",h:"tel:+"+WA,k:"secondary"},wa("Hi Fursat!","WhatsApp us",true)];
/* dish words a guest may ask for that are not on the menu: say so, never show unrelated cards under that name */
var NOM=["dosa","idli","vada","uttapam","icecream","kulfi","falooda","samosa","paratha","thali","noodles","sushi"];
function answer(text,items,opt){
  var r=answer0(text,items,opt);
  if(!r||r.type!=="dishes"||r.liquor)return r;
  var t=" "+norm(text)+" ",w=null;
  for(var i=0;i<NOM.length;i++){if(t.indexOf(" "+NOM[i]+" ")>-1||t.indexOf(" "+NOM[i]+"s ")>-1){w=NOM[i];break}}
  if(!w)return r;
  var has=items.some(function(it){return norm(it.n+" "+(it.d||"")).indexOf(w)>-1});
  if(has)return r;
  var nice=w==="icecream"?"ice cream":w;
  r.title="Closest to \u201c"+nice+"\u201d";r.lead="I don\u2019t see "+nice+" on the menu. These are the closest picks.";
  return r}
function answer0(text,items,opt){
  opt=opt||{};items=items||[];
  var raw=String(text||"").trim();if(!raw)return{type:"empty",sig:[]};
  var n=norm(raw);
  /* budget and party size */
  var max=null,size=null,m;
  if((m=n.match(/(?:under|below|less than|within|upto|up to|max|maximum|budget of|budget|around|about|not more than|no more than|at most|\u20b9|rs|inr)\s*(?:rs|\u20b9)?\s*(\d{2,4})\b/))||(m=n.match(/\b(\d{2,4})\s*(?:rs|rupees|inr|\u20b9|\/-?|bucks)(?:\s|$)/)))max=+m[1];
  if(m)n=n.replace(m[0]," ");
  var cheap=/\b(cheap|affordable|low price|pocket friendly|economical|value for money|budget friendly|inexpensive|light on pocket)\b/.test(n);if(cheap&&!max){max=250;n=n.replace(/\b(cheap|affordable|low price|pocket friendly|economical|value for money|budget friendly|inexpensive|light on pocket)\b/," ")}
  if((m=n.match(/\bfor\s+(\d{1,2})\b/))){size=+m[1]}
  else if((m=n.match(/\b(\d{1,2})\s*(people|persons|pax|of us|guests|members)\b/))){size=+m[1]}
  else if((m=n.match(/\bfor\s+(two|three|four|five|six)\b/))){size={two:2,three:3,four:4,five:5,six:6}[m[1]]}
  else if(/\b(two of us|a couple|me and my (wife|husband|girlfriend|boyfriend|partner))\b/.test(n))size=2;
  var P=prep(items),tk=n.split(" ").filter(Boolean).map(stem);
  /* typo repair: only for words the menu and the word lists do not know */
  tk=tk.map(function(w){
    if(w.length<4||/\d/.test(w)||STOP[w]||LEXVOC[w]||P.V[w])return w;
    var lim=w.length>=8?2:1,best=null,bd=9,tie=false;
    function tryw(c){if(Math.abs(c.length-w.length)>lim)return;var d=lev(w,c,lim);if(d>lim)return;if(d<bd){bd=d;best=c;tie=false}else if(d===bd&&c!==best)tie=true}
    Object.keys(LEXVOC).forEach(tryw);Object.keys(P.V).forEach(tryw);
    return best&&!tie?best:w});
  var used={},S={},k;
  /* longest phrases first would be nicer; whole-word subsequence match is enough here */
  var FOODSIG={veg:1,nonveg:1,spicy:1,mild:1,hungry:1,comfort:1,sweet:1,coffee:1,tea:1,cool:1,soft:1,shake:1,energy:1,light:1,protein:1,breakfast:1,kids:1,snack:1,party:1,romantic:1,family:1,vibe:1,rock:1,drinks:1,anyfood:1,nutrition:1};
  Object.keys(IDX).forEach(function(key){IDX[key].forEach(function(ph){var u={};if(findSub(tk,ph,u)){S[key]=1;Object.keys(u).forEach(function(i){if(!(FOODSIG[key]&&ph.length===1&&P.V[tk[i]]))used[i]=1})}})});
  var catHit=[],catDirect=false;
  CIDX.forEach(function(c){var u={};if(hasAny(tk,c.p,u)){c.cats.forEach(function(x){if(catHit.indexOf(x)<0)catHit.push(x)});catDirect=true;Object.keys(u).forEach(function(i){if(!P.V[tk[i]])used[i]=1})}});
  /* words that name a dish */
  var dishTok=[],unknown=[];
  tk.forEach(function(w,i){if(used[i]||STOP[w]||w.length<3||/^\d+$/.test(w))return;if(P.V[w])dishTok.push(w);else unknown.push(w)});
  var sig=Object.keys(S);
  var themes=Object.keys(TH).filter(function(x){return S[x]});
  var diet=S.nonveg&&!S.veg?"nonveg":S.veg&&!S.nonveg?"veg":null;
  /* "chicken" / "egg" etc. are both a diet and a dish word: keep them as dish words too */
  tk.forEach(function(w,i){if(!used[i]&&false)return});
  var hasFocus=themes.length||catHit.length||dishTok.length;
  function pickList(opts){return rank(P,{restrict:opts.restrict,kind:opts.kind,max:max,diet:diet,mild:S.mild,themes:opts.themes||[],cats:opts.cats||[],tok:opts.tok||[],direct:opts.direct,spicy:S.spicy&&!S.mild,limit:opts.limit||12,sree:opts.sree,fill:opts.fill})}
  var base={sig:sig,max:max,size:size,diet:diet};
  function res(o){for(var x in base)o[x]=base[x];return o}
  var mode=opt.mode||"food";
  /* 1 facts we do not have: the team answers */
  if(S.special_diet){return res({type:"info",icon:"hi",title:"Allergies and special diets",lead:"We don\u2019t list allergen, gluten, halal, Jain or vegan details online, and I won\u2019t guess. Please tell the team before you order so the kitchen can check.",ctas:[wa("Hi Fursat! I have a dietary need / allergy and would like to check before ordering.","WhatsApp the team",true),{t:"Call us",h:"tel:+"+WA,k:"secondary"}],fine:["Veg and non-veg are marked on every dish."],mode:mode})}
  if(S.liquor&&(!dishTok.length||S.soft||S.cool||S.drinks)){
    var al=items.filter(function(it){return it.a}).slice(0,6).map(function(it){return{it:it,why:["Cocktail"]}});
    return res({type:"dishes",liquor:true,title:"The bar",lead:(al.length?"Cheers! These cocktails are on our special drinks menu. For beer, spirits or wine, please ask the team.":"For the bar, please ask the team.")+(S.soft||S.cool||S.drinks?" Soft drinks and mocktails are one tap away.":""),chips:S.soft||S.cool||S.drinks?["Soft drinks","Mocktails","Coffee"]:undefined,items:al,ctas:[cta("bar",true),wa("Hi Fursat! I would like to know about the bar menu.","Ask about the bar")],fine:["Alcohol is served to guests aged 21 and above only."],mode:"sree"})}
  /* 2 routes */
  var restTok=dishTok.length||themes.length||catHit.length;
  if(S.catering&&!restTok)return res({type:"route",icon:"gift",title:"Catering",lead:"Catering for office lunches, functions and large groups. See the details, or message us the date and headcount.",ctas:[cta("catering",true),wa("Hi Fursat! I would like to ask about catering.","WhatsApp us")],mode:mode});
  if(S.order&&!restTok)return res({type:"route",icon:"cal",title:"Order now",lead:"Pick up from us, or order on Swiggy or Zomato \u2014 everything is on the order page.",ctas:[cta("order",true),cta("menu")],mode:mode});
  if(S.menu&&!restTok&&!S.suggest&&!S.latest)return res({type:"route",icon:"cal",title:"The menu",lead:"The full menu, by section, with prices.",ctas:[cta("menu",true),cta("order")],chips:["Veg","Non veg","Under 300","Soft drinks"],mode:mode});
  if(S.cafe&&!restTok)return res({type:"route",icon:"hi",title:"The caf\u00e9",lead:"Coffee, shakes, desserts and light bites.",ctas:[cta("cafe",true),cta("menu")],mode:mode});
  if(S.bar&&!restTok&&!S.liquor)return res({type:"route",icon:"hi",title:"Restaurant & bar",lead:"Dine in at the restaurant and bar.",ctas:[cta("bar",true),cta("reserve")],mode:mode});
  if(S.story&&!restTok&&!S.latest)return res({type:"route",icon:"hi",title:"Our story",lead:"Who we are and why Fursat.",ctas:[cta("story",true),cta("menu")],mode:mode});
  if(S.offers&&!restTok)return res({type:"info",icon:"gift",title:"Offers and deals",lead:"Offers change, so I won\u2019t guess. See what\u2019s new on the home page, or ask us on WhatsApp.",ctas:[cta("news",true),wa("Hi Fursat! Are there any offers right now?","Ask on WhatsApp")],mode:mode});
  var occOnly=themes.length&&!catHit.length&&!dishTok.length&&themes.every(function(t){return{party:1,romantic:1,family:1,kids:1,vibe:1,rock:1}[t]});
  if(S.venue&&(!restTok||occOnly)&&!S.special_diet)return res({type:"info",icon:"phone",title:"Best asked to the team",lead:"I don\u2019t have that detail confirmed here, and I\u2019d rather not guess. The team will tell you straight away.",ctas:TEAM,mode:mode});
  /* 3 small talk (only when nothing else is being asked) */
  if(!restTok&&!S.latest&&!S.suggest&&!S.nutrition&&!S.spicy&&!S.veg&&!S.nonveg&&!S.mild&&!max&&!size){
    if(S.hello&&!S.thanks)return res({type:"talk",icon:"hi",title:"Hello!",lead:"Welcome to Fursat. Tell me a mood or a dish.",chips:["Something spicy","Desserts","Soft drinks"],mode:mode});
    if(S.thanks)return res({type:"talk",icon:"hi",title:"Anytime!",lead:"Happy to help. Hungry again? Tell me a mood or a dish.",chips:["Something spicy","Desserts","Soft drinks"],mode:mode});
    if(S.love)return res({type:"talk",icon:"hi",title:"Aww, thank you!",lead:"Fursat loves you back. Now, what are you hungry for?",chips:["I\u2019m hungry","Something sweet","Coffee"],mode:mode});
    if(S.bye)return res({type:"talk",icon:"hi",title:"See you soon!",lead:"Hope to see you at Fursat. A table is one tap away.",ctas:[cta("reserve",true)],mode:mode});
    if(S.joke)return res({type:"talk",icon:"hi",title:"Here\u2019s one",lead:"Why did the paneer go to school? To become a little more cultured.",chips:["Another one? Try a dish","Something spicy"],mode:mode});
    if(S.who)return res({type:"talk",icon:"hi",title:"I\u2019m Ask Fursat",lead:"I find dishes by mood, diet and budget, and point you to the menu, ordering, a table or the team. Try \u201cspicy veg under 300\u201d.",chips:["Something spicy","Veg","Soft drinks","Menu","Order now"],mode:mode});
  }
  /* 4 what's new / suggestions / offers on top of dishes */
  if(S.latest&&!restTok){var sp=items.filter(function(it){return it.k==="sree"&&!it.a}).slice(0,6).map(function(it){return{it:it,why:["Special menu"]}});
    return res({type:"dishes",title:"What\u2019s new and special",lead:"Our special menu, and the latest on the home page.",items:sp,ctas:[cta("news",true),cta("menu")],mode:"sree"})}
  if(S.suggest&&!restTok){var mk=mode==="drinks"?"drink":"food";var r=pickList({kind:mk,fill:true,limit:6});
    return res({type:"dishes",title:"A good spread to start with",lead:"Not sure? A bit of everything. Ask the team what\u2019s fresh today.",items:r,ctas:[cta("menu",true),cta("order")],mode:mk==="drink"?"drinks":"food"})}
  /* 5 dishes */
  var kind=null;
  themes.forEach(function(x){if(TH[x].kind)kind=kind||TH[x].kind});
  var kinds=kind?[kind]:null;
  if((S.cool||S.drinks)&&!kind)kind="drink";
  if(S.anyfood&&!kind&&!S.drinks)kind=kind||null;
  if(/\bspecial menu\b|\bchef.?s special\b/.test(n)||(opt.mode==="sree"&&!kind&&!themes.length&&!dishTok.length&&!catHit.length))kind="sree";
  var focus=themes.length||catHit.length||dishTok.length||diet||max||S.spicy||S.mild||S.nutrition||S.protein||S.drinks||S.anyfood;
  if(!focus&&!kind){
    if(unknown.length||tk.length)return fallback(res,raw,unknown);
    return res({type:"empty"})}
  var useKind=kind||(opt.mode==="drinks"&&!diet&&!S.spicy&&!S.mild&&!S.protein&&!S.nutrition&&!S.light&&!catHit.length&&!dishTok.length&&!themes.some(function(x){return!TH[x].kind})?"drink":null);
  if(!kind&&catHit.some(function(c){return DRINK_PRIO.indexOf(c)>-1})&&!catHit.some(function(c){return FOOD_PRIO.indexOf(c)>-1||c==="Healthy bowls"})&&!dishTok.length)useKind="drink";
  var fillMode=!themes.length&&!catHit.length&&!dishTok.length&&!S.protein&&!S.nutrition&&!(S.spicy&&!S.mild);
  var picks=pickList({kind:useKind,themes:themes.concat(S.nutrition?["light"]:[]),cats:catHit,tok:dishTok,direct:catDirect,restrict:catDirect&&catHit.length>0,fill:fillMode,sree:kind==="sree"});
  if(!picks.length&&dishTok.length&&(themes.length||catHit.length)){picks=pickList({kind:useKind,themes:themes,cats:catHit,tok:[],direct:catDirect,fill:fillMode})}
  if(!picks.length)return fallback(res,raw,unknown.concat(dishTok),{max:max,diet:diet});
  var top=picks[0].it,mo=top.k==="drink"?"drinks":top.k==="sree"?"sree":"food";
  var label=[];if(diet)label.push(diet==="veg"?"Veg":"Non-veg");if(S.spicy&&!S.mild)label.push("spicy");if(S.mild)label.push("mild");
  var ttl=(mo==="drinks"?"My drinks for \u201c":"My picks for \u201c")+raw.replace(/\s+/g," ").slice(0,48)+"\u201d";
  var out=res({type:"dishes",title:ttl,items:picks,ctas:[],fine:[],mode:mo});
  if(S.nutrition||S.light&&!S.protein){out.lead="Lighter picks by dish type (salads, bowls, soups, grilled). We don\u2019t list calories or oil details \u2014 ask the team.";out.ctas.push(wa("Hi Fursat! Could you tell me about calories / oil for a dish?","Ask the team"))}
  else if(S.protein){out.lead="Protein-led means egg, chicken, paneer, fish or similar in the dish. We don\u2019t list grams.";}
  if(S.romantic){out.ctas.unshift(wa("Hi Fursat! I would like to reserve a table for two.","Table for two on WhatsApp",true))}
  else if(S.family||S.kids){out.ctas.unshift(wa("Hi Fursat! I would like to reserve a table for the family"+(size?" ("+size+" guests)":"")+".","Reserve for the family",true))}
  else if(S.party||S.rock||S.vibe){out.ctas.unshift(cta("party",true))}
  if(S.rock){out.title="Let\u2019s rock!";out.lead="Starters to share and something cold to sip set the mood."}
  else if(S.vibe){out.title="Good vibes, good food";out.lead="Pick something to share and a cold drink, and the mood sorts itself out."}
  if(S.order){out.ctas.push(cta("order",!out.ctas.length))}
  if(size&&size>=3&&!out.lead)out.lead="Good to share for "+size+".";
  if(max)out.fine.push("Under "+money(max));
  if(picks.some(function(r){return r.it.a}))out.fine.push("Alcohol is served to guests aged 21 and above only.");
  return out}
function fallback(res,raw,unk,x){
  x=x||{};
  var lead=x.max&&!x.diet?"Nothing under "+money(x.max)+" matched that. Try a higher budget, or ask for something else.":"I couldn\u2019t find that on the menu. Try a dish (biryani), a mood (spicy), or ask for the menu.";
  return res({type:"fallback",icon:"hi",title:"Hmm, nothing matched \u201c"+raw.replace(/\s+/g," ").slice(0,40)+"\u201d",lead:lead,chips:["Something spicy under 400","Desserts","Chicken biryani","Soft drinks"],ctas:[cta("menu",true),wa("Hi Fursat! I was looking for \u201c"+raw.slice(0,60)+"\u201d.","Ask the team")],mode:"food"})}
/* rank menu rows for one query */
function rank(P,o){
  var out=[];
  P.meta.forEach(function(m){
    var it=m.it,k=it.k;
    if(o.sree){if(k!=="sree"||it.a&&false)return}
    else if(o.kind==="drink"){if(k!=="drink")return}
    else if(o.kind){if(k!==o.kind)return}
    else if(k==="sree")return;
    if(k==="drink"&&it.a)return;
    if(o.max&&it.p>o.max)return;
    var v=it.v||"";if(o.diet==="veg"&&v!=="veg"&&v!=="opt")return;if(o.diet==="nonveg"&&v!=="nonveg"&&v!=="opt")return;
    if(o.mild&&it.s)return;
    if(o.restrict&&o.cats.indexOf(it.c)<0&&!o.tok.some(function(w){return m.nw[w]}))return;
    var s=0,why=[];
    o.themes.forEach(function(x){var r=TH[x],ci=r.cats.indexOf(it.c),hit=ci>-1||r.kw&&r.kw.test(it.n);
      if(hit){s+=(ci>-1?r.w+(r.cats.length-ci)*.3:r.kwW||r.w);if(why.indexOf(r.why)<0)why.push(r.why)}});
    if(o.cats.length){var ci=o.cats.indexOf(it.c);if(ci>-1){s+=8+(o.cats.length-ci)*.2;if(why.indexOf(it.c)<0)why.push(it.c)}}
    if(o.spicy&&it.s){s+=4;if(why.indexOf("Spicy")<0)why.push("Spicy")}
    o.tok.forEach(function(w){if(m.nw[w]){s+=10}else if(m.dw[w]){s+=2.5}});
    if(o.max&&s>0)why.push("Under "+money(o.max));
    if(o.fill&&!s)s=.5;
    if(o.sree)s=s||1;
    if(s>0)out.push({it:it,s:s,why:why,i:m.i})});
  out.sort(function(a,b){return b.s-a.s||a.i-b.i});
  if(o.fill){var prio=(o.kind==="drink"?DRINK_PRIO:FOOD_PRIO),by={};out.forEach(function(r){(by[r.it.c]=by[r.it.c]||[]).push(r)});var d=[];
    prio.forEach(function(c){if(by[c]&&by[c].length&&d.length<(o.limit||12))d.push(by[c][0])});
    return d.length?d:out.slice(0,o.limit||12)}
  if(o.sree)return out;
  var per={},top=[],cap=o.direct?5:o.themes.some(function(x){return TH[x].single})?5:2;
  out.forEach(function(r){per[r.it.c]=(per[r.it.c]||0)+1;if(per[r.it.c]<=cap&&top.length<(o.limit||12))top.push(r)});
  return top}
return{answer:answer,norm:norm,stem:stem,LEX:LEX,TH:TH,waUrl:waUrl}});
