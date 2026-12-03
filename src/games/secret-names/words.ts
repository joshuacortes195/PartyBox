// every name and line of wording in secret names, plus the word bank the boards are drawn from

import type { Kind, Squad } from './engine'

export const GAME_NAME = 'Secret Names'

export const SQUAD_NAME: Record<Squad, string> = { orange: 'Orange squad', teal: 'Teal squad' }

// what each card is called once it's turned over
export const KIND_NAME: Record<Kind, string> = { orange: 'Orange word', teal: 'Teal word', bystander: 'Bystander', trap: 'Trap' }

// the board words, everyday nouns grouped loosely by theme, one word each
export const WORD_BANK: string[] = [
  // around the house
  'table', 'chair', 'lamp', 'pillow', 'blanket', 'mirror', 'window', 'door', 'carpet', 'shelf',
  'drawer', 'closet', 'curtain', 'sofa', 'bucket', 'broom', 'ladder', 'candle', 'clock', 'basket',
  'kettle', 'teapot', 'spoon', 'fork', 'plate', 'bowl', 'cup', 'jar', 'bottle', 'oven',
  'fridge', 'sink', 'towel', 'soap', 'brush', 'comb', 'key', 'lock', 'fence', 'gate',
  'roof', 'chimney', 'attic', 'garage', 'garden', 'hose', 'mailbox', 'doorbell', 'stairs', 'hammock',
  // food and drink
  'apple', 'banana', 'lemon', 'cherry', 'grape', 'melon', 'peach', 'pear', 'carrot', 'potato',
  'onion', 'pepper', 'tomato', 'pickle', 'bread', 'butter', 'cheese', 'honey', 'jam', 'cookie',
  'cake', 'pie', 'muffin', 'pancake', 'waffle', 'noodle', 'rice', 'soup', 'salad', 'pizza',
  'sandwich', 'pretzel', 'popcorn', 'cereal', 'yogurt', 'milk', 'juice', 'cocoa', 'sugar', 'salt',
  'egg', 'bean', 'corn', 'pumpkin', 'coconut', 'walnut', 'peanut', 'mango', 'olive', 'mushroom',
  // animals
  'dog', 'cat', 'horse', 'cow', 'pig', 'sheep', 'goat', 'duck', 'goose', 'chicken',
  'rabbit', 'mouse', 'squirrel', 'fox', 'wolf', 'bear', 'deer', 'moose', 'owl', 'eagle',
  'parrot', 'penguin', 'turtle', 'frog', 'snake', 'lizard', 'whale', 'dolphin', 'shark', 'octopus',
  'crab', 'lobster', 'jellyfish', 'starfish', 'seal', 'otter', 'beaver', 'zebra', 'giraffe', 'camel',
  'lion', 'tiger', 'monkey', 'gorilla', 'kangaroo', 'koala', 'panda', 'bee', 'ant', 'butterfly',
  'spider', 'snail', 'worm', 'bat', 'swan', 'flamingo', 'peacock', 'hedgehog', 'raccoon', 'llama',
  // nature and weather
  'river', 'lake', 'ocean', 'beach', 'island', 'mountain', 'valley', 'canyon', 'desert', 'forest',
  'jungle', 'meadow', 'cave', 'volcano', 'glacier', 'waterfall', 'pond', 'stream', 'cliff', 'hill',
  'rock', 'pebble', 'sand', 'shell', 'wave', 'tide', 'cloud', 'rain', 'snow', 'storm',
  'thunder', 'rainbow', 'wind', 'fog', 'frost', 'sunshine', 'moon', 'star', 'planet', 'comet',
  'tree', 'flower', 'rose', 'tulip', 'daisy', 'cactus', 'leaf', 'branch', 'root', 'seed',
  'grass', 'moss', 'acorn', 'pinecone', 'feather', 'nest', 'puddle', 'icicle', 'sunset', 'meteor',
  // getting around
  'car', 'bus', 'train', 'truck', 'bicycle', 'scooter', 'boat', 'ship', 'canoe', 'raft',
  'plane', 'rocket', 'helicopter', 'balloon', 'tractor', 'wagon', 'subway', 'taxi', 'ferry', 'sled',
  'skateboard', 'anchor', 'sail', 'wheel', 'engine', 'bridge', 'tunnel', 'road', 'highway', 'airport',
  'station', 'harbor', 'lighthouse', 'map', 'compass', 'ticket', 'suitcase', 'passport', 'tent', 'camp',
  // places in town
  'school', 'library', 'museum', 'hospital', 'bakery', 'market', 'bank', 'castle', 'palace', 'tower',
  'farm', 'barn', 'zoo', 'park', 'playground', 'stadium', 'theater', 'circus', 'church', 'factory',
  'office', 'hotel', 'restaurant', 'cafe', 'pharmacy', 'aquarium', 'fountain', 'village', 'city', 'street',
  // things people use
  'pencil', 'pen', 'crayon', 'paper', 'book', 'notebook', 'envelope', 'stamp', 'scissors', 'glue',
  'tape', 'ruler', 'eraser', 'backpack', 'umbrella', 'wallet', 'coin', 'button', 'zipper', 'needle',
  'thread', 'rope', 'chain', 'nail', 'screw', 'hammer', 'saw', 'shovel', 'rake', 'axe',
  'flashlight', 'battery', 'magnet', 'telescope', 'camera', 'phone', 'radio', 'television', 'computer', 'keyboard',
  'robot', 'toaster', 'blender', 'fan', 'heater', 'whistle', 'bell', 'trumpet', 'drum', 'guitar',
  'piano', 'violin', 'flute', 'harp', 'microphone', 'speaker', 'headphones', 'remote', 'calendar', 'globe',
  // clothes
  'hat', 'cap', 'helmet', 'crown', 'scarf', 'glove', 'mitten', 'sock', 'shoe', 'boot',
  'sandal', 'slipper', 'shirt', 'jacket', 'coat', 'sweater', 'dress', 'skirt', 'belt', 'tie',
  'pocket', 'collar', 'sleeve', 'apron', 'pajamas', 'raincoat', 'necklace', 'ring', 'bracelet', 'watch',
  // games and fun
  'ball', 'kite', 'puzzle', 'dice', 'card', 'chess', 'marble', 'yoyo', 'doll', 'teddy',
  'trophy', 'medal', 'sticker', 'party', 'present', 'ribbon', 'confetti', 'fireworks', 'parade', 'carnival',
  'magic', 'mask', 'costume', 'pirate', 'knight', 'wizard', 'dragon', 'unicorn', 'giant', 'ghost',
  'treasure', 'lantern', 'fort', 'sword', 'shield', 'arrow', 'bow', 'cannon', 'flag', 'throne',
  // jobs and people
  'doctor', 'nurse', 'teacher', 'chef', 'farmer', 'pilot', 'sailor', 'soldier', 'police', 'firefighter',
  'artist', 'singer', 'dancer', 'clown', 'judge', 'king', 'queen', 'prince', 'princess', 'baby',
  'captain', 'coach', 'referee', 'detective', 'astronaut', 'scientist', 'baker', 'builder', 'mechanic', 'dentist',
  // sports and play
  'soccer', 'tennis', 'golf', 'hockey', 'baseball', 'basketball', 'bowling', 'boxing', 'skiing', 'surfing',
  'net', 'goal', 'racket', 'jersey', 'paddle', 'skate', 'pool', 'race', 'team', 'scoreboard',
  // body and shapes
  'hand', 'foot', 'nose', 'ear', 'eye', 'tooth', 'heart', 'brain', 'bone', 'thumb',
  'knee', 'elbow', 'shoulder', 'beard', 'circle', 'square', 'triangle', 'cube', 'line', 'dot',
  // materials and odds and ends
  'gold', 'silver', 'iron', 'copper', 'glass', 'wood', 'stone', 'brick', 'plastic', 'wool',
  'silk', 'cotton', 'leather', 'diamond', 'pearl', 'crystal', 'ice', 'fire', 'smoke', 'steam',
  'shadow', 'prism', 'echo', 'spark', 'bubble', 'cord', 'plug', 'switch', 'pipe', 'tank',
  'box', 'bag', 'barrel', 'crate', 'tray', 'lid', 'hook', 'pin', 'badge', 'label',
  'letter', 'postcard', 'poster', 'painting', 'statue', 'photo', 'movie', 'song', 'story', 'joke',
  'dream', 'wish', 'secret', 'riddle', 'clue', 'code', 'signal', 'alarm', 'siren', 'beacon',
  'satellite', 'spaceship', 'alien', 'orbit', 'galaxy', 'sun', 'earth', 'asteroid', 'crater', 'nebula',
  'pyramid', 'temple', 'igloo', 'cabin', 'cottage', 'mansion', 'lab', 'vault', 'dungeon', 'maze',
  'paint', 'ink', 'chalk', 'clay', 'glitter', 'string', 'yarn', 'quilt', 'cushion', 'mattress',
  'spring', 'summer', 'autumn', 'winter', 'morning', 'night', 'noon', 'birthday', 'holiday', 'weekend',
]
