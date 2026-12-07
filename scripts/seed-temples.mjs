// Seeds public/data/temples/cards.json — the 100-card "Temples of India" deck
// (cards only; questions are compiled separately by build-questions.mjs).
// Card ids are deliberately different from the Monuments deck's ids for the
// same temples, because saved progress is keyed by card id alone.
// Run: node scripts/seed-temples.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/data/temples')

// This deck files its cards by region instead of the default character/event/…
// vocabulary: the key is printed on the card, the label names the filter chip.
const TYPES = {
  north: 'North',
  west: 'West',
  central: 'Central',
  east: 'East',
  northeast: 'Northeast',
  south: 'South',
}

// [id, title, subtitle, type, emblem, palette, description]
const C = [
  // — Uttarakhand —
  ['kedarnath', 'Kedarnath Temple', 'The Himalayan Jyotirlinga', 'north', 'mountain', 'ocean', "The stone Shiva shrine at about 3,580 metres in Uttarakhand's Garhwal Himalaya, one of the twelve jyotirlingas and part of the Chota Char Dham, open only from spring to autumn."],
  ['badrinath', 'Badrinath Temple', "Vishnu's Himalayan Abode", 'north', 'conch', 'dawn', "The brightly painted temple of Badrinarayan beside the Alaknanda in Uttarakhand, one of the four Char Dham, which Adi Shankaracharya is credited with reviving."],
  ['gangotri', 'Gangotri Temple', 'Where Ganga Came to Earth', 'north', 'river', 'ocean', "The white temple of Goddess Ganga in Uttarkashi, built in the early 19th century by the Gorkha general Amar Singh Thapa, near the river's glacial source at Gaumukh."],
  ['yamunotri', 'Yamunotri Temple', 'Source of the Yamuna', 'north', 'river', 'forest', "The shrine of Goddess Yamuna in the Garhwal Himalaya, the traditional first stop of the Chota Char Dham yatra, where pilgrims cook rice in the hot spring called Surya Kund."],
  ['tungnath', 'Tungnath Temple', 'The Highest Shiva Temple', 'north', 'mountain', 'dusk', "The Panch Kedar shrine at about 3,680 metres in Rudraprayag district, regarded as the highest Shiva temple in the world, on the trail to Chandrashila peak."],

  // — Jammu & Kashmir —
  ['vaishno-devi', 'Vaishno Devi', 'The Cave Shrine of Trikuta', 'north', 'mountain', 'flame', "The cave shrine in the Trikuta hills above Katra in Jammu, where the goddess is worshipped as three natural rock forms called pindis, reached by a climb of about 13 kilometres."],
  ['amarnath', 'Amarnath Cave Temple', 'The Lingam of Ice', 'north', 'mountain', 'ocean', "The Himalayan cave shrine in Kashmir at about 3,888 metres, where an ice stalagmite revered as a Shiva lingam forms each summer and draws the annual Amarnath Yatra."],
  ['martand-sun-temple', 'Martand Sun Temple', "Kashmir's Temple of the Sun", 'north', 'sun', 'dawn', "The grand 8th-century temple to Surya near Anantnag, built by the Karkota king Lalitaditya Muktapida and now a majestic ruin on a plateau above the Kashmir Valley."],

  // — Himachal Pradesh —
  ['jwala-ji', 'Jwala Ji Temple', 'The Eternal Flame', 'north', 'fire', 'flame', "The Shakti Peetha at Jwalamukhi in Himachal's Kangra district, where the goddess is worshipped not as an idol but as natural flames issuing from the rock."],
  ['hidimba-devi-temple', 'Hidimba Devi Temple', 'The Forest Pagoda of Manali', 'north', 'tree', 'forest', "The four-tiered wooden pagoda temple in a cedar forest at Manali, built in 1553 by Raja Bahadur Singh and dedicated to Hidimba, the wife of Bhima."],

  // — Punjab & Delhi —
  ['harmandir-sahib', 'Golden Temple', 'Sri Harmandir Sahib', 'north', 'lotus', 'dawn', "The holiest shrine of Sikhism at Amritsar, its gilded sanctum rising from the Amrit Sarovar, home to the Guru Granth Sahib and one of the world's largest free community kitchens."],
  ['akshardham-delhi', 'Swaminarayan Akshardham', "Delhi's Modern Marvel", 'north', 'temple', 'dawn', "The vast pink-sandstone and marble temple complex beside the Yamuna in New Delhi, opened by the BAPS organisation in 2005 and built without structural steel."],
  ['laxminarayan-temple-delhi', 'Laxminarayan Temple', 'The Birla Mandir of Delhi', 'north', 'temple', 'flame', "The Birla Mandir of New Delhi, dedicated to Lakshmi and Narayana and inaugurated in 1939 by Mahatma Gandhi on condition that people of every caste could enter."],

  // — Uttar Pradesh —
  ['kashi-vishwanath-temple', 'Kashi Vishwanath Temple', 'Lord of the Universe', 'north', 'trident', 'royal', "The jyotirlinga temple of Shiva beside the Ganga in Varanasi, rebuilt in 1780 by Ahilyabai Holkar, its spires later plated in gold given by Maharaja Ranjit Singh."],
  ['ram-mandir-ayodhya', 'Ram Mandir, Ayodhya', 'The Temple of Ram Lalla', 'north', 'bow', 'dawn', "The Nagara-style sandstone temple at Ayodhya, the city revered as Rama's birthplace, where the image of the child Ram Lalla was consecrated in January 2024."],
  ['krishna-janmasthan', 'Krishna Janmasthan', "Krishna's Birthplace", 'north', 'flute', 'royal', "The temple complex at Mathura built around the prison cell where, by tradition, Krishna was born to Devaki and Vasudeva."],
  ['banke-bihari', 'Banke Bihari Temple', 'The Beloved of Vrindavan', 'north', 'flute', 'dusk', "The much-loved Krishna temple of Vrindavan, built in 1864, whose deity is tied to the saint-musician Swami Haridas and is shown to devotees in brief glimpses behind a curtain."],

  // — Rajasthan —
  ['brahma-temple-pushkar', 'Brahma Temple, Pushkar', "The Creator's Rare Shrine", 'west', 'lotus', 'flame', "The red-spired temple beside Pushkar Lake in Rajasthan, among the very few temples in the world dedicated to Brahma; the present structure dates to the 14th century."],
  ['karni-mata', 'Karni Mata Temple', 'The Temple of Rats', 'west', 'temple', 'dawn', "The shrine at Deshnoke near Bikaner where thousands of rats, called kabas, are fed and protected as holy, and sighting a white one is thought especially lucky."],
  ['shrinathji-nathdwara', 'Shrinathji Temple', 'The Haveli of Nathdwara', 'west', 'flute', 'royal', "The 17th-century haveli-temple at Nathdwara in Rajasthan, chief seat of the Pushtimarg sect, housing the image of Krishna as a child lifting Mount Govardhan."],
  ['dilwara-jain-temples', 'Dilwara Temples', 'Marble Lacework of Mount Abu', 'west', 'lotus', 'dawn', "The group of Jain temples on Mount Abu, the earliest built in 1031, famed for ceilings and pillars of astonishingly fine white-marble carving."],
  ['ranakpur-jain-temple', 'Ranakpur Jain Temple', 'The Temple of 1,444 Pillars', 'west', 'temple', 'forest', "The 15th-century marble Chaumukha temple of Adinatha in Rajasthan's Aravalli hills, upheld by 1,444 pillars said to be carved no two alike."],
  ['khatu-shyam', 'Khatu Shyam Temple', "Barbarika's Shrine", 'west', 'arrow', 'flame', "The popular shrine in Rajasthan's Sikar district to Barbarika, grandson of Bhima, worshipped as Shyam after he offered his head to Krishna before the Kurukshetra war."],

  // — Gujarat —
  ['somnath', 'Somnath Temple', 'The First Jyotirlinga', 'west', 'moon', 'ocean', "The seashore temple at Prabhas Patan in Gujarat, first of the twelve jyotirlingas, destroyed and rebuilt many times; the present temple was consecrated in 1951."],
  ['dwarka-dwarkadhish', 'Dwarkadhish Temple', 'The Jagat Mandir', 'west', 'chakra', 'ocean', "The five-storeyed temple of Krishna as King of Dwarka on Gujarat's western tip, one of the Char Dham, where the flag on the spire is changed several times a day."],
  ['nageshwar', 'Nageshwar Jyotirlinga', 'Lord of the Serpents', 'west', 'serpent', 'forest', "The jyotirlinga shrine near Dwarka in Gujarat, linked with the legend of the demon Daruka and marked by a towering seated statue of Shiva."],
  ['ambaji', 'Ambaji Temple', 'The Shrine Without an Idol', 'west', 'eye', 'flame', "The Shakti Peetha in the Aravalli hills of north Gujarat, where Goddess Amba is worshipped as a sacred Shri Visa Yantra rather than as an image."],
  ['sun-temple-modhera', 'Modhera Sun Temple', 'Sunrise in Stone', 'west', 'sun', 'dawn', "The 11th-century temple to Surya built under the Chaulukya king Bhima I in Gujarat, with a great stepped tank and a sanctum aligned to the equinox sunrise."],
  ['palitana', 'Palitana Temples', 'The Temple City of Shatrunjaya', 'west', 'mountain', 'dawn', "The Jain temple-city on Shatrunjaya hill in Gujarat, hundreds of marble shrines sacred to Adinatha, reached by climbing more than 3,000 steps."],

  // — Madhya Pradesh & Chhattisgarh —
  ['mahakaleshwar', 'Mahakaleshwar Temple', 'Lord of Time', 'central', 'trident', 'dusk', "The jyotirlinga temple of Ujjain on the Shipra, famed for its south-facing lingam and the pre-dawn Bhasma Aarti performed with sacred ash."],
  ['omkareshwar', 'Omkareshwar Temple', 'The Om-Shaped Island', 'central', 'river', 'forest', "The jyotirlinga shrine on Mandhata island in the Narmada in Madhya Pradesh, an island whose outline is said to resemble the sacred syllable Om."],
  ['kandariya-mahadeva', 'Kandariya Mahadeva', 'The Summit of Khajuraho', 'central', 'temple', 'dusk', "The largest and loftiest temple at Khajuraho, built by the Chandela king Vidyadhara in the 11th century, its clustered spires rising like the peaks of Mount Kailasa."],
  ['ram-raja-orchha', 'Ram Raja Temple', 'Where Rama Is King', 'central', 'throne', 'royal', "The palace-temple at Orchha in Madhya Pradesh where Rama is worshipped as a reigning king and honoured each day with an armed police salute."],
  ['chausath-yogini-mitaoli', 'Chausath Yogini Temple', 'The Circle of Sixty-Four', 'central', 'chakra', 'dusk', "The circular hilltop temple at Mitaoli near Morena, built in the 11th century by the Kachchhapaghata king Devapala, ringed by sixty-four small shrines."],
  ['danteshwari', 'Danteshwari Temple', 'Goddess of Bastar', 'central', 'sword', 'forest', "The 14th-century Shakti Peetha at Dantewada in Chhattisgarh, where a tooth of Sati is said to have fallen; its goddess presides over the famous Bastar Dussehra."],

  // — Maharashtra & Goa —
  ['trimbakeshwar', 'Trimbakeshwar Temple', 'Source of the Godavari', 'west', 'trident', 'dusk', "The black-stone jyotirlinga temple near Nashik at the source of the Godavari, rebuilt by Peshwa Balaji Baji Rao, its lingam bearing three faces for Brahma, Vishnu and Shiva."],
  ['bhimashankar', 'Bhimashankar Temple', 'The Jyotirlinga of the Sahyadris', 'west', 'tree', 'forest', "The jyotirlinga shrine in the forested Sahyadri hills near Pune, at the source of the Bhima river, set in a wildlife sanctuary known for the Indian giant squirrel."],
  ['grishneshwar', 'Grishneshwar Temple', 'The Twelfth Jyotirlinga', 'west', 'trident', 'flame', "The red-stone jyotirlinga temple beside the Ellora Caves in Maharashtra, traditionally counted last of the twelve, rebuilt in the 18th century by Ahilyabai Holkar."],
  ['kailasa-temple-ellora', 'Kailasa Temple, Ellora', 'The Mountain Carved Downward', 'west', 'mountain', 'dusk', "Cave 16 at Ellora, a colossal temple to Shiva cut from the top down out of a single basalt cliff in the 8th century under the Rashtrakuta king Krishna I."],
  ['siddhivinayak', 'Siddhivinayak Temple', "Mumbai's Granter of Wishes", 'west', 'elephant', 'flame', "The Ganesha temple at Prabhadevi in Mumbai, founded in 1801, whose idol has its trunk turned to the right; among the richest and busiest shrines in the city."],
  ['shirdi-sai-baba', 'Sai Baba Temple, Shirdi', 'The Samadhi Mandir', 'west', 'lamp', 'dawn', "The shrine at Shirdi in Maharashtra built around the tomb of Sai Baba, who died in 1918 and is revered by followers of many faiths."],
  ['mahalakshmi-kolhapur', 'Mahalakshmi Temple, Kolhapur', 'Ambabai of Kolhapur', 'west', 'lotus', 'royal', "The ancient black-stone temple of the goddess Ambabai at Kolhapur, begun under the Chalukyas, where the setting sun's rays reach the idol in the Kirnotsav festival."],
  ['vitthal-pandharpur', 'Vitthal Temple, Pandharpur', 'The Heart of the Wari', 'west', 'river', 'ocean', "The temple of Vithoba on the Bhima at Pandharpur, goal of the great Wari foot-pilgrimage in which Warkaris carry the palanquins of the saints Dnyaneshwar and Tukaram."],
  ['shani-shingnapur', 'Shani Shingnapur', 'The Village Without Doors', 'west', 'star', 'dusk', "The open-air shrine of Shani in Maharashtra, a black stone standing on a platform under the sky, in a village famed for houses built without doors."],
  ['mangeshi', 'Shri Mangeshi Temple', "Goa's Shrine of Shiva", 'west', 'lamp', 'ocean', "The temple of Shiva as Mangesh at Priol in Goa, moved inland from Kushasthali in the 16th century and known for its seven-storey lamp tower."],

  // — Odisha —
  ['puri-jagannath', 'Jagannath Temple, Puri', 'Lord of the Universe', 'east', 'chariot', 'flame', "The 12th-century temple at Puri begun by the Eastern Ganga king Anantavarman Chodaganga, one of the Char Dham, whose wooden deities ride out in the Rath Yatra."],
  ['konark-surya-temple', 'Konark Sun Temple', 'The Black Pagoda', 'east', 'sun', 'dawn', "The 13th-century temple to Surya on Odisha's coast, built by Narasimhadeva I as a colossal stone chariot with twenty-four carved wheels."],
  ['lingaraj-bhubaneswar', 'Lingaraja Temple', 'King of the Lingams', 'east', 'trident', 'dusk', "The 11th-century Kalinga-style temple that towers over Bhubaneswar, where Shiva is worshipped as Harihara, a form uniting him with Vishnu."],
  ['mukteshwar', 'Mukteshvara Temple', 'The Gem of Odisha', 'east', 'temple', 'dawn', "The small 10th-century temple in Bhubaneswar, celebrated as the gem of Odishan architecture for its exquisitely carved arched gateway, or torana."],

  // — West Bengal —
  ['dakshineswar-kali', 'Dakshineswar Kali Temple', "Rani Rashmoni's Temple", 'east', 'temple', 'royal', "The nine-spired temple on the Hooghly near Kolkata, built in 1855 by Rani Rashmoni, where Ramakrishna Paramahamsa served as priest of Kali as Bhavatarini."],
  ['kalighat', 'Kalighat Kali Temple', 'The Shakti Peetha of Kolkata', 'east', 'sword', 'flame', "The Shakti Peetha in Kolkata where the toes of Sati's right foot are said to have fallen; the present temple dates to 1809 and gave its name to Kalighat painting."],
  ['belur-math', 'Belur Math', 'A Temple of Many Faiths', 'east', 'lotus', 'ocean', "The headquarters of the Ramakrishna Math and Mission on the Hooghly, founded by Swami Vivekananda, its temple blending Hindu, Christian and Islamic motifs."],
  ['bishnupur-terracotta', 'Bishnupur Temples', 'Stories in Terracotta', 'east', 'scroll', 'flame', "The 17th- and 18th-century brick temples of the Malla kings at Bishnupur in West Bengal, sheathed in terracotta panels of the epics and roofed like Bengal huts."],

  // — Bihar & Jharkhand —
  ['mahabodhi-bodh-gaya', 'Mahabodhi Temple', 'Where the Buddha Awoke', 'east', 'tree', 'forest', "The great brick temple at Bodh Gaya in Bihar beside the Bodhi tree, marking the spot where Siddhartha Gautama attained enlightenment; a UNESCO World Heritage Site."],
  ['vishnupad-gaya', 'Vishnupad Temple', 'The Footprint of Vishnu', 'east', 'conch', 'dawn', "The temple on the Phalgu at Gaya enshrining a footprint of Vishnu in rock, rebuilt in 1787 by Ahilyabai Holkar; pilgrims come here to offer pind daan for their ancestors."],
  ['baidyanath-dham', 'Baidyanath Dham', 'The Divine Physician', 'east', 'vessel', 'flame', "The jyotirlinga temple at Deoghar in Jharkhand, to which kanwariyas walk about 100 kilometres each Shravan carrying Ganga water from Sultanganj."],

  // — The Northeast —
  ['kamakhya', 'Kamakhya Temple', 'The Shakti Peetha of Nilachal', 'northeast', 'lotus', 'flame', "The hilltop temple of the goddess on Nilachal Hill in Guwahati, a foremost Shakti Peetha with no idol in its sanctum, famed for the annual Ambubachi Mela."],
  ['tripura-sundari', 'Tripura Sundari Temple', 'Matabari', 'northeast', 'temple', 'flame', "The Shakti Peetha at Udaipur in Tripura, built in 1501 by Maharaja Dhanya Manikya on a tortoise-shaped hillock and so also called Kurma Peeth."],
  ['govindajee-imphal', 'Shree Govindajee Temple', 'The Royal Temple of Manipur', 'northeast', 'flute', 'dawn', "The twin-domed Vaishnava temple beside the royal palace in Imphal, built in 1846 under Maharaja Nara Singh and a centre of Manipuri Ras Lila."],
  ['nartiang-durga', 'Nartiang Durga Temple', 'The Jaintia Shakti Peetha', 'northeast', 'sword', 'forest', "The centuries-old temple in Meghalaya's Jaintia Hills, a Shakti Peetha once patronised by the Jaintia kings, where Durga Pooja blends Hindu and local Jaintia custom."],
  ['siddheshwar-dham-namchi', 'Char Dham, Namchi', 'Siddheshwar Dham', 'northeast', 'mountain', 'ocean', "The hilltop pilgrimage complex at Solophok in Sikkim, opened in 2011, where a giant seated Shiva is ringed by replicas of the twelve jyotirlingas and the four dhams."],

  // — Karnataka —
  ['virupaksha-hampi', 'Virupaksha Temple', 'The Living Temple of Hampi', 'south', 'trident', 'dawn', "The Shiva temple on the Tungabhadra at Hampi, in worship since at least the 7th century and enlarged by the Vijayanagara kings, with a towering nine-tiered gopuram."],
  ['vitthala-temple-hampi', 'Vijaya Vitthala Temple', 'The Stone Chariot', 'south', 'chariot', 'flame', "The Vijayanagara showpiece at Hampi, renowned for its stone chariot shrine and the 'musical' pillars of its great hall."],
  ['belur-chennakeshava', 'Chennakeshava Temple, Belur', 'The Hoysala Jewel', 'south', 'conch', 'forest', "The temple to Vishnu at Belur commissioned in 1117 by the Hoysala king Vishnuvardhana, covered in intricate soapstone sculpture including its famous bracket figures."],
  ['durga-temple-aihole', 'Durga Temple, Aihole', 'A Cradle of Temple Design', 'south', 'shield', 'dawn', "The 7th–8th-century Chalukya temple at Aihole in Karnataka, noted for its rounded apsidal plan; its name comes from a nearby fort (durg), not from the goddess."],
  ['udupi-krishna', 'Udupi Sri Krishna Temple', 'The Window of Kanaka', 'south', 'flute', 'ocean', "The 13th-century temple founded by the philosopher Madhvacharya on the Karnataka coast, where Krishna is viewed through a nine-holed window and eight mathas share the worship."],
  ['dharmasthala', 'Dharmasthala Temple', 'The Abode of Dharma', 'south', 'bowl', 'forest', "The Manjunatha temple in coastal Karnataka where Shiva is served by Vaishnava priests under hereditary Jain trustees, the Heggades, and every pilgrim is fed free."],
  ['murudeshwar', 'Murudeshwar Temple', 'Shiva by the Sea', 'south', 'trident', 'ocean', "The seaside Shiva temple on Kanduka Hill in Karnataka, known for its 20-storey gopuram and one of the tallest statues of Shiva in the world."],
  ['chamundeshwari', 'Chamundeshwari Temple', 'Guardian of Mysuru', 'south', 'sword', 'flame', "The hilltop temple above Mysuru to the goddess who slew the buffalo-demon Mahishasura, patron deity of the Wodeyar kings, reached past a giant monolithic Nandi."],
  ['sringeri-sharada', 'Sringeri Sharada Peetham', "Shankara's Southern Seat", 'south', 'scroll', 'forest', "The monastery and Sharada temple on the Tunga river in Karnataka, the southern seat among the four mathas founded by Adi Shankaracharya, beside the ornate Vidyashankara temple."],
  ['shravanabelagola', 'Shravanabelagola', 'The Monolith of Bahubali', 'south', 'star', 'dawn', "The Jain hill shrine in Karnataka crowned by a 57-foot monolith of Bahubali, raised around 981 by the Ganga minister Chavundaraya and anointed once every twelve years."],

  // — Andhra Pradesh —
  ['tirumala-venkateswara', 'Tirumala Venkateswara Temple', 'The Lord of Seven Hills', 'south', 'conch', 'dawn', "The hill temple of Venkateswara above Tirupati in Andhra Pradesh, among the most visited and richest shrines on earth, famed for its laddu prasadam and offerings of hair."],
  ['srisailam-mallikarjuna', 'Mallikarjuna, Srisailam', 'Jyotirlinga and Shakti Peetha', 'south', 'trident', 'forest', "The temple in the Nallamala hills above the Krishna river, revered both as one of the twelve jyotirlingas and, in its Bhramaramba shrine, as a Shakti Peetha."],
  ['srikalahasti', 'Srikalahasti Temple', 'The Shrine of the Wind', 'south', 'serpent', 'dusk', "The Shiva temple on the Swarnamukhi river near Tirupati, the Pancha Bhoota shrine of air, named for a spider, a serpent and an elephant said to have worshipped here."],
  ['kanaka-durga', 'Kanaka Durga Temple', 'The Goddess of Indrakeeladri', 'south', 'lotus', 'flame', "The temple of Durga on Indrakeeladri hill above the Krishna at Vijayawada, where Arjuna is said to have won the Pashupata weapon and Dasara is the great festival."],
  ['simhachalam', 'Simhachalam Temple', 'The Sandalwood-Clad Lord', 'south', 'chakra', 'forest', "The hill temple near Visakhapatnam to Varaha Lakshmi Narasimha, whose image stays covered in sandalwood paste all year and is revealed only on Akshaya Tritiya."],
  ['lepakshi-veerabhadra', 'Veerabhadra Temple, Lepakshi', 'The Hanging Pillar', 'south', 'temple', 'dawn', "The 16th-century Vijayanagara temple in Andhra Pradesh famed for a pillar that barely touches the floor, vivid ceiling murals and a huge monolithic Nandi nearby."],

  // — Telangana —
  ['yadadri', 'Yadadri Temple', 'The Hill of Narasimha', 'south', 'mountain', 'dawn', "The hill shrine of Lakshmi Narasimha at Yadagirigutta in Telangana, a cave temple rebuilt on a grand scale in black granite and reopened in 2022."],
  ['bhadrachalam', 'Bhadrachalam Temple', 'Rama on the Godavari', 'south', 'bow', 'ocean', "The temple of Sita and Rama on the Godavari in Telangana, built in the 17th century by the devotee Kancherla Gopanna, remembered as Bhakta Ramadasu."],
  ['ramappa-rudreshwara', 'Ramappa Temple', 'Named for Its Sculptor', 'south', 'temple', 'dusk', "The Kakatiya temple of 1213 at Palampet in Telangana, named after its sculptor Ramappa and roofed with bricks light enough to float; a UNESCO World Heritage Site since 2021."],
  ['thousand-pillar-temple', 'Thousand Pillar Temple', 'The Kakatiya Trikuta', 'south', 'sun', 'flame', "The star-shaped temple at Hanamkonda built in 1163 by the Kakatiya king Rudra Deva, with three shrines to Shiva, Vishnu and Surya."],

  // — Tamil Nadu —
  ['madurai-meenakshi', 'Meenakshi Amman Temple', 'The City of Towers', 'south', 'temple', 'flame', "The vast temple at the heart of Madurai to the goddess Meenakshi and her consort Sundareswarar, ringed by fourteen gopurams crowded with painted sculpture."],
  ['brihadisvara-thanjavur', 'Brihadisvara Temple', 'The Big Temple of Thanjavur', 'south', 'crown', 'dawn', "The granite masterpiece at Thanjavur completed by Rajaraja Chola I in 1010, its vimana soaring some 66 metres and crowned by a capstone said to weigh about 80 tonnes."],
  ['srirangam', 'Ranganathaswamy Temple', 'The Island Shrine of Srirangam', 'south', 'serpent', 'ocean', "The temple-town on an island in the Kaveri, foremost of the 108 Divya Desams and among the largest working temple complexes in the world, with 21 gopurams."],
  ['chidambaram-nataraja', 'Nataraja Temple, Chidambaram', 'The Cosmic Dance', 'south', 'fire', 'dusk', "The Tamil Nadu temple of Shiva as Nataraja, Lord of Dance — the Pancha Bhoota shrine of space, with a gold-roofed hall and the famed 'secret of Chidambaram'."],
  ['arunachaleswarar', 'Arunachalesvara Temple', 'The Hill of Fire', 'south', 'fire', 'flame', "The temple at the foot of Arunachala hill in Tiruvannamalai, the Pancha Bhoota shrine of fire, where a great beacon is lit on the summit at Karthigai Deepam."],
  ['ekambareswarar', 'Ekambareswarar Temple', 'The Lingam of Earth', 'south', 'tree', 'forest', "The great Shiva temple of Kanchipuram, the Pancha Bhoota shrine of earth, where an ancient mango tree is tied to the legend of Parvati's penance."],
  ['kanchi-kamakshi', 'Kamakshi Amman Temple', 'The Goddess of Kanchi', 'south', 'lotus', 'royal', "The temple of the goddess Kamakshi at Kanchipuram, where she sits in the lotus posture and Adi Shankaracharya is said to have installed the Sri Chakra."],
  ['jambukeswarar', 'Jambukeswarar Temple', 'The Lingam in Water', 'south', 'river', 'ocean', "The Shiva temple at Thiruvanaikaval near Tiruchirappalli, the Pancha Bhoota shrine of water, whose sanctum holds an underground spring."],
  ['rameswaram', 'Ramanathaswamy Temple', 'The Corridors of Rameswaram', 'south', 'bow', 'ocean', "The island jyotirlinga temple in Tamil Nadu where Rama is said to have worshipped Shiva, one of the Char Dham, famed for its long pillared corridors and twenty-two holy wells."],
  ['palani-murugan', 'Palani Murugan Temple', 'The Hill of the Young Ascetic', 'south', 'spear', 'dawn', "The hill temple in Tamil Nadu, one of the six abodes of Murugan, where the god stands as a young ascetic with a staff; its idol is credited to the siddha Bogar."],
  ['kapaleeshwarar', 'Kapaleeshwarar Temple', 'The Pride of Mylapore', 'south', 'trident', 'flame', "The Dravidian temple to Shiva at Mylapore in Chennai, where Parvati is said to have worshipped him in the form of a peahen, which gave the neighbourhood its name."],
  ['shore-temple-mamallapuram', 'Shore Temple', 'The Pallava Temple by the Sea', 'south', 'conch', 'ocean', "The 8th-century granite temple on the Bay of Bengal at Mamallapuram, built under the Pallava king Narasimhavarman II, among South India's oldest structural stone temples."],
  ['kanyakumari-amman', 'Kumari Amman Temple', "The Goddess at Land's End", 'south', 'star', 'ocean', "The temple of the maiden goddess Kanya Kumari at India's southern tip, where three seas meet, famed for the legend of her brilliant diamond nose-ring."],

  // — Kerala & Puducherry —
  ['anantha-padmanabhaswamy', 'Padmanabhaswamy Temple', 'The Lord on the Serpent', 'south', 'serpent', 'royal', "The Thiruvananthapuram temple of Vishnu reclining on the serpent Ananta, long tied to the Travancore royal family, whose vaults revealed vast treasure in 2011."],
  ['sabarimala', 'Sabarimala', 'The Hill Shrine of Ayyappa', 'south', 'mountain', 'forest', "The forest shrine of Ayyappa in Kerala's Western Ghats, reached after a 41-day vow, where pilgrims carrying the irumudi bundle climb eighteen holy steps."],
  ['guruvayur', 'Guruvayur Temple', 'The Dwarka of the South', 'south', 'elephant', 'dawn', "The beloved Krishna temple in Kerala's Thrissur district, called the Dwarka of the South, known for its temple elephants and for the thousands of weddings held there."],
  ['vadakkunnathan', 'Vadakkunnathan Temple', 'The Heart of Thrissur Pooram', 'south', 'temple', 'flame', "The ancient Shiva temple at the centre of Thrissur, a classic of Kerala's wooden architecture, whose grounds host the spectacular Thrissur Pooram."],
  ['attukal-bhagavathy', 'Attukal Bhagavathy Temple', 'The Festival of a Million Hearths', 'south', 'vessel', 'flame', "The Thiruvananthapuram temple where vast crowds of women cook rice in earthen pots at Attukal Pongala, counted among the largest gatherings of women on earth."],
  ['manakula-vinayagar', 'Manakula Vinayagar Temple', 'The Ganesha of Puducherry', 'south', 'elephant', 'dawn', "The Ganesha temple in Puducherry's old French quarter, which predates French rule and is known for its golden chariot."],
]

if (C.length !== 100) throw new Error(`Expected 100 cards, got ${C.length}`)

// A card with a photo in art/ (put there by scripts/fetch-wiki-images.mjs) keeps
// its image field, the same rule scripts/update-cards-images.mjs applies, so
// re-running this seed never drops the photos.
const cards = C.map(([id, title, subtitle, type, emblem, palette, description], i) => ({
  id,
  order: i + 1,
  title,
  subtitle,
  type,
  emblem,
  palette,
  description,
  ...(existsSync(join(outDir, 'art', `${id}.webp`)) ? { image: `art/${id}.webp` } : {}),
}))

mkdirSync(join(outDir, 'questions'), { recursive: true })
writeFileSync(
  join(outDir, 'cards.json'),
  JSON.stringify({ category: 'temples', name: 'Temples of India', questionsPerCard: 30, types: TYPES, cards }, null, 2) + '\n',
)
const by = {}
for (const c of cards) by[c.type] = (by[c.type] || 0) + 1
console.log(`Wrote ${cards.length} Temples cards →`, JSON.stringify(by))
