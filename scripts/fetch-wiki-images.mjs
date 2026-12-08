// Sources REAL, freely-licensed lead images from Wikimedia for a curated set of
// cards per deck (people / buildings / national symbols / temples / dishes ...). Only
// accepts public-domain / CC / GODL-India licenses; records attribution; downscales to
// webp. Cards not listed here, or whose image isn't clearly free, keep their emblem.
// Run after `npm i sharp --no-save`:  node scripts/fetch-wiki-images.mjs <deck>
//   1. this script     -> public/data/<deck>/art/<cardId>.webp + .art/<deck>.attribution.json
//                         (a card is fetched once; delete its .webp to fetch it again)
//   2. node scripts/update-cards-images.mjs <deck>   -> sets "image" on the cards with art
//   3. node scripts/build-credits.mjs <deck>         -> writes public/data/<deck>/credits.json
//                         (the in-deck "Image credits" panel reads it) in card order,
//                         with the attribution entry of every card that kept its photo
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const category = process.argv[2] || 'indian-politics'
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
  'bn-rau': 'Benegal Narsing Rau',
  'sucheta-kripalani': 'Sucheta Kripalani',
  'parliament-house': 'Parliament House (India)',
  'rashtrapati-bhavan': 'Rashtrapati Bhavan',
  'supreme-court': 'Supreme Court of India',
    'reserve-bank-of-india': 'Reserve Bank of India',
    // note: 'national-emblem' deliberately omitted — the State Emblem of India is
    // legally restricted (Prohibition of Improper Use Act); it stays an illustration.
    // Left out on purpose, so it keeps its emblem: kanshi-ram. Commons has one photo
    // of him with a clear source, 276x182 and far too small for a 600x900 card, and a
    // retouched-looking 2026 upload of unclear origin (checked Dec 2026).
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
    'bakhshali-manuscript': 'Bakhshali manuscript',
    // Left out on purpose, so they keep their emblem (checked Dec 2026): kanada, whose
    // article leads with a 2026 illustration that looks AI-made, and aryabhatiya,
    // for which Commons has no photo of a manuscript, only a 439x145 snippet of
    // printed verse.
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
  // Pooja Vidhi: only the samagri cards (physical things) get photos. Steps,
  // mantras and concepts keep the emblem. Four samagri cards keep it too, because
  // Commons has no free photo that shows the thing itself (checked Dec 2026): toran
  // (only embroidered door hangings, not the mango-leaf festoon), akshata, ganga-jal
  // and tirtha.
  'pooja-vidhi': {
    'kalasha': 'Kalasha',
    'coconut': 'Coconut',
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
    'mauli': 'Kalava',
    'yajnopavita': 'Yajnopavita',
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
  },
  // Poojas & Vrats: only observances that are widely photographed. Left out on
  // purpose, so they keep their emblem:
  //  - vows, recitations, a mantra's fire rite and auspicious days, which have
  //    nothing of their own to photograph: suprabhatam, akhand-ramayan-path,
  //    bhagavata-saptah, ekadashi-vrat, shravan-somvar, sankashti-chaturthi,
  //    santoshi-maa-vrat, weekday-vrats, chaturmas, mahamrityunjaya-homa,
  //    sixteen-samskaras, akshaya-tritiya;
  //  - rites with no suitable free photo on Commons (searched Dec 2026; what there
  //    is shows another rite or deity, a poster or drawing, or a private close-up):
  //    rudrabhishek, pradosh-vrat, chopda-pooja, avani-avittam, mangala-gauri-vrat,
  //    ahoi-ashtami, jagran, chandi-homa, ayush-homa, agnihotra, seemantham,
  //    namakarana.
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
    'go-pooja': 'Gopastami',
    'ganga-aarti': 'Ganga Aarti',
    'kumbhabhishekam': 'Kumbhabhishekam',
    'brahmotsavam': 'Srivari Brahmotsavam',
    'karva-chauth': 'Karva Chauth',
    'vat-savitri': 'Vat Purnima',
    'teej': 'Teej',
    'varalakshmi-vratam': 'Varalakshmi Vratam',
    'jitiya-vrat': 'Jivitputrika',
    'mandala-vratam': 'Sabarimala',
    'ganapati-homa': 'Ganapati Homa',
    'sudarshana-homa': 'Sudarshana Homa',
    'athirathram': 'Athirathram',
    'annaprashana': 'Annaprashana',
    'mundan': 'Chudakarana',
    'vidyarambham': 'Vidyarambham',
    'upanayana': 'Upanayana',
    'vivaha': 'Hindu wedding',
    'kanyadaan': 'Kanyadaan',
    'saptapadi': 'Saptapadi',
    'mangalsutra': 'Mangala sutra',
    'haldi-ceremony': 'Gaye holud',
    'shashtiabdapurti': 'Shashti Purti',
    'shraddha': 'Śrāddha',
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
    // Infobox photo is GFDL-1.2 (not in our accepted set); use a GODL-India PMO portrait.
    'deve-gowda': 'File:The former Prime Minister, Shri H.D. Deve Gowda calling on the Prime Minister, Shri Narendra Modi, in New Delhi on June 03, 2015 (cropped).jpg',
    // Auto-picker grabs the restricted court emblem; pin a CC BY-SA photo of the dome
    // and front instead (the first one pinned showed the building small, under a grey sky).
    'supreme-court': 'File:Supreme Court of India 01.jpg',
    // 'sukumar-sen' has no free photograph; the only free file is the 2020 India Post
    // stamp, whose crop lands on the Election Commission logo (not his face), so he
    // stays an illustration.
    // Photo audit: the photo first used was deleted from Commons as unfree (Rajiv
    // Gandhi), was a seal (Reserve Bank) or a two-photo montage (Rashtrapati Bhavan),
    // or was too small to fill a 600x900 card (the rest; Nehru's was 108x148).
    'jawaharlal-nehru': 'File:Nehru in the Netherlands, 1957.jpg',
    'rajiv-gandhi': 'File:Rajiv Gandhi (1987).jpg',
    'narendra-modi': 'File:Official portrait of the Prime Minister Narendra Modi, 2020.jpg',
    'jayaprakash-narayan': 'File:Jayaprakash Narayan 2001 stamp of India.jpg',
    'ram-manohar-lohia': 'File:Ram Manohar Lohia 1997 stamp of India.jpg',
    'cd-deshmukh': 'File:Chintaman Dwarakanath Deshmukh (cropped).jpg',
    'rashtrapati-bhavan': 'File:Rashtrapati Bhavan-Delhi-India4445.JPG',
    'reserve-bank-of-india': 'File:Mumbai, reserve bank of india 02.jpg',
  },
  'indian-cinema': {
    // Photo audit: the photo first used was deleted from Commons as a copyright
    // violation (Mohanlal), cut the subject off (the faces of Naushad and Naseeruddin
    // Shah, the right end of the Ramoji Film City sign), or was too small to fill a
    // 600x900 card (the rest; M. G. Ramachandran's was 214x262).
    'mohanlal': 'File:Malayalam actor mohanlal.JPG',
    'naushad': 'File:Naushad 2013 stamp of India.jpg',
    // His face sits where every named crop of the wide photo first used cuts it.
    'naseeruddin-shah': "File:Naseeruddin Shah Audio release of 'Maximum' 06.jpg",
    'ramoji-film-city': 'File:Ramoji Film City - A view from the entrance 3169.JPG',
    'm-g-ramachandran': 'File:MG Ramachandran 2017 stamp of India 2.jpg',
    'k-l-saigal': 'File:Saigal 1938.jpg',
    // The whole photo; the file first used was a crop of it.
    'satyajit-ray': 'File:Satyajit Ray in New York.jpg',
    'dr-rajkumar': 'File:Dr. Rajkumar (5).jpg',
    'smita-patil': 'File:Smita Patil 2013 stamp of India.jpg',
    'ritwik-ghatak': 'File:Ritwik Ghatak (Young age photo).png',
    // The article's own lead image, pinned because the default crop cut the face
    // and the card needed a named crop (CROP_OVERRIDES below).
    'shyam-benegal': 'File:Shyam Benegal.jpg',
  },
  monuments: {
    // Pinned free Commons files where the auto-picked infobox image was non-free
    // (GFDL/FAL) or missing. Each verified CC/PD via the Commons API.
    'dilwara-temples': 'File:Dilwara temple at mount abu.jpg',
    'mysore-palace': 'File:Mysore Palace, Mysuru, Karnataka, India.jpg',
    'bara-imambara': 'File:View of Bara Imambara, Lucknow.jpg',
    'ellora-caves': 'File:Ellora Cave 16 Kailasa Temple.jpg',
    'jahaz-mahal': 'File:Jahaz Mahal, Mandu at evening.jpg',
    'rock-fort-trichy': 'File:ROCKFORT TEMPLE, Trichy.jpg',
    'howrah-bridge': 'File:Howrah Bridge 02.jpg',
    // Photo audit: the photo first used showed something other than the card's
    // monument (schoolchildren in front of Humayun's Tomb, only the moat wall of Agra
    // Fort, the gateway instead of Itimad-ud-Daulah's tomb, two men posing at the
    // Gateway of India, elephant carvings instead of the Stone Chariot, the Chaturbhuj
    // Temple for Orchha Fort, a shivalinga for Warangal Fort, a boundary wall for
    // Jallianwala Bagh), showed it small and far off (Hoysaleswara, Bekal Fort), or
    // was itself too small to fill a 600x900 card (Hazarduari Palace, Kashi Vishwanath).
    'humayuns-tomb': 'File:Humayun’s Tomb mirrored in still waters, with three pigeons completing the frame — one sipping gently, the others standing guard.jpg',
    'agra-fort': 'File:Agra - Agra Fort 02.jpg',
    'itimad-ud-daulah': 'File:Itmad ud Daulah 4.jpg',
    'gateway-of-india': 'File:Gateway of India Mumbai 01.jpg',
    'stone-chariot-hampi': 'File:The Stone Chariot, Hampi, 2025.jpg',
    'orchha-fort': 'File:Jahangir Mahal of Orchha in monsoon.jpg',
    'warangal-fort': 'File:Kakatiya Kala Thoranam 28.jpg',
    'jallianwala-bagh': 'File:Jallianwala Bagh Memorial in Amritsar.jpg',
    'hoysaleswara-temple': 'File:Hoysaleswara Temple, Halebidu bhvrvb2k23 (1068).jpg',
    'bekal-fort': 'File:Extension of Bekal Fort into the Arabian Sea.jpg',
    'hazarduari-palace': 'File:Hazarduari Palace, Murshidabad IMG 20191102 122201.jpg',
    'kashi-vishwanath': 'File:Kashi Vishwanath Temple Main Area-3.jpg',
    // The article's own lead image, pinned because the card needed a named crop
    // (CROP_OVERRIDES below) or came out sideways before EXIF rotation was applied
    // (the last two). Pinned, a refetch gives the photo that was looked at, not
    // whatever the article leads with by then.
    'jhansi-fort': 'File:Jhansi Fort.jpg',
    'somnath-temple': 'File:Somanath mandir (cropped).jpg',
    'bhojeshwar-temple': 'File:Shiva Temple, Bhojpur 01.jpg',
    'mattancherry-palace': 'File:Mattancherry Palace DSC 0899.JPG',
    'bom-jesus-basilica': 'File:Front Elevation of Basilica of Bom Jesus.jpg',
    'victoria-memorial': 'File:Victoria Memorial situated in Kolkata.jpg',
    'dakshineswar-temple': 'File:Dakhineshwar Temple beside the Hoogly, West Bengal.JPG',
    'jagannath-temple-puri': 'File:Shri Jagannath temple.jpg',
    'golghar-patna': 'File:Golghar ४.jpg',
    'rang-ghar': 'File:Ranghar - Assam.jpg',
    'brihadeeswarar-temple': 'File:Brihadisvara Temple during Maha Shivaratri-WUS03611 (edit).jpg',
    'ramanathaswamy-temple': 'File:Ramanathaswamy temple7.JPG',
    'padmanabhaswamy-temple': 'File:Sree Padmanabhaswamy temple 01.jpg',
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
    'obaid-siddiqi': 'File:The President, Dr. A.P.J. Abdul Kalam presenting Padma Vibhushan to Prof. Obaid Siddiqi, an eminent scientist, at investiture ceremony, in New Delhi on March 29, 2006.jpg',
    'jaipur-foot': 'File:Dr Koneru Satya Prasad with child amputees provided with jaipur foot.jpg',
    'green-revolution': 'File:Agriculture in India tractor farming Punjab preparing field for a wheat crop without burning previous crop stalk.jpg',
    // Photo audit: the photo first used was a logo (ISRO, CSIR, the Physical Research
    // Laboratory), a drawing or diagram rather than a photo (Chandrayaan-1, the Raman
    // effect), or not the subject (a signboard beside Charaka's statue, a tree for
    // the Raman Research Institute).
    'isro': 'File:LVM3 M4, Chandrayaan-3 - Launch vehicle at the Second Launch Pad (SLP) of SDSC-SHAR, Sriharikota 01.webp',
    // The main building of one of its laboratories, the National Chemical Laboratory.
    'csir': 'File:Main building of National Chemical Laboratory.jpg',
    'physical-research-laboratory': 'File:P R L.JPG',
    'raman-research-institute': 'File:Raman Research Institute, C.V. Raman Avenue, Sadashivanagar, Bengaluru, India (2020).jpg',
    'chandrayaan-1': 'File:Chandrayaan-1-02.jpg',
    // Raman-scattered light of a green laser in an optical fibre.
    'raman-effect': 'File:Effet Raman.jpg',
    // The lead image was a drawing of a phone keypad. This is the 876 CE inscription
    // in the Chaturbhuj Temple at Gwalior, known for writing the number 270 with a
    // zero as a decimal place-value digit. The west crop leaves out a "270" label
    // the uploader drew on the photo.
    'decimal-place-value': 'File:0121521 Chaturbhuj Temple, Gwalior Fort, Madhya Pradesh 37 (where is zero in this Hindu inscription).jpg',
    'charaka': 'File:Charak statue.jpg',
    // It cut the subject off: the nose of the Tejas, half of the Aryabhata satellite,
    // the Vikram lander under a caption, a short stretch of a wootz sword.
    'tejas': 'File:HAL Tejas (LA-5020) of SQ18 Flying Bullets during Air Force Day 2021.jpg',
    // A 1976 Soviet stamp that shows the whole satellite, which the USSR launched.
    'aryabhata-satellite': 'File:Почтовая марка СССР "Сотрудничество в космосе СССР и Индии".jpg',
    'chandrayaan-3': 'File:Chandrayaan3-landed.jpg',
    'wootz-steel': 'File:Wootz Steel Detail.jpg',
    // It was too small to fill a 600x900 card (between 220x322 and 600x564).
    // Bhaskara II: leaves of a manuscript of his Lilavati, as no portrait of him exists.
    'bhaskara-ii': 'File:Lilavati of Bhaskaracharya II, Sanskrit language, Newar script.jpg',
    'yellapragada-subbarow': 'File:Yellapragada Subbarow 1995 stamp of India.jpg',
    'satyendra-nath-bose': 'File:Satyendra-nath-bose.jpg',
    'vikram-sarabhai': 'File:Dr. Vikram Sarabhai.jpg',
    'har-gobind-khorana': 'File:34. Tagung 1984 Mediziner; Eröffnung am 25.6.- Har Gorbind Khorana - LABW - Staatsarchiv Freiburg W 134 Nr. 122979a.jpeg',
    'cr-rao': 'File:Calyampudi Radhakrishna Rao at ISI Chennai (cropped).JPG',
    'ec-george-sudarshan': 'File:George Sudarshan.jpg',
    'aditya-l1': 'File:Aditya-L1 spacecraft.jpg',
    'ramachandran-plot': 'File:General-case Ramachandran data and contours T8000.png',
    // The article's own lead image, pinned because the card needed a named crop
    // (CROP_OVERRIDES below).
    'tessy-thomas': 'File:Tessy thomas.png',
    'mangalyaan': 'File:Mars Orbiter Mission Over Mars (15237158879).jpg',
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
  },
  poojas: {
    // Pinned free Commons photographs (each licence-checked through the Commons API)
    // where the article has no lead image, or its lead image was a painting, a
    // calendar print, a statue, a photo of something other than the observance, or
    // too small for a 600x900 card.
    'lakshmi-pooja-diwali': 'File:Diwali Lakshmi Poojan.jpg',
    'naraka-chaturdashi': 'File:Narkasur effigy in Goa.jpg',
    'govardhan-pooja': 'File:Annakut Puja 21.jpg',
    'bhai-dooj': 'File:Bhai Dooj (Bhai Phonta).jpg',
    'ghatasthapana': 'File:घटस्थापना.jpg',
    // The washing of the girl's feet that the card describes.
    'kanya-pooja': 'File:Kumari Puja at Voice Of World 12.jpg',
    'ayudha-pooja': 'File:Ayuthapooja.jpg',
    'navaratri-golu': 'File:Golu display Australia 2021 Golu arrangement.jpg',
    'kojagari-lakshmi-pooja': 'File:Kojagari Lakshmi Puja - Bengali Brahman Family - Howrah 20171005185841.jpg',
    'saraswati-pooja': 'File:Saraswati Idol in tha spring.jpg',
    'skanda-shashti': 'File:Soorasamharam.JPG',
    'gowri-habba': 'File:Gowri Habba - Swarna Gowri Vratha.jpg',
    'satyanarayan-pooja': 'File:Satyanarayan puja at Sakher Bazar Kolkata 11.jpg',
    'bhoomi-pooja': 'File:Bhoomi Pooja 3.jpg',
    'ganga-aarti': 'File:Ganga Aarti Varanasi.jpg',
    'kumbhabhishekam': 'File:Sri Pathirakaali Amman Lord Veerabhadra Swamy temple kumbabishekam 2014.JPG',
    'sudarshana-homa': 'File:Sudarshana homam.j.jpg',
    'annaprashana': 'File:AnnaPrashan (Anna Prashan) - Hindu First Rice Eating Ceremony.JPG',
    'mundan': 'File:MundanOfMathil.jpg',
    'vivaha': 'File:Hindu Wedding Ceremony 01.jpg',
    'kanyadaan': 'File:Kanyadaan1306.jpg',
    'pandharpur-wari': 'File:Warkari.jpg',
    'makar-sankranti-pooja': 'File:Hindu Devotees Taking Holy Dip In Ganga - Makar Sankranti Observance - Kolkata 2018-01-14 6646.JPG',
    'bathukamma': 'File:Bathukamma.jpg',
    'ugadi-gudi-padwa': 'File:Gudhi Padwa Gudhi cropped.jpg',
    'anant-chaturdashi': 'File:Immersion-de-Ganesh.jpg',
    'janmashtami-pooja': 'File:Dahi Handi Krishna Janamashtmi Janmashtmi festival.jpg',
    'vahana-pooja': 'File:CLA200 CDI.jpg',
    // Cow worship at Gai Tihar in Nepal; the article's lead photo is only 400x300.
    'go-pooja': 'File:The Cow Worship.jpg',
    'vidyarambham': 'File:Sssm aksharabhyasam.jpg',
    'varalakshmi-vratam': 'File:Varalakshmi Vratham in the USA.jpg',
    'mandala-vratam': 'File:Sabarimala pilgrims walking.jpg',
    'shashtiabdapurti': 'File:Chinalingala Dussera 2018 Samoohika Shashtipoorthi Mahothsavam - 27.jpg',
    'ganapati-homa': 'File:Ganapathi-Homam.JPG',
    // A model of the ritual's clay and wooden implements beside the bird-shaped altar
    // (the whole bird is too wide for a portrait card).
    'athirathram': 'File:ചിതിയുടെയും-ഉപകരണങ്ങളുടെയും മാതൃക.jpg',
    'guru-purnima-pooja': 'File:Guru Purnima celebration.jpg',
  },
}
const FILE_OVERRIDE = FILE_OVERRIDES[category] || {}

// Cards are 600x900 portrait, so a landscape photo loses most of its width. By
// default sharp picks the crop ("attention"); where that cuts the subject off, name
// the part of the photo to keep: 'west', 'centre', 'east' (or 'north' / 'south' for a
// tall photo), or 'entropy' for sharp's other strategy.
const CROP_OVERRIDES = {
  'indian-politics': {
    'jayaprakash-narayan': 'centre',
    'ram-manohar-lohia': 'centre',
    'rashtrapati-bhavan': 'centre',
    'supreme-court': 'centre',
    'reserve-bank-of-india': 'centre',
  },
  'indian-cinema': {
    'naushad': 'centre',
    'ramoji-film-city': 'centre',
    'm-g-ramachandran': 'centre',
    'k-l-saigal': 'centre',
    'dr-rajkumar': 'centre',
    'smita-patil': 'centre',
    'shyam-benegal': 'centre',
  },
  monuments: {
    'jhansi-fort': 'centre',
    'jahaz-mahal': 'west',
    'somnath-temple': 'east',
    'bhojeshwar-temple': 'entropy',
    'mattancherry-palace': 'west',
    'bekal-fort': 'centre',
    'bom-jesus-basilica': 'centre',
    'victoria-memorial': 'centre',
    'howrah-bridge': 'west',
    'dakshineswar-temple': 'centre',
    'jagannath-temple-puri': 'centre',
    'golghar-patna': 'west',
    'rang-ghar': 'centre',
    'brihadeeswarar-temple': 'west',
    'orchha-fort': 'centre',
    'jallianwala-bagh': 'centre',
    'stone-chariot-hampi': 'centre',
    'itimad-ud-daulah': 'centre',
    'hoysaleswara-temple': 'east',
  },
  science: {
    'csir': 'centre',
    'physical-research-laboratory': 'centre',
    'raman-research-institute': 'centre',
    'raman-effect': 'centre',
    'decimal-place-value': 'west',
    'charaka': 'west',
    'tejas': 'entropy',
    'chandrayaan-3': 'west',
    'bhaskara-ii': 'centre',
    'satyendra-nath-bose': 'centre',
    'cr-rao': 'centre',
    'ramachandran-plot': 'centre',
    'tessy-thomas': 'centre',
    'mangalyaan': 'west',
  },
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
  },
  poojas: {
    'kanya-pooja': 'centre',
    'anant-chaturdashi': 'east',
    'go-pooja': 'centre',
  },
}
const CROP_OVERRIDE = CROP_OVERRIDES[category] || {}
const cropPosition = (id) =>
  !CROP_OVERRIDE[id] ? sharp.strategy.attention : CROP_OVERRIDE[id] === 'entropy' ? sharp.strategy.entropy : CROP_OVERRIDE[id]

// Accept only genuinely free licenses. "CC BY-NC", "CC BY-ND" and "CC BY-NC-SA" also
// begin "CC BY", so NonCommercial and NoDerivatives licences are rejected by name,
// in the short form (an "nc" or "nd" part) and the long one.
const FREE = /(public domain|^pd|cc0|cc[ -]by([ -]sa)?|creative commons attribution|godl)/i
const NONFREE = /(non[- ]free|fair use|all rights reserved|copyright|[ _-]n[cd](?![a-z])|non[- ]?commercial|no[- ]?deriv)/i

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

// Incremental: a card that has its .webp is left alone, whether or not this machine
// has an attribution entry for it. The attribution file is git-ignored, so in a fresh
// checkout it is missing: going by it alone would fetch the whole deck again and
// overwrite the painted illustrations of the cards listed above that got no photo.
const attrPath = join(root, `.art/${category}.attribution.json`)
const done = new Map()
if (existsSync(attrPath)) for (const e of JSON.parse(readFileSync(attrPath, 'utf8'))) done.set(e.id, e)

const todo = Object.entries(MAP).filter(([id]) => !existsSync(join(outDir, `${id}.webp`)))
console.log(`Already have ${Object.keys(MAP).length - todo.length}; fetching ${todo.length} remaining...`)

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
