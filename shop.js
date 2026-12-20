// ============================================================================
// shop.js - Levin's Gold Shop ("TOOLS AND UTILS AND STUFFS") & Wearable Toggle
// ============================================================================

const LEVIN_DIALOGUE_NORMAL = [
  "hooowdy, buy up anything y' may need.",
  "heeeyo.",
  "dont be blue, im here for you.",
  "a glimmer of light in a field of despair..",
  "hihi! welcome.",
  "welcome to my humble abode..",
  "anything to let you guys win.",
  "here's the deal - you fund MY evil things, and i fund YOUR arsenal with goodies..",
  "deal, or no deal? that's the question.",
  "just buy it."
];

const LEVIN_DIALOGUE_ENEMY = [
  "wrong place to be, pal.",
  "you're.. in enemy spawn.",
  "you do understand you're in the wrong place right?",
  "you're buying up in a zone of danger.. brave.",
  "quite brave to buy up here.",
  "lets just make our deals and YOU get out of here, alright?",
  "hate seeing undead people walk around..",
  "buy, and go back to your place."
];

const SHOP_ITEMS = [
  {
    id: 'hearingaid',
    name: 'Hearing Aid',
    price: 0,
    isWearableToggle: true,
    desc: 'Believe it or not, hearing down here is free.. Put on/take off anytime (takes 0 utility slots!).'
  },
  {
    id: 'smoke',
    name: 'Smoke Nade',
    price: 3,
    desc: 'Blocks SP-07 X-ray in & out. Blinds everyone inside. LMB quick/hold-aim; RMB lob over walls.'
  },
  {
    id: 'he',
    name: 'Obligatory Highly Explosive Grenade',
    price: 3,
    desc: "That's the name. Isn't it obvious? Just buy it already. 70 DMG blast."
  },
  {
    id: 'molly',
    name: 'Molly',
    price: 3,
    desc: "Like a smoke nade but you're on fire. And you see through it.. okay sorry. 7 DPS."
  },
  {
    id: 'ssoda',
    name: 'SSoda',
    price: 1,
    desc: 'Short for speed soda! Extra speed & faster cooldowns for 10s (0.2s minimum CD cap).'
  },
  {
    id: 'hsoda',
    name: 'HSoda',
    price: 1,
    desc: 'BITTER. Eugh. Medicine gotta taste bad always, right? Restores 50 HP.'
  },
  {
    id: 'superkit',
    name: 'SUPERKit',
    price: 6,
    desc: 'Revive any fallen teammate in 0.5s with a second chance at life (40 HP).'
  },
  {
    id: 'binoculars',
    name: 'Binoculars',
    price: 3,
    desc: 'Hold RMB to zoom far out (10s non-replenishing battery). Shatters & blasts you back at 0s!'
  }
];

function getRandomLevinLine(isEnemySpawn) {
  const pool = isEnemySpawn ? LEVIN_DIALOGUE_ENEMY : LEVIN_DIALOGUE_NORMAL;
  return pool[Math.floor(Math.random() * pool.length)];
}

function drawLevinAvatar() {
  const c = document.getElementById('levin-canvas');
  if (!c) return;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);

  // Gritty background
  g.fillStyle = '#1b120b';
  g.fillRect(0, 0, 150, 150);

  // Default PFP silhouette shoulders
  g.fillStyle = '#9ca3af';
  g.beginPath();
  g.arc(75, 148, 44, Math.PI, 0, false);
  g.fill();

  // Default PFP silhouette head
  g.fillStyle = '#d1d5db';
  g.beginPath();
  g.arc(75, 82, 26, 0, Math.PI * 2);
  g.fill();

  // Subtle eyes
  g.fillStyle = '#1f2937';
  g.fillRect(64, 78, 5, 5);
  g.fillRect(81, 78, 5, 5);

  // Miner Hat Dome
  g.fillStyle = '#f59e0b';
  g.beginPath();
  g.arc(75, 62, 27, Math.PI, 0, false);
  g.fill();

  // Miner Hat Brim
  g.fillStyle = '#d97706';
  g.fillRect(42, 59, 66, 7);

  // Miner Headlamp
  g.fillStyle = '#374151';
  g.fillRect(65, 42, 20, 14);
  g.fillStyle = '#fef08a';
  g.beginPath();
  g.arc(75, 49, 5, 0, Math.PI * 2);
  g.fill();
}

function renderShopItems(playerObj, onPurchaseCallback) {
  const container = document.getElementById('shop-items');
  const goldSpan = document.getElementById('shop-gold');
  const slotsSpan = document.getElementById('shop-slots');
  if (!container || !playerObj) return;

  goldSpan.textContent = playerObj.gold;
  slotsSpan.textContent = playerObj.utils.length;
  container.innerHTML = '';

  SHOP_ITEMS.forEach(item => {
    const card = document.createElement('div');
    card.className = 'shop-card';

    if (item.isWearableToggle) {
      const equipped = Boolean(playerObj.hasHearingAid);
      card.innerHTML = `
        <div class="shop-card-head">
          <span>${item.name}</span>
          <span class="shop-price" style="color:#4ade80; border-color:#16a34a;">FREE</span>
        </div>
        <div class="shop-desc">${item.desc}</div>
        <button class="shop-buy" style="background:${equipped ? '#38bdf8' : '#4ade80'};">
          ${equipped ? 'TAKE OFF HEARING AID' : 'PUT ON HEARING AID'}
        </button>
      `;

      const btn = card.querySelector('button');
      btn.onclick = () => {
        playerObj.hasHearingAid = !playerObj.hasHearingAid;
        document.getElementById('levin-quote').textContent = playerObj.hasHearingAid
          ? '"slipped it right on. now you can see every footstep around ya."'
          : '"took it off? alright, back to pure silence down here."';
        renderShopItems(playerObj, onPurchaseCallback);
        if (typeof onPurchaseCallback === 'function') onPurchaseCallback();
      };
    } else {
      const canAfford = playerObj.gold >= item.price;
      const hasSpace = playerObj.utils.length < 3;

      card.innerHTML = `
        <div class="shop-card-head">
          <span>${item.name}</span>
          <span class="shop-price">${item.price}g</span>
        </div>
        <div class="shop-desc">${item.desc}</div>
        <button class="shop-buy" ${!canAfford || !hasSpace ? 'disabled' : ''}>
          ${!hasSpace ? 'BELT FULL (3/3)' : (!canAfford ? 'NOT ENOUGH GOLD' : `BUY (${item.price}g)`)}
        </button>
      `;

      const btn = card.querySelector('button');
      btn.onclick = () => {
        if (playerObj.gold < item.price || playerObj.utils.length >= 3) return;
        playerObj.gold -= item.price;
        const purchased = { id: item.id, name: item.name };
        if (item.id === 'binoculars') {
          purchased.fuel = 10.0;
          purchased.maxFuel = 10.0;
        }
        playerObj.utils.push(purchased);
        document.getElementById('levin-quote').textContent = `"pleasure doin' business. ${item.name} is in your belt."`;
        renderShopItems(playerObj, onPurchaseCallback);
        if (typeof onPurchaseCallback === 'function') onPurchaseCallback();
      };
    }

    container.appendChild(card);
  });
}
