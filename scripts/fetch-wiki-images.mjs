// Sources REAL, freely-licensed lead images from Wikimedia for a curated set of
// cards per deck (people / buildings / national symbols / temples / dishes ...). Only
// accepts public-domain / CC / GODL-India licenses; records attribution; downscales to
// webp. Cards not listed here, or whose image isn't clearly free, keep their emblem.
// Run after `npm i sharp --no-save`:  node scripts/fetch-wiki-images.mjs <deck>
//   1. this script     -> public/data/<deck>/art/<cardId>.webp + .art/<deck>.attribution.json
//                         (a card is fetched once; delete its .webp to fetch it again)
//   2. node scripts/update-cards-images.mjs <deck>   -> sets "image" on the cards with art
//   3. copy the attribution entries of the cards that kept their photo to
//      public/data/<deck>/credits.json (the in-deck "Image credits" panel reads it)
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const category = process.argv[2] || 'indian-politics'

// Decks whose card pictures are generated locally (ComfyUI), not fetched. On a clone
// without .art/ this script would fetch every mapped card again and write the Wikimedia
// photos over those pictures, so it stops here unless asked to do exactly that.
const PAINTED_DECKS = ['traditional-foods', 'pooja-vidhi', 'poojas']
if (PAINTED_DECKS.includes(category) && !process.argv.includes('--replace-painted')) {
  console.error(
    `${category}: this deck's pictures are generated locally, not fetched from Wikimedia.\n` +
      'Running this script would overwrite them. Add --replace-painted if that is what you want.',
  )
  process.exit(1)
}
// Decks whose pictures were made FROM the fetched photos (people and clutter removed, light
// and framing changed, with a local image model). Their credits.json marks every such card
// "adapted". Fetching again would put the plain photos back over them and leave credits
// that say "adapted" beside pictures that are not.
// 'science' is mixed: 44 cards keep their fetched photos, 14 show a better photo cut to the card
// by hand (two of them with a small retouch), 12 were remade from a photo with the image model,
// and 30 show pictures generated locally (no photo, so no credit); fetching again would
// overwrite all four kinds.
const RETOUCHED_DECKS = ['temples', 'monuments', 'science']
if (RETOUCHED_DECKS.includes(category) && !process.argv.includes('--replace-retouched')) {
  console.error(
    `${category}: this deck's pictures were made from the Wikimedia photos and then retouched.\n` +
      'Running this script would write the plain photos back over them.\n' +
      'Add --replace-retouched if that is what you want (then rebuild credits.json too).',
  )
  process.exit(1)
}

const outDir = join(root, `public/data/${category}/art`)
mkdirSync(outDir, { recursive: true })
mkdirSync(join(root, '.art'), { recursive: true })

// cardId -> exact Wikipedia article title (disambiguated where needed), per deck.
// Only people/places with genuinely free images get real photos; the license filter
// below rejects anything non-free, which then falls back to generated illustration.
const MAPS = {
  'indian-politics': {
  'br-ambedkar': 'B. R. Ambedkar',
  'jawaharlal-nehru': 'Jawaharlal Nehru',
  'lal-bahadur-shastri': 'Lal Bahadur Shastri',
  'indira-gandhi': 'Indira Gandhi',
  'morarji-desai': 'Morarji Desai',
  'charan-singh': 'Charan Singh',
  'rajiv-gandhi': 'Rajiv Gandhi',
  'vp-singh': 'V. P. Singh',
  'chandra-shekhar': 'Chandra Shekhar',
  'pv-narasimha-rao': 'P. V. Narasimha Rao',
  'deve-gowda': 'H. D. Deve Gowda',
  'ik-gujral': 'I. K. Gujral',
  'atal-bihari-vajpayee': 'Atal Bihari Vajpayee',
  'manmohan-singh': 'Manmohan Singh',
  'narendra-modi': 'Narendra Modi',
  'rajendra-prasad': 'Rajendra Prasad',
  's-radhakrishnan': 'Sarvepalli Radhakrishnan',
  'zakir-husain': 'Zakir Husain (politician)',
  'vv-giri': 'V. V. Giri',
  'fakhruddin-ali-ahmed': 'Fakhruddin Ali Ahmed',
  'neelam-sanjiva-reddy': 'Neelam Sanjiva Reddy',
  'giani-zail-singh': 'Zail Singh',
  'r-venkataraman': 'R. Venkataraman',
  'kr-narayanan': 'K. R. Narayanan',
  'apj-abdul-kalam': 'A. P. J. Abdul Kalam',
  'pratibha-patil': 'Pratibha Patil',
  'pranab-mukherjee': 'Pranab Mukherjee',
  'droupadi-murmu': 'Droupadi Murmu',
  'sardar-patel': 'Vallabhbhai Patel',
  'maulana-azad': 'Abul Kalam Azad',
  'gv-mavalankar': 'G. V. Mavalankar',
  'sukumar-sen': 'Sukumar Sen (civil servant)',
  'tn-seshan': 'T. N. Seshan',
  'jayaprakash-narayan': 'Jayaprakash Narayan',
  'ram-manohar-lohia': 'Ram Manohar Lohia',
  'jagjivan-ram': 'Jagjivan Ram',
  'vk-krishna-menon': 'V. K. Krishna Menon',
  'cd-deshmukh': 'Chintaman Dwarkanath Deshmukh',
  'kanshi-ram': 'Kanshi Ram',
  'bn-rau': 'Benegal Narsing Rau',
  'sucheta-kripalani': 'Sucheta Kripalani',
  'parliament-house': 'Parliament House (India)',
  'rashtrapati-bhavan': 'Rashtrapati Bhavan',
  'supreme-court': 'Supreme Court of India',
    'reserve-bank-of-india': 'Reserve Bank of India',
    // note: 'national-emblem' deliberately omitted — the State Emblem of India is
    // legally restricted (Prohibition of Improper Use Act); it stays an illustration.
  },
  'indian-cinema': {
    // Real people — deceased classic-era figures (often PD/CC) and living stars
    // (CC event photos). Films/concepts/events have no free imagery and stay art.
    'dadasaheb-phalke': 'Dadasaheb Phalke',
    'devika-rani': 'Devika Rani',
    'k-l-saigal': 'K. L. Saigal',
    'v-shantaram': 'V. Shantaram',
    'mehboob-khan': 'Mehboob Khan',
    'nargis': 'Nargis',
    'dilip-kumar': 'Dilip Kumar',
    'madhubala': 'Madhubala',
    'guru-dutt': 'Guru Dutt',
    'raj-kapoor': 'Raj Kapoor',
    'bimal-roy': 'Bimal Roy',
    'meena-kumari': 'Meena Kumari',
    'waheeda-rehman': 'Waheeda Rehman',
    'satyajit-ray': 'Satyajit Ray',
    'ritwik-ghatak': 'Ritwik Ghatak',
    'mrinal-sen': 'Mrinal Sen',
    'uttam-kumar': 'Uttam Kumar',
    'suchitra-sen': 'Suchitra Sen',
    'm-g-ramachandran': 'M. G. Ramachandran',
    'sivaji-ganesan': 'Sivaji Ganesan',
    'kamal-haasan': 'Kamal Haasan',
    'rajinikanth': 'Rajinikanth',
    'mani-ratnam': 'Mani Ratnam',
    'ilaiyaraaja': 'Ilaiyaraaja',
    'n-t-rama-rao': 'N. T. Rama Rao',
    'savitri': 'Savitri (actress)',
    'k-viswanath': 'K. Viswanath',
    'chiranjeevi': 'Chiranjeevi',
    's-s-rajamouli': 'S. S. Rajamouli',
    'adoor-gopalakrishnan': 'Adoor Gopalakrishnan',
    'mammootty': 'Mammootty',
    'mohanlal': 'Mohanlal',
    'dr-rajkumar': 'Rajkumar (actor)',
    'girish-karnad': 'Girish Karnad',
    'shyam-benegal': 'Shyam Benegal',
    'smita-patil': 'Smita Patil',
    'shabana-azmi': 'Shabana Azmi',
    'naseeruddin-shah': 'Naseeruddin Shah',
    'lata-mangeshkar': 'Lata Mangeshkar',
    'asha-bhosle': 'Asha Bhosle',
    'mohammed-rafi': 'Mohammed Rafi',
    'kishore-kumar': 'Kishore Kumar',
    's-p-balasubrahmanyam': 'S. P. Balasubrahmanyam',
    'naushad': 'Naushad',
    's-d-burman': 'S. D. Burman',
    'r-d-burman': 'R. D. Burman',
    'a-r-rahman': 'A. R. Rahman',
    'amitabh-bachchan': 'Amitabh Bachchan',
    'yash-chopra': 'Yash Chopra',
    'sridevi': 'Sridevi',
    'madhuri-dixit': 'Madhuri Dixit',
    'shah-rukh-khan': 'Shah Rukh Khan',
    'aamir-khan': 'Aamir Khan',
    'anurag-kashyap': 'Anurag Kashyap',
    // Places with free photos
    'ramoji-film-city': 'Ramoji Film City',
    'ftii-pune': 'Film and Television Institute of India',
  },
  monuments: {
    'qutub-minar': 'Qutb Minar',
    'iron-pillar-delhi': 'Iron pillar of Delhi',
    'red-fort': 'Red Fort',
    'humayuns-tomb': "Humayun's Tomb",
    'jama-masjid-delhi': 'Jama Masjid, Delhi',
    'india-gate': 'India Gate',
    'lotus-temple': 'Lotus Temple',
    'purana-qila': 'Purana Qila',
    'taj-mahal': 'Taj Mahal',
    'agra-fort': 'Agra Fort',
    'fatehpur-sikri': 'Fatehpur Sikri',
    'itimad-ud-daulah': "Tomb of I'timād-ud-Daulah",
    'bara-imambara': 'Bara Imambara',
    'dhamek-stupa': 'Dhamek Stupa',
    'lion-capital-sarnath': 'Lion Capital of Ashoka',
    'kashi-vishwanath': 'Kashi Vishwanath Temple',
    'dashashwamedh-ghat': 'Dashashwamedh Ghat',
    'jhansi-fort': 'Jhansi Fort',
    'amber-fort': 'Amer Fort',
    'hawa-mahal': 'Hawa Mahal',
    'city-palace-jaipur': 'City Palace, Jaipur',
    'jantar-mantar-jaipur': 'Jantar Mantar, Jaipur',
    'mehrangarh-fort': 'Mehrangarh',
    'jaisalmer-fort': 'Jaisalmer Fort',
    'chittorgarh-fort': 'Chittor Fort',
    'kumbhalgarh-fort': 'Kumbhalgarh',
    'city-palace-udaipur': 'City Palace, Udaipur',
    'dilwara-temples': 'Dilwara Temples',
    'ranakpur-temple': 'Ranakpur Jain temple',
    'junagarh-fort': 'Junagarh Fort',
    'khajuraho': 'Khajuraho Group of Monuments',
    'sanchi-stupa': 'Sanchi',
    'gwalior-fort': 'Gwalior Fort',
    'orchha-fort': 'Orchha',
    'jahaz-mahal': 'Jahaz Mahal',
    'bhimbetka': 'Bhimbetka rock shelters',
    'bhojeshwar-temple': 'Bhojeshwar Temple',
    'rani-ki-vav': 'Rani ki vav',
    'modhera-sun-temple': 'Sun Temple, Modhera',
    'somnath-temple': 'Somnath temple',
    'dwarkadhish-temple': 'Dwarkadhish Temple',
    'adalaj-stepwell': 'Adalaj Stepwell',
    'dholavira': 'Dholavira',
    'statue-of-unity': 'Statue of Unity',
    'sabarmati-ashram': 'Sabarmati Ashram',
    'ajanta-caves': 'Ajanta Caves',
    'ellora-caves': 'Ellora Caves',
    'elephanta-caves': 'Elephanta Caves',
    'gateway-of-india': 'Gateway of India',
    'cst-mumbai': 'Chhatrapati Shivaji Maharaj Terminus',
    'bibi-ka-maqbara': 'Bibi Ka Maqbara',
    'raigad-fort': 'Raigad Fort',
    'daulatabad-fort': 'Daulatabad Fort',
    'hampi': 'Hampi',
    'stone-chariot-hampi': 'Vitthala Temple, Hampi',
    'mysore-palace': 'Mysore Palace',
    'gol-gumbaz': 'Gol Gumbaz',
    'hoysaleswara-temple': 'Hoysaleswara Temple',
    'chennakeshava-temple': 'Chennakeshava Temple, Belur',
    'gomateshwara': 'Gommateshwara statue',
    'badami-caves': 'Badami cave temples',
    'pattadakal': 'Pattadakal',
    'brihadeeswarar-temple': 'Brihadisvara Temple, Thanjavur',
    'meenakshi-temple': 'Meenakshi Temple',
    'shore-temple': 'Shore Temple',
    'pancha-rathas': 'Pancha Rathas',
    'arjunas-penance': 'Descent of the Ganges (Mahabalipuram)',
    'airavatesvara-temple': 'Airavatesvara Temple',
    'ramanathaswamy-temple': 'Ramanathaswamy Temple',
    'rock-fort-trichy': 'Ucchi Pillayar Temple, Rockfort',
    'charminar': 'Charminar',
    'golconda-fort': 'Golconda',
    'qutb-shahi-tombs': 'Qutb Shahi tombs',
    'ramappa-temple': 'Ramappa Temple',
    'warangal-fort': 'Warangal Fort',
    'lepakshi-temple': 'Veerabhadra Temple, Lepakshi',
    'padmanabhaswamy-temple': 'Padmanabhaswamy Temple',
    'mattancherry-palace': 'Mattancherry Palace',
    'bekal-fort': 'Bekal Fort',
    'bom-jesus-basilica': 'Basilica of Bom Jesus',
    'se-cathedral-goa': 'Se Cathedral',
    'aguada-fort': 'Fort Aguada',
    'victoria-memorial': 'Victoria Memorial, Kolkata',
    'howrah-bridge': 'Howrah Bridge',
    'dakshineswar-temple': 'Dakshineswar Kali Temple',
    'konark-sun-temple': 'Konark Sun Temple',
    'jagannath-temple-puri': 'Jagannath Temple, Puri',
    'lingaraja-temple': 'Lingaraja Temple',
    'udayagiri-caves-odisha': 'Udayagiri and Khandagiri Caves',
    'hazarduari-palace': 'Hazarduari Palace',
    'mahabodhi-temple': 'Mahabodhi Temple',
    'nalanda': 'Nalanda',
    'golghar-patna': 'Golghar',
    'golden-temple': 'Golden Temple',
    'jallianwala-bagh': 'Jallianwala Bagh',
    'leh-palace': 'Leh Palace',
    'thiksey-monastery': 'Thikse Monastery',
    'key-monastery': 'Key Monastery',
    'kamakhya-temple': 'Kamakhya Temple',
    'rang-ghar': 'Rang Ghar',
  },
  science: {
    'aryabhata': 'Aryabhata',
    'brahmagupta': 'Brahmagupta',
    'bhaskara-ii': 'Bhāskara II',
    'bhaskara-i': 'Bhāskara I',
    'varahamihira': 'Varāhamihira',
    'madhava-of-sangamagrama': 'Madhava of Sangamagrama',
    'sushruta': 'Sushruta',
    'charaka': 'Charaka',
    'kanada': 'Kanada (philosopher)',
    'pingala': 'Pingala',
    'panini': 'Pāṇini',
    'jagadish-chandra-bose': 'Jagadish Chandra Bose',
    'cv-raman': 'C. V. Raman',
    'srinivasa-ramanujan': 'Srinivasa Ramanujan',
    'satyendra-nath-bose': 'Satyendra Nath Bose',
    'meghnad-saha': 'Meghnad Saha',
    'homi-bhabha': 'Homi J. Bhabha',
    'vikram-sarabhai': 'Vikram Sarabhai',
    'subrahmanyan-chandrasekhar': 'Subrahmanyan Chandrasekhar',
    'har-gobind-khorana': 'Har Gobind Khorana',
    'venkatraman-ramakrishnan': 'Venki Ramakrishnan',
    'prafulla-chandra-ray': 'Prafulla Chandra Ray',
    'shanti-swarup-bhatnagar': 'Shanti Swarup Bhatnagar',
    'birbal-sahni': 'Birbal Sahni',
    'salim-ali': 'Salim Ali',
    'janaki-ammal': 'Janaki Ammal',
    'anna-mani': 'Anna Mani',
    'kamala-sohonie': 'Kamala Sohonie',
    'gn-ramachandran': 'G. N. Ramachandran',
    'yellapragada-subbarow': 'Yellapragada Subbarow',
    'ms-swaminathan': 'M. S. Swaminathan',
    'verghese-kurien': 'Verghese Kurien',
    'raj-reddy': 'Raj Reddy',
    'ec-george-sudarshan': 'E. C. George Sudarshan',
    'harish-chandra': 'Harish-Chandra',
    'cr-rao': 'C. R. Rao',
    'pc-mahalanobis': 'Prasanta Chandra Mahalanobis',
    'satish-dhawan': 'Satish Dhawan',
    'ur-rao': 'Udupi Ramachandra Rao',
    'apj-abdul-kalam': 'A. P. J. Abdul Kalam',
    'asima-chatterjee': 'Asima Chatterjee',
    'obaid-siddiqi': 'Obaid Siddiqi',
    'tessy-thomas': 'Tessy Thomas',
    'raja-ramanna': 'Raja Ramanna',
    'jayant-narlikar': 'Jayant Narlikar',
    'narinder-singh-kapany': 'Narinder Singh Kapany',
    'kalpana-chawla': 'Kalpana Chawla',
    'rakesh-sharma': 'Rakesh Sharma',
    'vainu-bappu': 'Vainu Bappu',
    'isro': 'Indian Space Research Organisation',
    'drdo': 'Defence Research and Development Organisation',
    'iisc-bangalore': 'Indian Institute of Science',
    'tifr': 'Tata Institute of Fundamental Research',
    'barc': 'Bhabha Atomic Research Centre',
    'csir': 'Council of Scientific and Industrial Research',
    'iit': 'Indian Institutes of Technology',
    'indian-statistical-institute': 'Indian Statistical Institute',
    'physical-research-laboratory': 'Physical Research Laboratory',
    'raman-research-institute': 'Raman Research Institute',
    'aryabhata-satellite': 'Aryabhata (satellite)',
    'chandrayaan-1': 'Chandrayaan-1',
    'chandrayaan-2': 'Chandrayaan-2',
    'chandrayaan-3': 'Chandrayaan-3',
    'mangalyaan': 'Mars Orbiter Mission',
    'aditya-l1': 'Aditya-L1',
    'smiling-buddha': 'Smiling Buddha',
    'pokhran-ii': 'Pokhran-II',
    'green-revolution': 'Green Revolution in India',
    'white-revolution': 'Operation Flood',
    'slv-3': 'Satellite Launch Vehicle',
    'record-104-satellites': 'PSLV-C37',
    'gaganyaan': 'Gaganyaan',
    'apsara-reactor': 'Apsara (reactor)',
    'decimal-place-value': 'Hindu–Arabic numeral system',
    'raman-effect': 'Raman scattering',
    'chandrasekhar-limit': 'Chandrasekhar limit',
    'ramachandran-plot': 'Ramachandran plot',
    'ayurveda': 'Ayurveda',
    'pslv': 'Polar Satellite Launch Vehicle',
    'gslv': 'Geosynchronous Satellite Launch Vehicle',
    'param-8000': 'PARAM',
    'jaipur-foot': 'Jaipur Foot',
    'crescograph': 'Crescograph',
    'brahmos': 'BrahMos',
    'agni-missile': 'Agni (missile)',
    'tejas': 'HAL Tejas',
    'wootz-steel': 'Wootz steel',
    'aryabhatiya': 'Aryabhatiya',
    'bakhshali-manuscript': 'Bakhshali manuscript',
    // Pinned files (FILE_OVERRIDES below), so these two lines are labels only.
    'the-zero': '0',
    'seamless-celestial-globe': 'Celestial globe',
  },
  temples: {
    // Left out on purpose, so it keeps its emblem: shrinathji-nathdwara. Commons has
    // no free photo of the temple itself (checked Dec 2026), only a 275x189 crop of
    // a gateway, pichwai paintings and views of the town.
    'kedarnath': 'Kedarnath Temple',
    'badrinath': 'Badrinath Temple',
    'gangotri': 'Gangotri Temple',
    'yamunotri': 'Yamunotri Temple',
    'tungnath': 'Tungnath',
    'vaishno-devi': 'Vaishno Devi Temple',
    'amarnath': 'Amarnath Temple',
    'martand-sun-temple': 'Martand Sun Temple',
    'jwala-ji': 'Jwalamukhi temple, Himachal Pradesh',
    'hidimba-devi-temple': 'Hidimba Devi Temple',
    'harmandir-sahib': 'Golden Temple',
    'akshardham-delhi': 'Swaminarayan Akshardham (Delhi)',
    'laxminarayan-temple-delhi': 'Laxminarayan Temple',
    'kashi-vishwanath-temple': 'Kashi Vishwanath Temple',
    'ram-mandir-ayodhya': 'Ram Mandir',
    'krishna-janmasthan': 'Krishna Janmasthan Temple Complex',
    'banke-bihari': 'Banke Bihari Temple',
    'brahma-temple-pushkar': 'Brahma Temple, Pushkar',
    'karni-mata': 'Karni Mata Temple',
    'dilwara-jain-temples': 'Dilwara Temples',
    'ranakpur-jain-temple': 'Ranakpur Jain temple',
    'khatu-shyam': 'Khatu Shyam Temple',
    'somnath': 'Somnath Temple',
    'dwarka-dwarkadhish': 'Dwarkadhish Temple',
    'nageshwar': 'Nageshvara Jyotirlinga',
    'ambaji': 'Ambaji Temple',
    'sun-temple-modhera': 'Sun Temple, Modhera',
    'palitana': 'Palitana temples',
    'mahakaleshwar': 'Mahakaleshwar Jyotirlinga',
    'omkareshwar': 'Omkareshwar Temple',
    'kandariya-mahadeva': 'Kandariya Mahadeva Temple',
    'ram-raja-orchha': 'Ram Raja Temple',
    'chausath-yogini-mitaoli': 'Chausath Yogini Temple, Mitaoli',
    'danteshwari': 'Danteshwari Temple',
    'trimbakeshwar': 'Trimbakeshwar Shiva Temple',
    'bhimashankar': 'Bhimashankar Temple',
    'grishneshwar': 'Grishneshwar Temple',
    'kailasa-temple-ellora': 'Kailasa Temple, Ellora',
    'siddhivinayak': 'Siddhivinayak Temple, Mumbai',
    'shirdi-sai-baba': 'Shri Sai Baba Temple, Shirdi',
    'mahalakshmi-kolhapur': 'Mahalakshmi Temple, Kolhapur',
    'vitthal-pandharpur': 'Vithoba Temple, Pandharpur',
    'shani-shingnapur': 'Shani Shingnapur',
    'mangeshi': 'Mangueshi Temple',
    'puri-jagannath': 'Jagannath Temple, Puri',
    'konark-surya-temple': 'Konark Sun Temple',
    'lingaraj-bhubaneswar': 'Lingaraja Temple',
    'mukteshwar': 'Mukteshvara Temple, Bhubaneswar',
    'dakshineswar-kali': 'Dakshineswar Kali Temple',
    'kalighat': 'Kalighat Kali Temple',
    'belur-math': 'Belur Math',
    'bishnupur-terracotta': 'Temples of Bishnupur',
    'mahabodhi-bodh-gaya': 'Mahabodhi Temple',
    'vishnupad-gaya': 'Vishnupad Temple',
    'baidyanath-dham': 'Baidyanath Temple',
    'kamakhya': 'Kamakhya Temple',
    'tripura-sundari': 'Tripura Sundari Temple',
    'govindajee-imphal': 'Shree Govindajee Temple',
    'nartiang-durga': 'Nartiang Durga Temple',
    'siddheshwar-dham-namchi': 'Siddhesvara Dham',
    'virupaksha-hampi': 'Virupaksha Temple, Hampi',
    'vitthala-temple-hampi': 'Vitthala Temple, Hampi',
    'belur-chennakeshava': 'Chennakeshava Temple, Belur',
    'durga-temple-aihole': 'Durga temple, Aihole',
    'udupi-krishna': 'Udupi Sri Krishna Matha',
    'dharmasthala': 'Dharmasthala Temple',
    'murudeshwar': 'Murdeshwar',
    'chamundeshwari': 'Chamundeshwari Temple',
    'sringeri-sharada': 'Sringeri Sharada Peetham',
    'shravanabelagola': 'Shravanabelagola',
    'tirumala-venkateswara': 'Venkateswara Temple, Tirumala',
    'srisailam-mallikarjuna': 'Mallikarjuna Temple, Srisailam',
    'srikalahasti': 'Srikalahasteeswara temple',
    'kanaka-durga': 'Kanaka Durga Temple',
    'simhachalam': 'Varaha Lakshmi Narasimha temple, Simhachalam',
    'lepakshi-veerabhadra': 'Veerabhadra Temple, Lepakshi',
    'yadadri': 'Lakshmi Narasimha Temple, Yadadri',
    'bhadrachalam': 'Bhadrachalam Temple',
    'ramappa-rudreshwara': 'Ramappa Temple',
    'thousand-pillar-temple': 'Thousand Pillar Temple',
    'madurai-meenakshi': 'Meenakshi Temple',
    'brihadisvara-thanjavur': 'Brihadisvara Temple, Thanjavur',
    'srirangam': 'Ranganathaswamy Temple, Srirangam',
    'chidambaram-nataraja': 'Nataraja Temple, Chidambaram',
    'arunachaleswarar': 'Arunachalesvara Temple',
    'ekambareswarar': 'Ekambareswarar Temple (Kanchipuram)',
    'kanchi-kamakshi': 'Kamakshi Amman Temple',
    'jambukeswarar': 'Jambukeswarar Temple, Thiruvanaikaval',
    'rameswaram': 'Ramanathaswamy Temple',
    'palani-murugan': 'Palani Murugan Temple',
    'kapaleeshwarar': 'Kapaleeshwarar Temple',
    'shore-temple-mamallapuram': 'Shore Temple',
    'kanyakumari-amman': 'Bhagavathy Amman Temple, Kanyakumari',
    'anantha-padmanabhaswamy': 'Padmanabhaswamy Temple',
    'sabarimala': 'Sabarimala Temple',
    'guruvayur': 'Guruvayur Temple',
    'vadakkunnathan': 'Vadakkunnathan Temple',
    'attukal-bhagavathy': 'Attukal Temple',
    'manakula-vinayagar': 'Manakula Vinayagar Temple',
  },
  'traditional-foods': {
    // Left out on purpose (no free photo of the dish itself on Commons, checked
    // Dec 2026), so these keep their emblem: skyu, kafuli, bajra-khichdi,
    // bhutte-ka-kees, fara, bore-baasi, sattu-sharbat, mizo-bai (the one free
    // photo is a small shot of a whole Mizo meal).
    'rogan-josh': 'Rogan josh',
    'wazwan': 'Wazwan',
    'kahwa': 'Kahwah',
    'butter-tea': 'Butter tea',
    'himachali-dham': 'Dham (food)',
    'siddu': 'Siddu (bread)', // pinned below; plain 'Siddu' redirects to a politician
    'bal-mithai': 'Bal Mithai',
    'sarson-da-saag': 'Sarson ka saag',
    'amritsari-kulcha': 'Kulcha',
    'lassi': 'Lassi',
    'butter-chicken': 'Butter chicken',
    'chole-bhature': 'Chole bhature',
    'paranthe-wali-gali': 'Paranthe Wali Gali',
    'daulat-ki-chaat': 'Daulat ki chaat',
    'galouti-kebab': 'Galouti kebab',
    'awadhi-biryani': 'Awadhi biryani',
    'agra-petha': 'Petha',
    'mathura-peda': 'Mathura peda',
    'banarasi-paan': 'Paan',
    'thandai': 'Thandai',
    'dal-baati-churma': 'Dal baati',
    'laal-maas': 'Laal maans',
    'ker-sangri': 'Ker sangri',
    'ghevar': 'Ghevar',
    'pyaaz-kachori': 'Pyaaz Kachori',
    'dhokla': 'Dhokla',
    'thepla': 'Thepla',
    'undhiyu': 'Undhiyu',
    'khandvi': 'Khandvi (food)',
    'fafda-jalebi': 'Fafda',
    'vada-pav': 'Vada pav',
    'pav-bhaji': 'Pav bhaji',
    'misal-pav': 'Misal',
    'puran-poli': 'Puran poli',
    'ukadiche-modak': 'Modak',
    'goan-fish-curry': 'Fish curry',
    'vindaloo': 'Vindaloo',
    'bebinca': 'Bebinca',
    'indori-poha': 'Indori poha',
    'dal-bafla': 'Dal bafla',
    'litti-chokha': 'Litti (dish)',
    'thekua': 'Thekua',
    'silao-khaja': 'Silao Khaja',
    'dhuska': 'Dhooska',
    'mishti-doi': 'Mishti doi',
    'sandesh': 'Sandesh (confectionery)',
    'shorshe-ilish': 'Shorshe ilish',
    'kathi-roll': 'Kati roll',
    'kolkata-biryani': 'Kolkata biryani',
    'phuchka': 'Panipuri',
    'rasgulla': 'Rasgulla',
    'chhena-poda': 'Chhena poda',
    'dalma': 'Dalma (food)',
    'pakhala': 'Pakhala',
    'dahibara-aloodum': 'Dahibara Aludam',
    'masor-tenga': 'Masor tenga',
    'khar': 'Khar (cuisine)',
    'assam-tea': 'Assam tea',
    'thukpa': 'Thukpa',
    'momo': 'Momo (food)',
    'sel-roti': 'Sel roti',
    'pork-with-bamboo-shoot': 'Naga cuisine',
    'axone': 'Akhuni',
    'eromba': 'Eromba',
    'chak-hao-kheer': 'Chak-hao',
    'jadoh': 'Jadoh',
    'mui-borok': 'Tripuri cuisine',
    'bisi-bele-bath': 'Bisi bele bath',
    'mysore-pak': 'Mysore pak',
    'ragi-mudde': 'Ragi mudde',
    'masala-dosa': 'Masala dosa',
    'pandi-curry': 'Pandi curry',
    'sadya': 'Sadya',
    'appam-stew': 'Appam',
    'puttu-kadala': 'Puttu',
    'karimeen-pollichathu': 'Karimeen pollichathu',
    'palada-payasam': 'Payasam',
    'idli-sambar': 'Idli',
    'ven-pongal': 'Pongal (dish)',
    'chettinad-chicken': 'Chicken Chettinad',
    'filter-coffee': 'Indian filter coffee',
    // 'Tirunelveli halwa' redirects to the city; the halwa's own photo leads the
    // article on Iruttu Kadai, the shop that made it famous.
    'tirunelveli-halwa': 'Iruttu Kadai',
    'jigarthanda': 'Jigarthanda (drink)',
    'pesarattu': 'Pesarattu',
    'pulihora': 'Pulihora',
    'gongura-pachadi': 'Gongura',
    'pootharekulu': 'Pootharekulu',
    'tirupati-laddu': 'Tirupati laddu',
    'hyderabadi-biryani': 'Hyderabadi biryani',
    'hyderabadi-haleem': 'Hyderabadi haleem',
    'qubani-ka-meetha': 'Qubani-ka-Meetha',
    'irani-chai': 'Irani chai',
  },
  // Pooja Process (deck id pooja-vidhi): the samagri cards (physical things) take a photo of the thing.
  // Steps, mantras and concepts take a free Commons image only where one shows the
  // card's own subject (added Dec 2026): a photo of the act or the object, a
  // painting, manuscript or sculpture of the deity or the text, or a plate from
  // S. C. Belnos's "The Sundhya, or the Daily Prayers of the Brahmins" (1851).
  // Those are all pinned files (FILE_OVERRIDES below), so the article named on
  // such a line is a label only and is never looked up.
  // Twelve cards keep the emblem, because Commons has nothing free that shows them
  // (searched Dec 2026): akshata, tirtha, sankalpa, om-jai-jagdish-hare,
  // shanti-mantra, bija-mantras, manasa-pooja, muhurta, gotra, atithi-devo-bhava,
  // navadha-bhakti, pancha-mahayajna.
  // yajnopavita: its first photo showed a recognisable person at a family rite, so
  // the owner chose the emblem (Dec 2026). It now shows the thread alone; keep it
  // to images with no person in them.
  'pooja-vidhi': {
    'achamana': 'Achamana',
    'pranayama': 'Pranayama',
    'vighneshwara-pooja': 'Ganesha',
    'dhyana-avahana': 'Puja (Hinduism)',
    'asana-padya-arghya': 'Arghya',
    'abhisheka': 'Abhisheka',
    'vastra-alankara': 'Puja (Hinduism)',
    'gandha': 'Sandalwood',
    'pushpa': 'Puja (Hinduism)',
    'dhupa': 'Dhupa',
    'deepa': 'Nilavilakku',
    'naivedya': 'Naivedya',
    'tambula': 'Paan',
    'aarti': 'Arti (Hinduism)',
    'pradakshina': 'Parikrama',
    'namaskara': 'Ashtanga Namaskara',
    'mantra-pushpanjali': 'Mantrapushpanjali',
    'visarjana': 'Durga Puja',
    'archana': 'Archana (Hinduism)',
    'prana-pratishtha': 'Prana pratishtha',
    'ahuti-purnahuti': 'Homa (ritual)',
    'japa': 'Japa',
    'kalasha': 'Kalasha',
    'coconut': 'Coconut',
    'toran': 'Toran (art)',
    'kumkum': 'Kumkuma',
    'haldi': 'Turmeric',
    'vibhuti': 'Vibhuti',
    'tilaka': 'Tilaka',
    'tulsi': 'Tulasi in Hinduism',
    'bilva': 'Aegle marmelos',
    'durva': 'Cynodon dactylon',
    'diya': 'Diya (lamp)',
    'karpura': 'Camphor',
    'ghanta': 'Ghanta',
    'shankha': 'Shankha',
    'pooja-thali': 'Puja thali',
    'ganga-jal': 'Ganges',
    'mauli': 'Kalava',
    'yajnopavita': 'Upanayana',
    'rudraksha': 'Rudraksha',
    'japa-mala': 'Japamala',
    'yantra': 'Sri Yantra',
    'shaligrama': 'Shaligram',
    'shiva-linga': 'Lingam',
    'murti': 'Murti',
    'rangoli-kolam': 'Rangoli',
    'swastika': 'Swastika',
    'havan-kund': 'Homa (ritual)',
    'ghee': 'Ghee',
    'darbha': 'Desmostachya bipinnata',
    'panchamrita': 'Panchamrita',
    'prasada': 'Prasada',
    'bhog': 'Chhappan Bhog',
    'navadhanya': 'Navadhanya',
    'nirmalya': 'Nirmalya',
    'padma': 'Nelumbo nucifera',
    'famous-prasadams': 'Tirupati Laddu',
    'om': 'Om',
    'gayatri-mantra': 'Gayatri Mantra',
    'mahamrityunjaya-mantra': 'Mahamrityunjaya Mantra',
    'vakratunda-mahakaya': 'Ganesha',
    'sahasranama': 'Vishnu Sahasranama',
    'hanuman-chalisa': 'Hanuman Chalisa',
    'sri-rudram': 'Shri Rudram',
    'vedic-suktas': 'Purusha Sukta',
    'om-namah-shivaya': 'Om Namah Shivaya',
    'shodashopachara': 'Puja (Hinduism)',
    'panchopachara': 'Puja (Hinduism)',
    'dakshina-dana': 'Dāna',
    'agni-deva': 'Agni',
    'mudras': 'Mudra',
    'bhajan-kirtan': 'Kirtan',
    'panchanga': 'Panchangam',
    'tithi': 'Tithi',
    'rahu-kala': 'Rahu',
    'pooja-room': 'Puja (Hinduism)',
    'purohit-yajamana': 'Purohita',
    'upavasa': 'Upavasa',
    'darshan': 'Darshan (Indian religions)',
    'temple-parts': 'Hindu temple architecture',
    'agamas': 'Agama (Hinduism)',
    'number-108': 'Japamala',
    'vrat-katha': 'Satyanarayana Puja',
    'sattvic-food': 'Sattvic diet',
    'panchayatana-pooja': 'Panchayatana puja',
    'homa': 'Homa (ritual)',
    'utsava-murti': 'Utsava',
  },
  // Poojas & Vrats: a free Commons image where one shows the observance itself or,
  // for a vow, a recitation or a holy period (added Dec 2026), its deity, its text
  // or its fasting food. Fifteen cards keep the emblem:
  //  - ten with nothing of their own to picture, or nothing free on Commons that
  //    shows them (searched Dec 2026; what there is shows another rite or deity, a
  //    poster or drawing, or a private close-up): akshaya-tritiya, suprabhatam,
  //    avani-avittam, weekday-vrats, mahamrityunjaya-homa, ayush-homa,
  //    sixteen-samskaras, seemantham, namakarana, chopda-pooja;
  //  - five home and family rites. The first photos of thirteen such cards showed
  //    recognisable people in a private moment (four of them children). A free
  //    licence covers copyright, not the consent of the people pictured, so the
  //    owner chose the emblem for all thirteen (Dec 2026). Five still keep it:
  //    mundan, upanayana, saptapadi, shashtiabdapurti, shraddha. The other eight
  //    now use an image with no person in it (an object, a painting, a sculpture):
  //    govardhan-pooja, bhai-dooj, kojagari-lakshmi-pooja, thai-pongal, go-pooja,
  //    annaprashana, vidyarambham, vivaha. Do not pin a photo of people to any of
  //    the thirteen.
  poojas: {
    'ganesh-chaturthi-pooja': 'Ganesh Chaturthi',
    'lakshmi-pooja-diwali': 'Lakshmi Puja',
    'dhanteras-pooja': 'Dhanteras',
    'naraka-chaturdashi': 'Naraka Chaturdashi',
    'govardhan-pooja': 'Govardhan Puja',
    'bhai-dooj': 'Bhai Dooj',
    'durga-pooja': 'Durga Puja',
    'ghatasthapana': 'Ghatasthapana',
    'kanya-pooja': 'Kanya Puja',
    'ayudha-pooja': 'Ayudha Puja',
    'vijayadashami-pooja': 'Vijayadashami',
    'navaratri-golu': 'Golu',
    'kojagari-lakshmi-pooja': 'Sharad Purnima',
    'kali-pooja': 'Kali Puja',
    'saraswati-pooja': 'Vasant Panchami',
    'maha-shivaratri': 'Maha Shivaratri',
    'rudrabhishek': 'Abhisheka',
    'janmashtami-pooja': 'Krishna Janmashtami',
    'rama-navami-pooja': 'Rama Navami',
    'hanuman-jayanti-pooja': 'Hanuman Jayanti',
    'guru-purnima-pooja': 'Guru Purnima',
    'nag-panchami-pooja': 'Naga Panchami',
    'raksha-bandhan-pooja': 'Raksha Bandhan',
    'holika-dahan': 'Holika Dahan',
    'makar-sankranti-pooja': 'Makar Sankranti',
    'thai-pongal': 'Pongal (festival)',
    'ratha-saptami': 'Ratha Saptami',
    'ugadi-gudi-padwa': 'Gudi Padwa',
    'vishukkani': 'Vishu',
    'onam-pooja': 'Onam',
    'bathukamma': 'Bathukamma',
    'bonalu': 'Bonalu',
    'chhath-pooja': 'Chhath',
    'vishwakarma-pooja': 'Vishwakarma Puja',
    'tulsi-vivah': 'Tulasi Vivaha',
    'kartik-purnima': 'Dev Deepawali (Varanasi)',
    'karthigai-deepam': 'Karthika Deepam',
    'skanda-shashti': 'Skanda Shashti',
    'thaipusam': 'Thaipusam',
    'vaikuntha-ekadashi': 'Vaikuntha Ekadashi',
    'anant-chaturdashi': 'Anant Chaturdashi',
    'gowri-habba': 'Gowri Habba',
    'gangaur': 'Gangaur',
    'satyanarayan-pooja': 'Satyanarayana Puja',
    'griha-pravesh': 'Griha Pravesh',
    'bhoomi-pooja': 'Bhumi Puja',
    'vahana-pooja': 'Vahana Puja',
    'navagraha-pooja': 'Navagraha',
    'shani-pooja': 'Shani',
    'go-pooja': 'Mattu Pongal',
    'ganga-aarti': 'Ganga Aarti',
    'jagran': 'Jagran',
    'kumbhabhishekam': 'Kumbhabhishekam',
    'brahmotsavam': 'Srivari Brahmotsavam',
    'akhand-ramayan-path': 'Ramcharitmanas',
    'bhagavata-saptah': 'Bhagavata Purana',
    'karva-chauth': 'Karva Chauth',
    'vat-savitri': 'Vat Purnima',
    'teej': 'Teej',
    'ekadashi-vrat': 'Ekadashi',
    'pradosh-vrat': 'Pradosha',
    'shravan-somvar': 'Shravana (month)',
    'mangala-gauri-vrat': 'Mangala Gauri Vrata',
    'sankashti-chaturthi': 'Sankashti Chaturthi',
    'varalakshmi-vratam': 'Varalakshmi Vratam',
    'santoshi-maa-vrat': 'Santoshi Mata',
    'ahoi-ashtami': 'Ahoi Ashtami',
    'jitiya-vrat': 'Jivitputrika',
    'mandala-vratam': 'Sabarimala',
    'chaturmas': 'Chaturmasya',
    'ganapati-homa': 'Ganapati Homa',
    'chandi-homa': 'Chandi Homa',
    'sudarshana-homa': 'Sudarshana Homa',
    'agnihotra': 'Agnihotra',
    'athirathram': 'Athirathram',
    'annaprashana': 'Annaprashana',
    'vidyarambham': 'Vidyarambham',
    'vivaha': 'Kalyanasundara',
    'kanyadaan': 'Kanyadaan',
    'mangalsutra': 'Mangala sutra',
    'haldi-ceremony': 'Gaye holud',
    'kanwar-yatra': 'Kanwar Yatra',
    'kumbh-mela-snan': 'Kumbh Mela',
    'puri-rath-yatra': 'Ratha Yatra (Puri)',
    'pandharpur-wari': 'Pandharpur Wari',
  },
}
const MAP = MAPS[category] || {}

// Override the auto-picked infobox image for cards where the infobox photo isn't
// clearly free (or is the wrong subject), but a specific known freely-licensed file
// exists. Pinning the file keeps real people/places on real photos instead of art.
const FILE_OVERRIDES = {
  'indian-politics': {
    'jawaharlal-nehru': 'File:Jawaharlal Nehru 1949.jpg',
    // Infobox photo is GFDL-1.2 (not in our accepted set); use a GODL-India PMO portrait.
    'deve-gowda': 'File:The former Prime Minister, Shri H.D. Deve Gowda calling on the Prime Minister, Shri Narendra Modi, in New Delhi on June 03, 2015 (cropped).jpg',
    // Auto-picker grabs the restricted court emblem; pin a CC BY-SA building photo instead.
    'supreme-court': 'File:Supreme Court of India front view 02.jpg',
    // 'sukumar-sen' has no free photograph; the only free file is the 2020 India Post
    // stamp, whose crop lands on the Election Commission logo (not his face), so he
    // stays an illustration.
  },
  'indian-cinema': {
    // filled in after a first pass reveals which infobox photos are non-free / wrong subject
  },
  monuments: {
    // Pinned free Commons files where the auto-picked infobox image was non-free
    // (GFDL/FAL) or missing. Each verified CC/PD via the Commons API. Nine were changed
    // on 2026-12-10 to photos that show the whole monument (the cards' pictures are made
    // from them; this deck is guarded by RETOUCHED_DECKS).
    'humayuns-tomb': "File:Humayun's Tomb, Delhi 1.jpg",
    'agra-fort': 'File:Amar Singh gate, Agra Fort.jpg',
    'itimad-ud-daulah': 'File:India (Agra) Tomb of Itimad-Ud-Daulah built by Empress Nur Jahan (32384871154).jpg',
    'dilwara-temples': 'File:Dilwara temple at mount abu.jpg',
    'gateway-of-india': 'File:Gateway Of India.jpg',
    'mysore-palace': 'File:Mysore Palace full front view.jpg',
    'bara-imambara': 'File:View of Bara Imambara, Lucknow.jpg',
    'ellora-caves': 'File:Ellora Cave 16 Kailasa Temple.jpg',
    'stone-chariot-hampi': 'File:Stone Chariot, Hampi 4.jpg',
    'jahaz-mahal': 'File:Jahaz Mahal, Mandu at evening.jpg',
    'rock-fort-trichy': 'File:ROCKFORT TEMPLE, Trichy.jpg',
    'howrah-bridge': 'File:The Howrah Bridge, Kolkata, India.jpg',
    'hazarduari-palace': 'File:Hazarduari Palace (Murshidabad) - Front.JPG',
    'warangal-fort': 'File:A torana, gate to sacred precinct, Warangal Fort Park and Museum, Telangana, India - 8.jpg',
  },
  science: {
    // Pinned free Commons files where the infobox image was non-free or missing
    // (found + license-verified via the Commons API).
    'drdo': 'File:DRDO Bhawan2.jpg',
    'iisc-bangalore': 'File:Main Building, Indian Institute of Science, Bangalore, Karnataka, India (2017).jpg',
    'tifr': 'File:TIFR (Tata Institute for Fundamental Research) Mumbai (VMCAI 2015).jpg',
    'indian-statistical-institute': 'File:Indian Statistical Institute, Kolkata.jpg',
    'barc': 'File:BARC nuclear reactor.JPG',
    'subrahmanyan-chandrasekhar': 'File:Subrahmanyan Chandrasekhar harvard.jpg',
    'har-gobind-khorana': 'File:Har Gobind Khorana.jpg',
    'cr-rao': 'File:Calyampudi Radhakrishna Rao close-up (cropped).JPG',
    'obaid-siddiqi': 'File:The President, Dr. A.P.J. Abdul Kalam presenting Padma Vibhushan to Prof. Obaid Siddiqi, an eminent scientist, at investiture ceremony, in New Delhi on March 29, 2006.jpg',
    'jaipur-foot': 'File:Dr Koneru Satya Prasad with child amputees provided with jaipur foot.jpg',
    'wootz-steel': 'File:South Indian Wootz Steel Sword.jpg',
    'green-revolution': 'File:Agriculture in India tractor farming Punjab preparing field for a wheat crop without burning previous crop stalk.jpg',
    // Dec 2026: better photos for 17 cards, each picked by hand and licence-checked through
    // the Commons API. The card pictures were then cut from the full-size files by hand (the
    // part that shows the subject above the card's title), three were cleaned with a local
    // image model and two carry a small retouch: see .content/_tools/foodgen/README.md,
    // "Science & Innovation". A fresh fetch would centre-crop the plain files again.
    'slv-3': 'File:SLV-3 launch.jpg',
    'the-zero': 'File:0121521 Chaturbhuj Temple, Gwalior Fort, Madhya Pradesh 37 (where is zero in this Hindu inscription).jpg',
    'seamless-celestial-globe': 'File:At the Science Museum, London 2025 033.jpg',
    'asima-chatterjee': 'File:Asima Chatterjee - Calcutta 1993-03-29 35.tif',
    'anna-mani': 'File:Statue of Anna Mani.jpg',
    'vainu-bappu': 'File:40-inch telescope building at Vainu Bappu Observatory.JPG',
    'sushruta': 'File:Shushrut statue.jpg',
    'charaka': 'File:Charak statue.jpg',
    'isro': 'File:Isro headquarters.jpg',
    'physical-research-laboratory': 'File:P R L.JPG',
    'chandrayaan-1': 'File:Chandrayaan-1-02.jpg',
    'raman-research-institute': 'File:Raman Research Institute, C.V. Raman Avenue, Sadashivanagar, Bengaluru, India (2020).jpg',
    'tejas': 'File:HAL Tejas (LA-5018) of Squadron 18 Flying Bullets.jpg',
    'tessy-thomas': 'File:Tessy thomas.png',
    'iit': 'File:IIT Kharagpur 2016.jpg',
    'chandrayaan-3': 'File:Chandrayaan-3 – Image of Vikram lander on lunar surface taken by Pragyan rover navcam at 1104 IST, 30 August 2023 from 15 meters away (without text).webp',
  },
  temples: {
    // Pinned free Commons files (each licence-checked through the Commons API) where
    // the article's lead image was missing, non-free (GFDL / Free Art License), too
    // small for a 600x900 card, or did not show the temple itself (a crowd, a side
    // gate, the town, a night shot, a watermark, a tower lost in the crop).
    'gangotri': 'File:Gangotri temple in Uttarakhand..jpg',
    'yamunotri': 'File:Yamunotri Temple - panoramio.jpg',
    'vaishno-devi': 'File:Vaishno Devi Bhawan 2.jpg',
    'laxminarayan-temple-delhi': 'File:Sri Laxminarayan temple, New Delhi, India (2010).jpg',
    // A hand-tinted lantern slide of about 1915 that shows the gold-plated spire and
    // dome; the article's modern lead photo is only 621x452.
    'kashi-vishwanath-temple': 'File:Benares- The Golden Temple, India, ca. 1915 (IMP-CSCNWW33-OS14-66).jpg',
    // The temple's own main gate; the article's lead photo shows the sign of another
    // Vrindavan shrine (Radha Sneh Bihari).
    'banke-bihari': 'File:Bankebihari temple main gate Vrindavan.JPG',
    'brahma-temple-pushkar': 'File:Pushkar Brahma Temple, at Pushkar in Rajasthan 09.jpg',
    // The carved marble ceiling the temples are famous for (the monuments deck shows the outside).
    'dilwara-jain-temples': 'File:DILWADA TEMPLE.JPG',
    'ranakpur-jain-temple': 'File:Jain Temple Ranakpur.jpg',
    'ambaji': 'File:0081323 Arasuri Ambaji mandir, Shakti Peeth, north Gujarat 044.jpg',
    'palitana': 'File:Palitana temples 13.jpg',
    // The Dantewada temple the card is about, not its namesake in Jagdalpur.
    'danteshwari': 'File:0011122 Dantewada Danteswari Mata Mandir Chattisgarh 060.jpg',
    'trimbakeshwar': 'File:Trimbakeshwar Shiva Temple, Trimbak, Nashik District, Maharastra.jpg',
    'bhimashankar': 'File:Bhimashankar temple 2, pune.jpg',
    // Seen from the cliff it was cut out of; the centre crop leaves out a date stamp.
    'kailasa-temple-ellora': 'File:TOP VIEW OF KAILASH TEMPLE ELLORA.jpg',
    'konark-surya-temple': 'File:Sun Temple Main Structure, Konark, Orissa.jpg',
    'dakshineswar-kali': 'File:Dakshineswar Kali Temple, North 24 Parganas district, India.jpg',
    'kalighat': 'File:Kalighat Temple, Kalighat.jpg',
    'bishnupur-terracotta': 'File:Jor Bangla Temple, Bishnupur, West Bengal, India.jpg',
    'nartiang-durga': 'File:Nartiang Durga Temple -3.jpg',
    'siddheshwar-dham-namchi': 'File:The statue of Shiva at Char dham, Namchi.jpg',
    'vitthala-temple-hampi': 'File:Hampi Garuda stone chariot.jpg',
    'durga-temple-aihole': 'File:Durga Temple - Aihole with cloud.jpg',
    'shravanabelagola': 'File:The Gommateshwara Statue, Shravanabelagola 01.jpg',
    'srisailam-mallikarjuna': 'File:Night view of Srisailam Temple South Gopuram.jpg',
    'simhachalam': 'File:Simhachalam temple front.jpg',
    'yadadri': 'File:Sri Lakshminarasimha Swamy Temple Yadagirigutta Yadadri Telangana 10.jpg',
    'madurai-meenakshi': 'File:Golden Lily Pond and South Gopuram at Meenakshi Amman Temple , Madurai.jpg',
    'brihadisvara-thanjavur': 'File:Brihadisvara Temple, Thanjavur, Tamil Nadu, India.jpg',
    'kapaleeshwarar': 'File:CHK11-Kapaleeshwarar-temple-East-gopuram-1.jpg',
    'kanyakumari-amman': 'File:Kanyakumari Bhagavathy Amman.jpg',
    'sabarimala': 'File:Sabarimala 4.jpg',
    'guruvayur': 'File:009392022 Guruvayur temple, Kerala 024.jpg',
    'attukal-bhagavathy': 'File:Attukal Bhagavathy temple 1.jpg',
  },
  'traditional-foods': {
    // Pinned free Commons files (each licence-checked through the Commons API) where
    // the article's lead image was missing, non-free, too small for a 600x900 card,
    // or showed something other than the dish (a redirect to a wider article, a
    // restaurant front, a postage stamp, a version cooked abroad).
    'kahwa': 'File:Kashmiri Kahwa (51549).jpg',
    'himachali-dham': 'File:Kangri Dham with chana dal , maani and white rice.jpg',
    'siddu': 'File:Siddu – Traditional Steamed Bread from Himachal Pradesh.jpg',
    'sarson-da-saag': 'File:Sarson ka Saag aur Makki ki roti.jpg',
    'amritsari-kulcha': 'File:Amritsari kulcha with cholle.jpg',
    'daulat-ki-chaat': 'File:Daulat ki chat, Delhi, India.jpg',
    'awadhi-biryani': 'File:Lucknowi Mutton Matka Dum Biriyani.jpg',
    'mathura-peda': 'File:Pera - Sweet - Banke Bihari Mandir Area - Vrindavan - 2013-02-22 4793.JPG',
    'banarasi-paan': 'File:Varanasi paan.jpg',
    'dal-baati-churma': 'File:"Delectable Dal Baati Churma".jpg',
    'ker-sangri': 'File:Ker Sangri.jpg',
    'dhokla': 'File:Dhokla 4.jpg',
    'fafda-jalebi': 'File:Fafda Jalebi at Surat.png',
    'pav-bhaji': 'File:Bhaji pav 2.jpg',
    'puran-poli': 'File:Puran Poli with Ghee.jpg',
    'goan-fish-curry': 'File:Goan Mackerel Fish Curry Plate.jpg',
    'vindaloo': 'File:Vindaloo (50965083556).jpg',
    'dal-bafla': 'File:Daal Bafla.jpg',
    'silao-khaja': 'File:Khaja of Silao.jpg',
    'mishti-doi': 'File:Mishti Doi.jpg',
    'dalma': 'File:Dalma( ଡାଲମା ).jpg',
    'masor-tenga': 'File:Masor tenga.jpg',
    'khar': 'File:Khar of Assam.jpg',
    'pork-with-bamboo-shoot': 'File:Naga style smoked Pork ribs with bamboo shoots and rice.jpg',
    'jadoh': 'File:Jadoh.jpg',
    'sadya': 'File:Onam Sadhya - Grand Traditional Vegetarian Feast Served On A Banana Leaf - WikiConference India 2026 - Kochi 2026-09-04 03499.jpg',
    'karimeen-pollichathu': 'File:Karimeen Pollichathu.jpg',
    'palada-payasam': 'File:Pal ada.JPG',
    'idli-sambar': 'File:Idli Sambar Food by Ms Ujwala Kasambe DSCN9744 (2).jpg',
    'pesarattu': 'File:Pesarattu with ginger pickel.JPG',
    'tirupati-laddu': 'File:Tirupati laddu, tirupati , andhra pradesh- DSC 0004.jpg',
    'irani-chai': 'File:Irani tea.jpg',
    'bal-mithai': 'File:WP 20150531 13 15 43 Pro.jpg',
    'laal-maas': 'File:Rajasthani Lal Maas.jpg',
    'chak-hao-kheer': 'File:Chahao kheer.jpg',
    'mui-borok': 'File:Tripuri Thali served in Agartala restaurant.jpg',
    'gongura-pachadi': 'File:Gongura-Onion Chutney FoodBells of WELLBELLS Guntur Andhra.jpg',
    // The only free photo of the dish; it carries the uploader's caption "Pandi Curry".
    'pandi-curry': 'File:Pandi Curry.jpg',
  },
  'pooja-vidhi': {
    // Pinned free Commons files (each licence-checked through the Commons API) where
    // the article has no lead image, or its lead image was a drawing, a botanical
    // plate, a museum relief or a transparent symbol rather than a photo of the thing,
    // or too small for a 600x900 card.
    'kalasha': 'File:Kalasha satyanarayana.jpg',
    'tilaka': 'File:Sadou Kathmandu 04 04.jpg',
    // The plant in its courtyard planter, the Tulsi Vrindavan the card describes.
    'tulsi': 'File:തുളസി-തറ.JPG',
    'coconut': 'File:Chhat Puja 4.jpg',
    'haldi': 'File:Curcuma longa roots.jpg',
    'bilva': 'File:Aegle marmelos 254404400.jpg',
    'karpura': 'File:কর্পূরদানি.jpg',
    'mauli': 'File:Mauli or Kalava.jpg',
    'swastika': 'File:Rangoli for diwali.jpg',
    'havan-kund': 'File:Vishnu Yagna Kunda.jpg',
    'darbha': 'File:Desmostachya bipinnata kz04.jpg',
    'panchamrita': 'File:Panchamrita.jpg',
    'bhog': 'File:Chappan Bhog.jpg',
    'navadhanya': 'File:Navadhanyalu nine grains for puja.jpg',
    'nirmalya': 'File:Nirmalya gangaghat area nashik.jpg',
    'famous-prasadams': 'File:Thirupathi Laddu.JPG',
    // Steps, mantras and concepts (added Dec 2026). Each file was picked by hand and
    // licence-checked through the Commons API: it shows the card's own subject, is not
    // used by another card, and shows no recognisable person in a private moment
    // (priests, performers and worshippers at public temples and festivals only).
    // The "Illustration from the Daily Prayers of the Brahmins" files are plates of
    // S. C. Belnos's 1851 book, which drew the daily worship step by step. This plate
    // shows the vessels, among them the achamani spoons used for the sipping.
    'achamana': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 13.jpg',
    'pranayama': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 5.jpg',
    'vighneshwara-pooja': 'File:Haldi vinayaka natural.jpg',
    // Belnos's plate of the worshipper seated in meditation.
    'dhyana-avahana': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 10.jpg',
    'asana-padya-arghya': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 6.jpg',
    'abhisheka': 'File:Bathing the Divine.jpg',
    'vastra-alankara': 'File:Alankara.jpg',
    'gandha': 'File:A depiction of Sandal paste in a bowl.JPG',
    'pushpa': 'File:Detail of Deity\'s Hand Holding Flowers - Lord Kataragama Temple - Kandy - Sri Lanka (14133241632).jpg',
    'dhupa': 'File:Incense Burner Dhunachi.jpg',
    'deepa': 'File:Nilavilak,a tradition lamp.jpg',
    'naivedya': 'File:Banglar Bhog.jpg',
    'tambula': 'File:Areca-Betel Plate.jpg',
    'aarti': 'File:Varanasi, ganga aarti (6299989162).jpg',
    // The circumambulation corridor around the sanctum of an 18th-century temple.
    'pradakshina': 'File:011721 Venkat Bihari temple, Kalinjar Fort, Uttar Pradesh 044.jpg',
    // The full prostration at a public temple; the worshipper's face is hidden.
    'namaskara': 'File:Sashtanga Namaskara in Sri Mariamman Temple Singapore (2023) - IMG 03.jpg',
    'mantra-pushpanjali': 'File:Pushpanjali - Maha Ashtami - Durga Puja - Biswamilani Club - Padmapukur Water Treatment Plant Road - Howrah 2015-10-21 6082.JPG',
    'visarjana': 'File:Durga Idol Immersion - River Hooghly - Baghbazar Ghat - Kolkata 2014-10-03 9234.jpg',
    'archana': 'File:Bageshwori Temple Nepalgunj Banke Nepal Rajesh Dhungana (9).jpg',
    // Chokkhudan: an artisan paints in the eyes of a Durga image, the opening of the
    // eyes that the card describes.
    'prana-pratishtha': 'File:Idol making at Kumortuli.jpg',
    'ahuti-purnahuti': 'File:Havan kund ( Fire pit ).jpg',
    // Belnos's 1851 plate of the Gayatri japa, "The secret prayer".
    'japa': 'File:Gayatri japa.jpg',
    // A harvest toran of mango leaves, ears of new rice and flowers over a doorway.
    'toran': 'File:Navi toran.jpg',
    // A silver urn made to carry Ganga water, City Palace, Jaipur.
    'ganga-jal': 'File:City Palace Jaipur 2022 July -- silver urn of Ganga Jal.jpg',
    // The thread alone. The card's first photo showed a recognisable person at a
    // family rite, so the owner chose the emblem (Dec 2026). Keep this card to images
    // with no person in them.
    'yajnopavita': 'File:Janeu of Maithil Brahmin.jpg',
    'om': 'File:Golden Mandala with Om symbol at Hindu temple in Malaysia.jpg',
    // Belnos's plate "Soorya": the worshipper faces the Sun, to whom the verse is
    // addressed.
    'gayatri-mantra': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 7.jpg',
    // The Mahamrityunjaya temple at Jageshwar, a shrine of Shiva as the conqueror of
    // death. Commons has no free image of the verse itself.
    'mahamrityunjaya-mantra': 'File:Mahamrityunjaya temple front facade (6133259805).jpg',
    'vakratunda-mahakaya': 'File:Ganesha in the Indian Museum, Kolkata.jpg',
    'sahasranama': 'File:Vishnu sahasranama manuscript, c1690.jpg',
    // A Ravi Varma Press print of the 1910s (British Museum).
    'hanuman-chalisa': 'File:Hanuman fetches the herb-bearing mountain, in a print from the Ravi Varma Press, 1910\'s.jpg',
    // Belnos's plate of the worship of the Shiva linga, at which the hymn is chanted.
    'sri-rudram': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 15.jpg',
    // The Purusha Sukta (Rigveda 10.90) in Max Muller's printed edition.
    'vedic-suktas': 'File:The Rig Veda.jpg',
    'om-namah-shivaya': 'File:India statue of nataraja.jpg',
    // The offerings laid out for a Vishnu pooja. Cropped 'east' to the offerings: the
    // rest of the photo shows the worshipper.
    'shodashopachara': 'File:Vishnu Puja - Howrah 2012-12-16 2051.JPG',
    'panchopachara': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 14.jpg',
    // A Ravi Varma Press print, about 1910, of a lady giving alms at a temple.
    'dakshina-dana': 'File:Mandodari based on Raja Ravi Varma\'s painting (cropped).jpg',
    'agni-deva': 'File:Agni deva.JPG',
    'mudras': 'File:Illustration from the Daily Prayers of the Brahmins (1851) by Sophie Charlotte Belnos, digitally enhanced by rawpixel-com 17.jpg',
    'bhajan-kirtan': 'File:Kirtan at Bishnupur.jpg',
    'panchanga': 'File:Hindu calendar 1871-72.jpg',
    // A thin crescent: the tithi is read from the Moon's phase.
    'tithi': 'File:Lumiere cendrée (12273290216).jpg',
    // Rahu, from a 13th-century set of the nine planets from Odisha (British Museum).
    'rahu-kala': 'File:The Nine Planets - Rahu - Orissa, India, 13th Century - British Museum.jpg',
    'pooja-room': 'File:Hindu Household shrine 20160103 042351.jpg',
    'purohit-yajamana': 'File:Hindu priest by Xandrieth Xs.jpg',
    'upavasa': 'File:Sabudana Khichidi-Home-AndhraPradesh-006.jpg',
    'darshan': 'File:Devotees offering prayers at a sanctum in Chennakesava temple at Belur.jpg',
    'temple-parts': 'File:Khajuraho - Kandariya Mahadeo Temple.jpg',
    // A copy made about 1912 of the Nihsvasatattvasamhita, one of the Shaiva Agamas
    // (Wellcome Collection).
    'agamas': 'File:A copy of the tantric work Nihsvasatattvasamhita Wellcome L0031385.jpg',
    // A japa mala of turmeric beads.
    'number-108': 'File:Turmericmala.JPG',
    // The altar set up for a Satyanarayan Katha in Himachal Pradesh.
    'vrat-katha': 'File:A Satyanarayan katha mandal altar at Mandalgarh, Rohru, Pabbar Valley, Himachal Pradesh.jpg',
    'sattvic-food': 'File:Srirangam Prasadam.JPG',
    'panchayatana-pooja': 'File:Ganesha pachayatana.jpg',
    // A haviryajna performed by a Nambudiri in Kerala.
    'homa': 'File:Yajna1.jpg',
    // The processional images of Venugopala Swamy and his consorts at a Brahmotsavam.
    'utsava-murti': 'File:Sree Venugopala Swamy .jpg',
  },
  poojas: {
    // Pinned free Commons photographs (each licence-checked through the Commons API)
    // where the article has no lead image, or its lead image was a painting, a
    // calendar print, a statue, a photo of something other than the observance, or
    // too small for a 600x900 card.
    'lakshmi-pooja-diwali': 'File:Diwali Lakshmi Poojan.jpg',
    'naraka-chaturdashi': 'File:Narkasur effigy in Goa.jpg',
    'ghatasthapana': 'File:घटस्थापना.jpg',
    // The washing of the girl's feet that the card describes.
    'kanya-pooja': 'File:Kumari Puja at Voice Of World 12.jpg',
    'ayudha-pooja': 'File:Ayuthapooja.jpg',
    'navaratri-golu': 'File:Golu display Australia 2021 Golu arrangement.jpg',
    'saraswati-pooja': 'File:Saraswati Idol in tha spring.jpg',
    'skanda-shashti': 'File:Soorasamharam.JPG',
    'gowri-habba': 'File:Gowri Habba - Swarna Gowri Vratha.jpg',
    'satyanarayan-pooja': 'File:Satyanarayan puja at Sakher Bazar Kolkata 11.jpg',
    'bhoomi-pooja': 'File:Bhoomi Pooja 3.jpg',
    'ganga-aarti': 'File:Ganga Aarti Varanasi.jpg',
    'kumbhabhishekam': 'File:Sri Pathirakaali Amman Lord Veerabhadra Swamy temple kumbabishekam 2014.JPG',
    'sudarshana-homa': 'File:Sudarshana homam.j.jpg',
    'kanyadaan': 'File:Kanyadaan1306.jpg',
    'pandharpur-wari': 'File:Warkari.jpg',
    'makar-sankranti-pooja': 'File:Hindu Devotees Taking Holy Dip In Ganga - Makar Sankranti Observance - Kolkata 2018-01-14 6646.JPG',
    'bathukamma': 'File:Bathukamma.jpg',
    'ugadi-gudi-padwa': 'File:Gudhi Padwa Gudhi cropped.jpg',
    'anant-chaturdashi': 'File:Immersion-de-Ganesh.jpg',
    'janmashtami-pooja': 'File:Dahi Handi Krishna Janamashtmi Janmashtmi festival.jpg',
    'vahana-pooja': 'File:CLA200 CDI.jpg',
    'varalakshmi-vratam': 'File:Varalakshmi Vratham in the USA.jpg',
    'mandala-vratam': 'File:Sabarimala pilgrims walking.jpg',
    'ganapati-homa': 'File:Ganapathi-Homam.JPG',
    // A model of the ritual's clay and wooden implements beside the bird-shaped altar
    // (the whole bird is too wide for a portrait card).
    'athirathram': 'File:ചിതിയുടെയും-ഉപകരണങ്ങളുടെയും മാതൃക.jpg',
    'guru-purnima-pooja': 'File:Guru Purnima celebration.jpg',
    // Added Dec 2026. For a vow, a recitation or a holy period the image is its deity,
    // its text or its fasting food. For the cards the owner put back on the emblem
    // (listed in the comment above this deck in MAPS) it is an object, a painting or
    // a sculpture with no person in it, used on purpose in place of a photo.
    // Krishna lifting Mount Govardhan, a Kangra painting (Cleveland Museum of Art).
    'govardhan-pooja': 'File:India, Pahari Hills, Kangra School, 18th century - Krishna Lifting Mt. Govardhana - 2001.45 - Cleveland Museum of Art.jpg',
    // The aarti thali alone.
    'bhai-dooj': 'File:Bhai Dooj Pooja Aarti Thali.jpg',
    // The clay image and the offerings; no worshipper in the photo.
    'kojagari-lakshmi-pooja': 'File:Kojagori Lokkhi Pujo.jpg',
    // Milk poured over the linga of the Thanjavur temple. The original is only
    // 1410x651, so the card is a little soft; the sharper free photos of the rite show
    // worshippers' faces close up.
    'rudrabhishek': 'File:Dugdh Abhishek of Shivalingam inside Tanjore Temple.jpg',
    // The pot of rice boiling over, which gives the festival its name.
    'thai-pongal': 'File:Pongum pongal.jpg',
    // A cow with horns painted for Pongal.
    'go-pooja': 'File:Pongal cow.jpg',
    // The jyoti lit at the start of a Jagran.
    'jagran': 'File:Jagran jyoti.jpg',
    // A Ramcharitmanas manuscript in the National Museum, New Delhi.
    'akhand-ramayan-path': 'File:Ramcharitmanas, Lucknow, Uttar Pradesh, National Museum, New Delhi.jpg',
    'bhagavata-saptah': 'File:Bhagavata Purana manuscript, 18 century.jpg',
    // A fasting-day lunch for Ashadhi Ekadashi in Maharashtra.
    'ekadashi-vrat': 'File:Ekadashi Lunch.jpg',
    // Pradosha Murti, a 13th-century bronze of Shiva and Parvati.
    'pradosh-vrat': 'File:Pradosha Murthy - 13th century - Mayuram Taluk, Nagapattinam district.jpg',
    // A linga dressed with flowers and oil lamps for a Shravan Monday.
    'shravan-somvar': 'File:Vishnu Somnath Temple.jpg',
    'mangala-gauri-vrat': 'File:मंगळागौर पूजा.jpg',
    // Ganesha, for whom the fast is kept: the Dagdusheth Ganpati of Pune.
    'sankashti-chaturthi': 'File:Ganpati Celebration Pune Preeti-Parashar 03.jpg',
    'santoshi-maa-vrat': 'File:Shree Santoshi Mata (cropped).jpg',
    // The Ahoi Mata picture painted for the fast.
    'ahoi-ashtami': 'File:Ahoy! Glory to Ahoi Mata.jpg',
    // Vishnu asleep on Shesha, an 11th-century relief (LACMA): the four months are
    // his sleep.
    'chaturmas': 'File:Vishnu in His Cosmic Sleep LACMA M.79.111 (6 of 10).jpg',
    'chandi-homa': 'File:Chandi Path Yagna 21.jpg',
    'agnihotra': 'File:Brahmana performing fire sacrifice.JPG',
    // The rice served on a banana leaf for a Choroonu; no person in the photo.
    'annaprashana': 'File:Choroonu 000.jpg',
    // Saraswati, to whom the first letters are offered, in Ravi Varma's painting.
    'vidyarambham': 'File:Goddess Saraswati - Raja Ravi Varma.jpg',
    // A divine wedding in stone: Vishnu gives Meenakshi's hand to Shiva (Madurai).
    'vivaha': 'File:Vishnu presiding over the marriage of Shiva and Parvati (Meenakshi), Meenakshi Temple, Madurai (1) (37269099960).jpg',
  },
}
const FILE_OVERRIDE = FILE_OVERRIDES[category] || {}

// Cards are 600x900 portrait, so a landscape photo loses most of its width. By
// default sharp picks the crop ("attention"); where that cuts the subject off, name
// the part of the photo to keep: 'west', 'centre', 'east' (or 'north' / 'south' for a
// tall photo), or 'entropy' for sharp's other strategy.
const CROP_OVERRIDES = {
  temples: {
    'gangotri': 'centre',
    'dilwara-jain-temples': 'centre',
    'khatu-shyam': 'centre',
    'somnath': 'east',
    'danteshwari': 'west',
    'kailasa-temple-ellora': 'centre',
    'puri-jagannath': 'centre',
    'dakshineswar-kali': 'centre',
    'nartiang-durga': 'centre',
    'sringeri-sharada': 'centre',
    'kanaka-durga': 'centre',
  },
  'traditional-foods': {
    'laal-maas': 'centre',
    'chak-hao-kheer': 'centre',
    'pandi-curry': 'centre',
    'pesarattu': 'centre',
    'galouti-kebab': 'centre',
    'butter-tea': 'centre',
    'vada-pav': 'east',
    'misal-pav': 'east',
    'dal-bafla': 'centre',
  },
  'pooja-vidhi': {
    'mauli': 'centre',
    'panchamrita': 'centre',
    'achamana': 'centre',
    'pranayama': 'centre',
    'dhyana-avahana': 'centre',
    'asana-padya-arghya': 'centre',
    'gandha': 'centre',
    'deepa': 'east',
    'namaskara': 'centre',
    'mantra-pushpanjali': 'centre',
    'visarjana': 'centre',
    'japa': 'centre',
    'toran': 'west',
    'ganga-jal': 'centre',
    'om': 'centre',
    'gayatri-mantra': 'centre',
    'sri-rudram': 'centre',
    'shodashopachara': 'east',
    'panchopachara': 'centre',
    'mudras': 'centre',
    'bhajan-kirtan': 'centre',
    'agamas': 'centre',
    'number-108': 'centre',
    'vrat-katha': 'east',
    'sattvic-food': 'centre',
    'utsava-murti': 'centre',
  },
  poojas: {
    'kanya-pooja': 'centre',
    'anant-chaturdashi': 'east',
    'bhai-dooj': 'centre',
    'kojagari-lakshmi-pooja': 'centre',
    'rudrabhishek': 'centre',
    'jagran': 'centre',
    'pradosh-vrat': 'centre',
    'mangala-gauri-vrat': 'centre',
    'chaturmas': 'west',
    'chandi-homa': 'centre',
  },
}
const CROP_OVERRIDE = CROP_OVERRIDES[category] || {}
const cropPosition = (id) =>
  !CROP_OVERRIDE[id] ? sharp.strategy.attention : CROP_OVERRIDE[id] === 'entropy' ? sharp.strategy.entropy : CROP_OVERRIDE[id]

// Accept only genuinely free licenses.
const FREE = /(public domain|^pd|cc0|cc[ -]by([ -]sa)?|creative commons attribution|godl)/i
const NONFREE = /(non[- ]free|fair use|all rights reserved|copyright)/i

const strip = (s) => (s ? s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// Wikimedia's API rate limits (new in 2026) allow a client only 10 requests a
// minute unless its User-Agent carries contact details as a full URL or an email.
const UA = 'KathaCards/1.0 (https://github.com/somanath73/katha-cards)'

// Retry on 429 / 5xx with long exponential backoff (rides out IP throttles),
// never sooner than the server's Retry-After asks.
async function fetchRetry(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } })
    if (r.ok) return r
    if (r.status === 429 || r.status >= 500) {
      const retryAfter = (Number(r.headers.get('retry-after')) || 0) * 1000
      await sleep(Math.max(retryAfter + 1000, 8000 * Math.pow(2, attempt))) // 8s,16s,32s,64s,128s,256s
      continue
    }
    throw new Error(`HTTP ${r.status}`)
  }
  throw new Error('HTTP 429 (exhausted retries)')
}

// Use the action API pageimages = the canonical infobox photo (usually well-licensed).
async function summaryImage(title) {
  const api = `https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=original|thumbnail&pithumbsize=900&titles=${encodeURIComponent(title)}`
  const r = await fetchRetry(api)
  const j = await r.json()
  const page = Object.values(j.query?.pages || {})[0]
  return page?.original?.source || page?.thumbnail?.source || null
}

// Resolve a specific Commons File: title directly to its url + license.
async function commonsFileInfo(fileTitle) {
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&titles=${encodeURIComponent(fileTitle)}`
  const r = await fetchRetry(api)
  const j = await r.json()
  const page = Object.values(j.query?.pages || {})[0]
  const ii = page?.imageinfo?.[0]
  if (!ii) return null
  const m = ii.extmetadata || {}
  return {
    imgUrl: ii.url,
    license: strip(m.LicenseShortName?.value) || strip(m.License?.value) || strip(m.UsageTerms?.value),
    artist: strip(m.Artist?.value) || strip(m.Credit?.value) || 'Unknown',
    licenseUrl: strip(m.LicenseUrl?.value),
    file: fileTitle.replace(/^File:/, ''),
  }
}

async function commonsLicense(imgUrl) {
  // The pageimages API now appends ?utm_source=… tracking parameters to image
  // URLs; take the file name from the path alone or the lookup finds no such file.
  const file = 'File:' + decodeURIComponent(new URL(imgUrl).pathname.split('/').pop())
  const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata|url&titles=${encodeURIComponent(file)}`
  const r = await fetchRetry(api)
  const j = await r.json()
  const page = Object.values(j.query?.pages || {})[0]
  const m = page?.imageinfo?.[0]?.extmetadata || {}
  const license = strip(m.LicenseShortName?.value) || strip(m.License?.value) || strip(m.UsageTerms?.value)
  const artist = strip(m.Artist?.value) || strip(m.Credit?.value) || 'Unknown'
  const licenseUrl = strip(m.LicenseUrl?.value)
  return { license, artist, licenseUrl, file }
}

async function one(id, title) {
  try {
    let imgUrl, license, artist, licenseUrl, file
    if (FILE_OVERRIDE[id]) {
      const info = await commonsFileInfo(FILE_OVERRIDE[id])
      if (!info || !info.imgUrl) return { id, ok: false, reason: 'override: no info' }
      ;({ imgUrl, license, artist, licenseUrl, file } = info)
    } else {
      imgUrl = await summaryImage(title)
      if (!imgUrl) return { id, ok: false, reason: 'no image' }
      ;({ license, artist, licenseUrl, file } = await commonsLicense(imgUrl))
    }
    const free = FREE.test(license) && !NONFREE.test(license)
    if (!license) return { id, ok: false, reason: 'license unknown' }
    if (!free) return { id, ok: false, reason: `non-free: ${license}` }
    const res = await fetchRetry(imgUrl)
    const buf = Buffer.from(await res.arrayBuffer())
    const out = join(outDir, `${id}.webp`)
    await sharp(buf, { failOn: 'none' })
      .rotate() // turn the photo upright by its EXIF orientation, or a phone shot comes out sideways
      .resize({ width: 600, height: 900, fit: 'cover', position: cropPosition(id) })
      // Quality 70: every card image is bundled into the iOS and Android apps, so the
      // weight adds up, and at card size 70 is not visibly different from 82.
      .webp({ quality: 70, effort: 6 })
      .toFile(out)
    file = file.replace(/^File:/, '')
    // A lead image is credited to the article it came from. A pinned file may not
    // appear in any article, so it is credited to its own page on Commons.
    const source = FILE_OVERRIDE[id]
      ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, '_'))}`
      : `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
    return { id, ok: true, license, artist, licenseUrl, source, file }
  } catch (e) {
    return { id, ok: false, reason: e.message }
  }
}

// Incremental: keep prior successes (by attribution entry), only fetch the rest.
const attrPath = join(root, `.art/${category}.attribution.json`)
const done = new Map()
if (existsSync(attrPath)) for (const e of JSON.parse(readFileSync(attrPath, 'utf8'))) done.set(e.id, e)

const todo = Object.entries(MAP).filter(([id]) => !done.has(id) || !existsSync(join(outDir, `${id}.webp`)))
console.log(`Already have ${done.size}; fetching ${todo.length} remaining...`)

const failed = []
for (const [id, title] of todo) {
  const r = await one(id, title)
  if (r.ok) {
    done.set(id, { id: r.id, artist: r.artist, license: r.license, licenseUrl: r.licenseUrl, source: r.source, file: r.file })
    writeFileSync(attrPath, JSON.stringify([...done.values()], null, 2)) // an interrupted run keeps its progress
  } else failed.push(r)
  console.log(r.ok ? `  ok   ${id}  (${r.license})` : `  skip ${id}  (${r.reason})`)
  await sleep(5000) // slow pace to avoid Wikimedia rate limits
}

const attribution = [...done.values()]
writeFileSync(attrPath, JSON.stringify(attribution, null, 2))

console.log(`Real images sourced (total): ${attribution.length}/${Object.keys(MAP).length}`)
console.log('License mix:', JSON.stringify(attribution.reduce((a, r) => ((a[r.license] = (a[r.license] || 0) + 1), a), {}), null, 0))
console.log('Still need illustration:', JSON.stringify(failed.map((f) => `${f.id} (${f.reason})`), null, 2))
