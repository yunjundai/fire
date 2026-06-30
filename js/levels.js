// ============================================================
// levels.js - 關卡資料定義
// ============================================================
window.FireEscape = window.FireEscape || {};

// 磁磚類型常數
FireEscape.TILES = {
  FLOOR: 0,
  WALL: 1,
  EXIT: 2,
  STAIRS: 3,
  ELEVATOR: 4,
  EXTINGUISHER: 5,
  FURNITURE: 6,
  DOOR: 7,
  WET_TOWEL: 8,
  FLASHLIGHT: 9,
  KEYCARD: 10,
  LOCKED_DOOR: 11,
  SURVIVOR: 12,
};

// 磁磚渲染顏色
FireEscape.TILE_COLORS = {
  0: '#2d2d44',
  1: '#1a1a2e',
  2: '#16c79a',
  3: '#3282b8',
  4: '#c4a835',
  5: '#e94560',
  6: '#3d3d56',
  7: '#6b4c1e',
};

// 將字串地圖轉換為 2D 磁磚陣列
FireEscape.parseMap = function (mapStrings) {
  const charToTile = {
    '.': 0, '#': 1, 'X': 2, 'S': 3, 'E': 4,
    'T': 5, 'U': 6, 'D': 7,
    'P': 0, 'F': 0, 'Q': 0,
    'W': 8, // Wet Towel
    'L': 9, // Flashlight
    'K': 10, // Keycard
    'R': 11, // Locked Door
    'H': 12, // Survivor
  };
  return mapStrings.map(function (row) {
    return row.split('').map(function (ch) {
      return charToTile[ch] !== undefined ? charToTile[ch] : 0;
    });
  });
};

// 在字串地圖中尋找字元位置
FireEscape.findChar = function (mapStrings, ch) {
  for (var y = 0; y < mapStrings.length; y++) {
    var x = mapStrings[y].indexOf(ch);
    if (x !== -1) return { x: x, y: y };
  }
  return { x: 1, y: 1 };
};

// 尋找所有指定字元的位置
FireEscape.findAllChars = function (mapStrings, ch) {
  var results = [];
  for (var y = 0; y < mapStrings.length; y++) {
    for (var x = 0; x < mapStrings[y].length; x++) {
      if (mapStrings[y][x] === ch) results.push({ x: x, y: y });
    }
  }
  return results;
};

// ===== 第 1 關：住家火災 =====
var level1Map = [
  '######################',
  '#........#..W..#..FF.#',
  '#..U.....R.....#.....#',
  '#........D.....D.....#',
  '#........#.....#..U..#',
  '#...U....#.....#...H.#',
  '#####D####..####..####',
  '#....................#',
  '#....U......P........#',
  '#....................#',
  '#..T....K........L...#',
  '#####.##D#######D#####',
  '#......#.......#....S#',
  '#..E...#..U....#.....#',
  '#......#.......#....X#',
  '######################',
];

// ===== 第 2 關：辦公大樓火災 =====
var level2Map = [
  '##########################',
  '#....#....#....#....#.FF.#',
  '#..U.#..U.#..U.#..U.#....#',
  '#....D....R....D....R....#',
  '#....#....#....#....#..H.#',
  '####.####.####.####.##.###',
  '#..K.......L.............#',
  '#.....U......U......U....#',
  '#........................#',
  '###.####.##D###.####.#####',
  '#......#.......#........T#',
  '#..P...D.......D.........#',
  '#......#...U...#.......W.#',
  '###D####.......####D######',
  '#......#.......#........S#',
  '#..E...#..U....#.....K...#',
  '#......#.......#........X#',
  '##########################',
];

// ===== 第 3 關：商場火災 =====
var level3Map = [
  '##############################',
  '#.U..#.U..#..........#..U..F#',
  '#....#....#..........#......#',
  '#....D....D..........D......#',
  '#..L.#....#....UU....#..W...#',
  '##D#####D##..........##R#####',
  '#....K.....................T.#',
  '#..........U....U...........#',
  '#.................H............',
  '#..U...........P...........X#',
  '#..............................',
  '#..........U....U...........#',
  '#...........................T#',
  '##D#####D##..........##R#####',
  '#....#....#....UU....#......#',
  '#.U..#....#..........#..U...#',
  '#....D....D..........D......#',
  '#....#..U.#..........#...K..#',
  '#....#....#.FF.......#.....S#',
  '##############################',
];

// 建構關卡資料
function buildLevel(mapStrings, meta, quizzes) {
  var tiles = FireEscape.parseMap(mapStrings);
  var playerStart = FireEscape.findChar(mapStrings, 'P');
  var fires = FireEscape.findAllChars(mapStrings, 'F');
  return {
    name: meta.name,
    description: meta.description,
    tiles: tiles,
    width: tiles[0].length,
    height: tiles.length,
    tileSize: 32,
    playerStart: playerStart,
    fires: fires,
    timeLimit: meta.timeLimit,
    quizzes: quizzes,
  };
}

// ===== 問答題庫 =====
var quizzes1 = [
  {
    triggerX: 9, triggerY: 3,
    question: {
      zh: '打開房門逃跑前，第一件要做的事情是什麼呢？',
      en: 'What is the very first thing you should do before opening a door?'
    },
    options: {
      zh: [
        '直接把門打開衝出去',
        '用手背摸摸看門把燙不燙',
        '用力把門踢開',
        '從窗戶跳出去'
      ],
      en: [
        'Open it and run out',
        'Feel the doorknob with the back of your hand',
        'Kick the door open',
        'Jump out the window'
      ]
    },
    correct: 1,
    explanation: {
      zh: '很棒！逃生前要先用手背摸門把，如果燙燙的，表示外面有火，絕對不能開門喔！',
      en: 'Great! If the doorknob is hot, it means there is fire outside. Never open a hot door!'
    }
  },
  {
    triggerX: 15, triggerY: 3,
    question: {
      zh: '遇到很多黑黑的濃煙時，我們應該怎麼辦？',
      en: 'What should you do when you see a lot of thick, dark smoke?'
    },
    options: {
      zh: [
        '站起來用力往前跑',
        '蹲低身體，沿著牆壁慢慢爬',
        '站在原地等別人來救我',
        '深呼吸然後衝過去'
      ],
      en: [
        'Stand up and run fast',
        'Crawl low and stay close to the wall',
        'Stand still and wait for help',
        'Take a deep breath and dash through'
      ]
    },
    correct: 1,
    explanation: {
      zh: '答對了！濃煙會往上飄，所以蹲低身體才吸得到乾淨的空氣，沿著牆壁才不會迷路。',
      en: 'Right! Smoke rises, so crawling keeps you in clean air. Staying close to the wall keeps you from getting lost.'
    }
  },
  {
    triggerX: 4, triggerY: 6,
    question: {
      zh: '發現失火了，第一時間要做什麼？',
      en: 'What is the very first thing to do when you notice a fire?'
    },
    options: {
      zh: [
        '趕快去拿喜歡的玩具',
        '保持冷靜，想想看該怎麼逃生',
        '把所有的窗戶都打開',
        '躲在棉被裡面'
      ],
      en: [
        'Grab your favorite toys',
        'Stay calm and plan your escape',
        'Open all the windows',
        'Hide under your blanket'
      ]
    },
    correct: 1,
    explanation: {
      zh: '沒錯！保持冷靜不慌張，我們才能勇敢又安全的找到逃生出口！',
      en: 'Exactly! Staying calm helps you think clearly and find the safest way out.'
    }
  },
  {
    triggerX: 20, triggerY: 11,
    question: {
      zh: '火災發生的時候，可以坐電梯下樓嗎？',
      en: 'Can you use the elevator to go down during a fire?'
    },
    options: {
      zh: [
        '可以，因為電梯比較快',
        '不可以，要走樓梯（安全梯）',
        '可以，但是要躲在角落',
        '都可以'
      ],
      en: [
        'Yes, because it is faster',
        'No, you must use the stairs',
        'Yes, but hide in the corner',
        'Either is fine'
      ]
    },
    correct: 1,
    explanation: {
      zh: '答對了！火災時電梯會停電，還會有濃煙跑進去，非常危險，一定要走樓梯喔！',
      en: 'Correct! Elevators can lose power and fill with smoke. Always use the stairs during a fire!'
    }
  }
];

var quizzes2 = [
  {
    triggerX: 3, triggerY: 9,
    question: {
      zh: '在學校或大樓聽到火災警報「鈴～」響起時，該怎麼做？',
      en: 'What should you do when you hear a fire alarm ringing?'
    },
    options: {
      zh: [
        '假裝沒聽到繼續玩',
        '跑去看看火在哪裡',
        '馬上跟著逃生路線往外走',
        '跑回教室拿書包'
      ],
      en: [
        'Ignore it and keep playing',
        'Go find where the fire is',
        'Evacuate immediately using the escape route',
        'Run back to get your backpack'
      ]
    },
    correct: 2,
    explanation: {
      zh: '沒錯！聽到警報聲就要馬上離開，不要跑回去拿東西，安全最重要！',
      en: 'Right! Leave immediately when the alarm sounds. Never go back for your belongings. Safety comes first!'
    }
  },
  {
    triggerX: 8, triggerY: 11,
    question: {
      zh: '如果火還很小，可以怎麼做？',
      en: 'What can you do if the fire is still very small?'
    },
    options: {
      zh: [
        '用力對它吹氣',
        '請大人幫忙用滅火器撲滅',
        '拿報紙蓋住它',
        '打開窗戶讓風把它吹走'
      ],
      en: [
        'Blow on it hard',
        'Ask an adult to use a fire extinguisher',
        'Cover it with newspapers',
        'Open a window to blow it away'
      ]
    },
    correct: 1,
    explanation: {
      zh: '答對了！滅火器可以滅小火，口訣是「拉、瞄、壓、掃」，但記得請大人幫忙喔！',
      en: 'Correct! A fire extinguisher can put out a small fire (Pull, Aim, Squeeze, Sweep). Always ask an adult for help!'
    }
  },
  {
    triggerX: 14, triggerY: 11,
    question: {
      zh: '在有煙的地方逃跑時，要怎麼保護鼻子和嘴巴？',
      en: 'How should you protect your nose and mouth when escaping through smoke?'
    },
    options: {
      zh: [
        '把塑膠袋套在頭上',
        '用弄濕的手帕或衣服摀住口鼻',
        '用手隨便遮一下',
        '不用保護，跑快點就好'
      ],
      en: [
        'Put a plastic bag over your head',
        'Cover them with a wet towel or clothes',
        'Just cover them with your hands',
        'No need, just run faster'
      ]
    },
    correct: 1,
    explanation: {
      zh: '很棒！濕手帕可以幫我們過濾掉一些有毒的煙，讓我們更安全地呼吸。',
      en: 'Great! A wet towel filters out some of the toxic smoke, making it safer to breathe.'
    }
  },
  {
    triggerX: 20, triggerY: 13,
    question: {
      zh: '逃出建築物之後，接下來要做什麼呢？',
      en: 'What should you do after you escape from the building?'
    },
    options: {
      zh: [
        '跑進去救我的寵物',
        '站在門口看熱鬧',
        '打 119 報警，並在安全的地方等',
        '自己跑回家'
      ],
      en: [
        'Run back in to save pets',
        'Stand at the door and watch',
        'Call 119 (911) and wait at a safe spot',
        'Run straight home'
      ]
    },
    correct: 2,
    explanation: {
      zh: '沒錯！逃出來後就絕對不可以再進去，趕快打 119 請消防員叔叔阿姨來幫忙！',
      en: 'Exactly! Never go back inside. Call the fire department and wait at a safe assembly point.'
    }
  }
];

var quizzes3 = [
  {
    triggerX: 6, triggerY: 5,
    question: {
      zh: '在人很多的大賣場遇到火災，我們該怎麼辦？',
      en: 'What should you do if there is a fire in a crowded shopping mall?'
    },
    options: {
      zh: [
        '到處亂跑',
        '用力推開前面的人',
        '跟著綠色的「逃生指示燈」排隊走',
        '坐在地上大哭'
      ],
      en: [
        'Run around randomly',
        'Push the people in front of you',
        'Follow the green "Exit" signs calmly',
        'Sit on the floor and cry'
      ]
    },
    correct: 2,
    explanation: {
      zh: '答對了！跟著綠色的指示燈走，大家排好隊才不會跌倒受傷喔。',
      en: 'Correct! Following the green exit signs in an orderly way prevents people from falling and getting hurt.'
    }
  },
  {
    triggerX: 15, triggerY: 3,
    question: {
      zh: '緊急出口標誌長什麼樣子？',
      en: 'What does an emergency exit sign look like?'
    },
    options: {
      zh: [
        '紅色的圓圈',
        '黃色的三角形',
        '綠色底，有個白色正在跑的小人',
        '藍色的正方形'
      ],
      en: [
        'A red circle',
        'A yellow triangle',
        'A green sign with a white running person',
        'A blue square'
      ]
    },
    correct: 2,
    explanation: {
      zh: '很棒！看到綠底白色的「奔跑小人」，就知道那裡是安全逃生口了！',
      en: 'Great job! The green sign with the white running figure points you to safety.'
    }
  },
  {
    triggerX: 23, triggerY: 5,
    question: {
      zh: '逃生時看到有人跌倒了，應該怎麼做？',
      en: 'What should you do if someone falls down while escaping?'
    },
    options: {
      zh: [
        '從他身上跨過去',
        '站在旁邊看',
        '小心把他扶起來，不要讓大家踩到他',
        '假裝沒看到'
      ],
      en: [
        'Step over them',
        'Stand and stare',
        'Help them up so they do not get trampled',
        'Pretend not to notice'
      ]
    },
    correct: 2,
    explanation: {
      zh: '你很有愛心！幫助別人站起來，大家才不會踩在一起發生危險。',
      en: 'Very kind! Helping others up prevents a dangerous pile-up.'
    }
  },
  {
    triggerX: 23, triggerY: 13,
    question: {
      zh: '哪一個「不是」正確的逃生方法？',
      en: 'Which of the following is NOT the correct way to escape?'
    },
    options: {
      zh: [
        '關門把火和煙擋在外面',
        '坐電梯比較快',
        '蹲低身體躲避濃煙',
        '往下走樓梯離開'
      ],
      en: [
        'Closing doors to block fire and smoke',
        'Taking the elevator because it is faster',
        'Crawling low to avoid smoke',
        'Taking the stairs down to the exit'
      ]
    },
    correct: 1,
    explanation: {
      zh: '答對了！火災時「不可以」坐電梯，是非常危險的行為喔！',
      en: 'Correct! You should NEVER take the elevator during a fire. It is extremely dangerous!'
    }
  }
];

// ===== 組裝關卡 =====
FireEscape.LEVELS = [
  buildLevel(level1Map, {
    name: { zh: '第一關：家裡失火了', en: 'Level 1: House Fire' },
    description: {
      zh: '哎呀！家裡廚房著火了！保持冷靜，找到正確的路線離開公寓吧！\n\n小提示：使用鍵盤方向鍵或左下的搖桿移動，按住 Shift 或右下按鈕「蹲低」可以躲避濃煙喔。',
      en: 'Oh no! There is a fire in the kitchen! Stay calm and find the safe way out!\n\nTip: Use Arrow keys or joystick to move. Hold Shift or the Crouch button to duck under smoke.'
    },
    timeLimit: 90,
  }, quizzes1),
  buildLevel(level2Map, {
    name: { zh: '第二關：辦公大樓著火', en: 'Level 2: Office Fire' },
    description: {
      zh: '辦公室的電腦起火了！火勢越來越大，快在濃煙中找到安全的樓梯！\n\n小提示：注意看滅火器的位置，並且遠離電梯喔！',
      en: 'The office server room is on fire! Find the stairs safely through the smoke!\n\nTip: Notice the fire extinguishers and avoid the elevators!'
    },
    timeLimit: 120,
  }, quizzes2),
  buildLevel(level3Map, {
    name: { zh: '第三關：大賣場驚魂', en: 'Level 3: Mall Fire' },
    description: {
      zh: '大賣場發生火災了！這裡空間很大，你要趕快找到綠色的「緊急出口」。\n\n小提示：跟著逃生指示標誌，小心不要亂跑迷路了！',
      en: 'Fire in the shopping mall! It is huge, so find the green Emergency Exit quickly.\n\nTip: Follow the exit signs and don\'t get lost!'
    },
    timeLimit: 150,
  }, quizzes3),
];
