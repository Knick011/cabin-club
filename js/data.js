/* Fixed trip constants (structure, not seed content) */
var CREW = [
  {k:'rana',   name:'Rana',   animal:'fox',     nick:'The Cozy Fox',        scarf:'#B67555'},
  {k:'nihith', name:'Nihith', animal:'stoat',   nick:'The Happy Camper',    scarf:'#E7C88E'},
  {k:'abby',   name:'Abby',   animal:'rabbit',  nick:'The Cuddle Bunny',    scarf:'#D7A5A0'},
  {k:'aadi',   name:'Aadi',   animal:'beaver',  nick:'The Hype Beaver',     scarf:'#527766'},
  {k:'esther', name:'Esther', animal:'bear',    nick:'The Honey Hoarder',       scarf:'#A9C7CE'},
  {k:'tom',    name:'Tom',    animal:'raccoon', nick:'The Mischief Bandit', scarf:'#203E36'},
  {k:'minh',   name:'Minh',   animal:'otter',   nick:'The Chill Otter',     scarf:'#7B5EA7'}
];
var FUR = {fox:'#E9783A',stoat:'#F3F6F9',rabbit:'#E6E2EC',beaver:'#8A5536',bear:'#7A4A3A',raccoon:'#9A9AA6',otter:'#7A5038',redpanda:'#C95A26',
  penguin:'#2E3448',frog:'#6DBE6A',hedgehog:'#7E5A3E',duck:'#8A6E5A',goose:'#EEF0F3',cat:'#F2A947',squirrel:'#D47A35',deer:'#B97C46',panda:'#F1F1F6',
  owl:'#8A5A3C',hamster:'#E9A86A',sheep:'#F2EEF3',moose:'#6A4430',wolf:'#8E939C',seal:'#AAB6C1',mouse:'#B8B6C4'};
var BELLY = {penguin:'#FFFFFF',panda:'#2B2B33',fox:'#FFF2E2',raccoon:'#D8D8DE',redpanda:'#3A1E14',bear:'#C9906A',otter:'#E9CFAE',beaver:'#D9A57C',deer:'#F3E2C8',squirrel:'#F7E2C2',hamster:'#FCE8D2',owl:'#E8C9A0',stoat:'#FFFFFF',cat:'#FFF0D6'};
var TABS = ['home','chat','groceries','kitchen','plans','fun','packing','money','memories','info'];
var CREW_BY = {}; CREW.forEach(function(c){CREW_BY[c.k]=c;});
var CK = CREW.map(function(c){return c.k;});

var ANIMALS = {fox:'Fox',stoat:'Stoat',rabbit:'Rabbit',beaver:'Beaver',bear:'Bear',raccoon:'Raccoon',otter:'Otter',
  redpanda:'Red panda',penguin:'Penguin',frog:'Frog',hedgehog:'Hedgehog',duck:'Duck',goose:'Goose',cat:'Cat',
  squirrel:'Squirrel',deer:'Deer',panda:'Panda',owl:'Owl',hamster:'Hamster',sheep:'Sheep',moose:'Moose',wolf:'Wolf',seal:'Seal',mouse:'Mouse'};
var LATIN = {fox:'Vulpes cozius',stoat:'Mustela campfirensis',rabbit:'Oryctolagus snugglus',beaver:'Castor hypeus',bear:'Ursus maternus',
  raccoon:'Procyon mischievus',otter:'Lutra chillaxa',redpanda:'Ailurus fluffens',penguin:'Spheniscus waddlus',frog:'Rana croakus',
  hedgehog:'Erinaceus prickly',duck:'Anas quackus',goose:'Anser honkus',cat:'Felis napalot',squirrel:'Sciurus snackus',deer:'Cervus gracefulis',
  panda:'Ailuropoda bamboozla',owl:'Strix nightowlus',hamster:'Cricetus cheekus',sheep:'Ovis fluffius',moose:'Alces majesticus',
  wolf:'Canis howlus',seal:'Phoca flopsalot',mouse:'Mus tinyus'};
var SCARVES = ['#B67555','#203E36','#E7C88E','#D7A5A0','#A9C7CE','#527766','#C0392B','#7B5EA7','#FBF7EE'];
var HATS = {none:'No hat',beanie:'Beanie',bobble:'Bobble hat',earmuffs:'Earmuffs',party:'Party hat',crown:'Tiny crown',flower:'Flower'};
var ACCS = {none:'Nothing',mug:'Hot cocoa',snowflake:'Snowflake',camera:'Camera',controller:'Controller',pizza:'Pizza slice',dumpling:'Dumpling',fire:'Campfire',star:'Gold star',marsh:'Roasted snack',luggage:'Suitcase'};

var GRO_CATS = ['Friday potluck','Saturday breakfast','Saturday lunch','Saturday hot pot','Sunday breakfast','Snacks and desserts','Drinks','Sauces and seasonings','Household supplies','Bonfire supplies'];
var STORES = ['Costco','Nations Fresh Foods (Hamilton)','Foodland (Markdale)','Other supermarket','Bring from home'];
var POT_CATS = ['Main dish','Pizza','Ready-made Costco meal','Appetizer','Salad','Dessert','Drinks','Snacks'];
var MEALS = [{k:'satbf',label:'Saturday breakfast'},{k:'satlunch',label:'Saturday lunch'},{k:'sunbf',label:'Sunday breakfast'}];
var MOODS = ['Road Trip','Cozy Cabin','Hot Pot Dinner','Bonfire','Late-Night Nostalgia','Sunday Morning'];
var MOOD_COL = {'Road Trip':'#E7C88E','Cozy Cabin':'#D7A5A0','Hot Pot Dinner':'#B67555','Bonfire':'#e9a35a','Late-Night Nostalgia':'#A9C7CE','Sunday Morning':'#A8B9A0'};
var EXP_CATS = ['Accommodation','Gas','Groceries','Restaurant','Parking','Activities','Other'];
var AWARDS = ['Snack Goblin','Hot Pot Champion','Bonfire Storyteller','First One Awake','Ruler of Mario Kart','Professional Passenger Princess','Best Potluck Contribution','Most Helpful Critter','Board Game Menace','Certified Cozy Creature'];
var HP_JOBS = [['shopping','Grocery shopping'],['cooker','Bringing a hot-pot cooker'],['cooker2','Second cooker (if needed)'],['prep','Ingredient prep'],['table','Table setup'],['clean','Cleaning up']];
var DAYS = [
  {d:1,title:'Friday, December 18',sub:'Welcome to the Woods',badge:'Made It to the Woods',icon:'cabin'},
  {d:2,title:'Saturday, December 19',sub:'The Cozy Cabin Day',badge:'Hot Pot Heroes',icon:'hotpot'},
  {d:3,title:'Sunday, December 20',sub:'Mountain Village Adventure',badge:'Mountain Explorers',icon:'mountain'}
];
var CARS = ['c1','c2','c3'];
var CAR_DEF = {
  c1:{name:'The Woodland Express',capacity:5,start:'Hamilton (near McMaster)',color:'#B67555',enabled:true},
  c2:{name:'The Snack Mobile',capacity:5,start:'Mississauga (near Square One)',color:'#527766',enabled:true},
  c3:{name:'The Backup Buggy',capacity:5,start:'Oakville (near Kaniv St)',color:'#A9C7CE',enabled:false}
};
var DEST = '600283 Sideroad 50 North, Berkeley, ON N0H 1C0';
var WHOLESOME = ['You are the marshmallow to someone’s hot cocoa.','Somebody here is really glad you’re coming.','Snacks taste better in a cabin. Science.','Hydrate, then hibernate.','The forest says: you did great today.','Seven critters, zero bad vibes.','Bring socks. Then bring more socks.','The stars came out just to see you.'];
var EMPTY = {
  notes:'No notes yet. The forest is suspiciously quiet.',
  gro:'This pantry is looking a little lonely.',
  car:'This little car is waiting for its critters.',
  games:'No games yet? That sounds dangerous.',
  songs:'The radio is just static. Add a song!',
  photos:'No photos yet. Somebody bring a camera!',
  resto:'No restaurant ideas yet. Hungry critters, assemble.',
  exp:'No receipts yet. Wallets are resting.',
  guest:'The guestbook is waiting for its first scribble.'
};
var REACTS = {
  heart:'<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z" fill="#e5737b" stroke="#a2414a" stroke-width="1.5"/><ellipse cx="8.5" cy="8.5" rx="2" ry="1.2" fill="#fff" opacity=".6"/></svg>',
  star:'<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" fill="#f3c74f" stroke="#a6801e" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  leaf:'<svg viewBox="0 0 24 24"><path d="M4 20C4 9 10 4 21 3c0 11-6 17-17 17z" fill="#7fa37a" stroke="#3f6a4a" stroke-width="1.5"/><path d="M5 19L17 7" stroke="#3f6a4a" stroke-width="1.5"/></svg>',
  paw:'<svg viewBox="0 0 24 24" fill="#9c7350"><ellipse cx="12" cy="16" rx="5" ry="4.2"/><circle cx="6" cy="10" r="2.3"/><circle cx="9.5" cy="6" r="2.3"/><circle cx="14.5" cy="6" r="2.3"/><circle cx="18" cy="10" r="2.3"/></svg>',
  laugh:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#f7d36b" stroke="#a6801e" stroke-width="1.4"/><path d="M7 9.5l2 1-2 1M17 9.5l-2 1 2 1" stroke="#5a3b28" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M7 14h10a5 5 0 0 1-10 0z" fill="#8a3b2e"/></svg>'
};
