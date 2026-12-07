// Seeds public/data/poojas/cards.json — the 100-card "Poojas & Vrats" deck:
// named poojas, fasts, fire rituals, life-cycle rites and pilgrim festivals
// (cards only; questions are compiled separately by build-questions.mjs).
// Run: node scripts/seed-poojas.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/data/poojas')

// This deck files its cards by kind of observance instead of the default
// character/event/… vocabulary: the key is printed on the card, the label names
// the filter chip.
const TYPES = {
  pooja: 'Poojas',
  vrat: 'Vrats',
  homa: 'Homas',
  samskara: 'Samskaras',
  yatra: 'Yatras',
}

// [id, title, subtitle, type, emblem, palette, description]
const C = [
  // — Diwali and its days —
  ['ganesh-chaturthi-pooja', 'Ganesh Chaturthi Pooja', 'Welcoming Ganapati Home', 'pooja', 'elephant', 'flame', "The worship of a clay Ganesha installed on the fourth day of the bright half of Bhadrapada, offered modaks and durva grass, and immersed up to ten days later on Anant Chaturdashi."],
  ['lakshmi-pooja-diwali', 'Lakshmi Pooja', 'The Heart of Diwali', 'pooja', 'lotus', 'dawn', "The worship of Lakshmi with Ganesha on the new-moon night of Diwali, when homes are cleaned and lit with rows of lamps to welcome the goddess of wealth."],
  ['dhanteras-pooja', 'Dhanteras', 'The Thirteenth of Wealth', 'pooja', 'vessel', 'dawn', "The first day of Diwali, on the thirteenth lunar day of the dark fortnight, when Dhanvantari, Lakshmi and Kubera are honoured and gold, silver or new utensils are bought."],
  ['naraka-chaturdashi', 'Naraka Chaturdashi', 'The Dawn Bath of Diwali', 'pooja', 'chakra', 'dusk', "The day before Diwali's new moon, marking Krishna's slaying of the demon Narakasura; it is kept with an oil bath before sunrise, called abhyanga snana."],
  ['govardhan-pooja', 'Govardhan Pooja', 'Annakut, the Mountain of Food', 'pooja', 'mountain', 'forest', "The day after Diwali, recalling Krishna lifting Mount Govardhan to shelter Vrindavan from Indra's storm; a 'mountain of food', the Annakut, is offered."],
  ['bhai-dooj', 'Bhai Dooj', "The Sister's Tilak", 'pooja', 'star', 'flame', "The second lunar day after Diwali's new moon, when sisters mark their brothers' foreheads with a tilak and pray for their long life; tied to the story of Yama and his sister Yamuna."],
  ['chopda-pooja', 'Chopda Pooja', 'Blessing the Account Books', 'pooja', 'scroll', 'royal', "The Diwali worship of new account books by Gujarati and Marwari traders, who mark them with a swastika and the words 'Shubh' and 'Labh' before the new business year."],

  // — The goddess and the autumn festivals —
  ['durga-pooja', 'Durga Pooja', "Bengal's Great Autumn Festival", 'pooja', 'trident', 'flame', "The autumn worship of Durga as slayer of the buffalo-demon Mahishasura, celebrated above all in Bengal from Shashthi to Dashami with pandals, dhak drums and immersion."],
  ['ghatasthapana', 'Ghatasthapana', 'Navaratri Begins', 'pooja', 'vessel', 'forest', "The installing of a sacred pot, often with barley sown in soil around it, that opens the nine nights of Navaratri, during which nine forms of Durga are worshipped."],
  ['kanya-pooja', 'Kanya Pooja', 'The Goddess in Young Girls', 'pooja', 'lotus', 'dawn', "The Navaratri rite, on Ashtami or Navami, in which young girls are worshipped as forms of the goddess, their feet washed, and fed puri, chana and halwa."],
  ['ayudha-pooja', 'Ayudha Pooja', 'Worship of Tools and Weapons', 'pooja', 'sword', 'royal', "The ninth day of Navaratri in South India, when tools, vehicles, instruments and books are cleaned, decorated and worshipped."],
  ['vijayadashami-pooja', 'Vijayadashami', 'The Tenth Day of Victory', 'pooja', 'bow', 'flame', "The day after Navaratri, marking Durga's victory over Mahishasura and Rama's over Ravana, kept with Ravana effigies, worship of the shami tree and children's first letters."],
  ['navaratri-golu', 'Golu', 'The Festival of Dolls', 'pooja', 'palace', 'dusk', "The Navaratri display of dolls on an odd number of steps in South Indian homes — Golu or Kolu in Tamil, Bommala Koluvu in Telugu and Gombe Habba in Kannada."],
  ['kojagari-lakshmi-pooja', 'Kojagari Lakshmi Pooja', 'The Night of Wakefulness', 'pooja', 'moon', 'ocean', "The worship of Lakshmi on the full moon of Ashwin, Sharad Purnima, chiefly in Bengal, Odisha and Assam; the goddess is said to ask 'Who is awake?'"],
  ['kali-pooja', 'Kali Pooja', 'The Midnight Worship', 'pooja', 'sword', 'dusk', "The worship of Kali on the new-moon night of Diwali in Bengal, Odisha and Assam, performed at midnight with offerings of red hibiscus."],
  ['saraswati-pooja', 'Saraswati Pooja', 'Vasant Panchami', 'pooja', 'scroll', 'dawn', "The worship of the goddess of learning on Vasant Panchami, the fifth day of bright Magha, when people wear yellow and books and instruments are placed before her."],

  // — Through the Hindu year —
  ['maha-shivaratri', 'Maha Shivaratri', 'The Great Night of Shiva', 'pooja', 'trident', 'dusk', "The night-long worship of Shiva on the fourteenth night of the dark fortnight before the new moon of late winter, with fasting, a vigil and abhisheka in each of the night's four watches."],
  ['rudrabhishek', 'Rudrabhishek', 'Bathing the Linga', 'pooja', 'river', 'ocean', "The ritual bathing of the Shiva linga with water, milk, curd, honey and other offerings while the Vedic hymn Sri Rudram is chanted."],
  ['janmashtami-pooja', 'Janmashtami', 'The Midnight Birth', 'pooja', 'flute', 'royal', "The celebration of Krishna's birth on the eighth day of the dark fortnight, with a fast broken at midnight, the rocking of the infant god's cradle and Dahi Handi."],
  ['rama-navami-pooja', 'Rama Navami', 'The Noon Birth of Rama', 'pooja', 'bow', 'dawn', "The celebration of Rama's birth at noon on the ninth day of bright Chaitra, closing the spring Navaratri, with readings of the Ramayana and, in the south, offerings of panakam."],
  ['hanuman-jayanti-pooja', 'Hanuman Jayanti', 'Birth of the Mighty Devotee', 'pooja', 'mace', 'flame', "The celebration of Hanuman's birth, kept on the full moon of Chaitra in much of India, with offerings of sindoor and recitation of the Hanuman Chalisa and Sundara Kanda."],
  ['guru-purnima-pooja', 'Guru Purnima', 'Honouring the Teacher', 'pooja', 'moon', 'royal', "The full moon of Ashadha, kept as the birthday of the sage Vyasa and so called Vyasa Purnima, when disciples honour their gurus; Buddhists recall the Buddha's first sermon."],
  ['nag-panchami-pooja', 'Nag Panchami', 'Worship of the Serpents', 'pooja', 'serpent', 'forest', "The worship of snakes and serpent deities on the fifth day of bright Shravana, with offerings of milk at images and anthills."],
  ['raksha-bandhan-pooja', 'Raksha Bandhan', 'The Thread of Protection', 'pooja', 'chakra', 'dawn', "The full moon of Shravana, when sisters tie a rakhi on their brothers' wrists after an aarti and a tilak, and receive a promise of protection and a gift."],
  ['holika-dahan', 'Holika Dahan', 'The Bonfire Before Holi', 'pooja', 'fire', 'flame', "The bonfire lit on the full-moon night of Phalguna, the eve of Holi, recalling how the devotee Prahlada survived the fire that burnt the demoness Holika."],
  ['makar-sankranti-pooja', 'Makar Sankranti', 'The Sun Turns North', 'pooja', 'sun', 'dawn', "The solar festival of mid-January marking the Sun's entry into Capricorn, kept with holy dips, worship of Surya, sesame-and-jaggery sweets and kite-flying."],
  ['thai-pongal', 'Thai Pongal', 'The Boiling-Over Pot', 'pooja', 'bowl', 'dawn', "Tamil Nadu's four-day harvest festival in mid-January, when new rice is boiled with milk and jaggery in a decorated pot until it overflows, in thanks to the Sun."],
  ['ratha-saptami', 'Ratha Saptami', "The Sun's Chariot Turns", 'pooja', 'chariot', 'flame', "The seventh day of bright Magha, kept as the birthday of Surya, when the Sun's seven-horsed chariot is said to turn north; bathers place arka leaves on the head."],
  ['akshaya-tritiya', 'Akshaya Tritiya', 'The Day That Never Diminishes', 'pooja', 'crown', 'dawn', "The third day of bright Vaishakha, held to bring undiminishing good fortune to anything begun on it, and so a favourite day for buying gold and starting ventures."],
  ['ugadi-gudi-padwa', 'Ugadi & Gudi Padwa', 'New Year in the Deccan', 'pooja', 'leaf', 'forest', "The lunar new year on the first day of Chaitra: Ugadi in Karnataka, Andhra and Telangana with its six-taste pachadi, Gudi Padwa in Maharashtra with a gudi raised outside the home."],
  ['vishukkani', 'Vishukkani', 'The First Sight of the Year', 'pooja', 'eye', 'dawn', "Kerala's new-year rite in mid-April: an arrangement of golden konna flowers, fruit, rice, gold, a mirror and a lit lamp before Krishna, seen first thing on waking."],
  ['onam-pooja', 'Onam', 'The Return of Mahabali', 'pooja', 'crown', 'forest', "Kerala's ten-day harvest festival in the month of Chingam, welcoming the yearly visit of the good king Mahabali with flower carpets called pookkalam and the Onasadya feast."],
  ['bathukamma', 'Bathukamma', "Telangana's Festival of Flowers", 'pooja', 'lotus', 'flame', "Telangana's nine-day festival before Dussehra, in which women stack seasonal flowers into a cone, sing and dance around it, and float it on water in honour of Goddess Gauri."],
  ['bonalu', 'Bonalu', 'The Offering to Mahakali', 'pooja', 'vessel', 'flame', "The Ashadha festival of Hyderabad and Secunderabad, in which women carry decorated pots of rice cooked with milk and jaggery on their heads to the goddess Mahakali."],
  ['chhath-pooja', 'Chhath Pooja', 'Worship of the Setting Sun', 'pooja', 'sun', 'flame', "The four-day worship of the Sun and Chhathi Maiya, rooted in Bihar, Jharkhand and eastern Uttar Pradesh, with a long waterless fast and offerings to the setting and the rising sun."],
  ['vishwakarma-pooja', 'Vishwakarma Pooja', "The Divine Architect's Day", 'pooja', 'palace', 'royal', "The worship of Vishwakarma, craftsman of the gods, by artisans, engineers and factory workers, who honour their tools and machines; it falls in mid-September."],
  ['tulsi-vivah', 'Tulsi Vivah', 'The Wedding of the Basil', 'pooja', 'leaf', 'forest', "The ceremonial marriage of the tulsi plant to Vishnu in the form of the Shaligrama, held from Prabodhini Ekadashi in Kartik; it opens the Hindu wedding season."],
  ['kartik-purnima', 'Kartik Purnima', 'Dev Deepawali', 'pooja', 'moon', 'ocean', "The full moon of Kartik, sacred for river bathing and lamp-lighting; Varanasi's ghats blaze with lamps for Dev Deepawali, and Shiva is honoured as destroyer of Tripura."],
  ['karthigai-deepam', 'Karthigai Deepam', 'The Tamil Festival of Lamps', 'pooja', 'lamp', 'flame', "The Tamil festival of lamps in the month of Karthigai, when homes are lined with oil lamps and a great beacon is lit on Arunachala hill at Tiruvannamalai."],
  ['skanda-shashti', 'Skanda Shashti', "Murugan's Victory", 'pooja', 'spear', 'flame', "The six-day observance in the Tamil month of Aippasi marking Murugan's victory over the demon Surapadman, re-enacted as the Soorasamharam at Tiruchendur."],
  ['thaipusam', 'Thaipusam', 'The Kavadi Festival', 'pooja', 'spear', 'dawn', "The Tamil festival of Murugan in the month of Thai, recalling the day Parvati gave him the Vel, his spear; devotees carry kavadi burdens as acts of penance."],
  ['vaikuntha-ekadashi', 'Vaikuntha Ekadashi', 'The Gate of Heaven', 'pooja', 'conch', 'ocean', "The Ekadashi of the Tamil month of Margazhi, when Vishnu temples open a special door called the Vaikuntha Dwaram or Paramapada Vasal; grandest at Srirangam."],
  ['anant-chaturdashi', 'Anant Chaturdashi', 'The Thread of the Infinite', 'pooja', 'serpent', 'royal', "The fourteenth day of bright Bhadrapada, when Vishnu is worshipped as Ananta and a thread of fourteen knots is tied on the arm; also the day of Ganesha's immersion."],
  ['gowri-habba', 'Gowri Habba', 'The Day Before Ganesha', 'pooja', 'lotus', 'dawn', "The worship of Goddess Gauri by married women in Karnataka on the day before Ganesh Chaturthi, the same day as Hartalika Teej in the north."],
  ['gangaur', 'Gangaur', "Gauri's Festival in Rajasthan", 'pooja', 'crown', 'flame', "Rajasthan's festival of Gauri and Isar (Shiva), kept by women for some eighteen days beginning the day after Holi, with clay images, songs and processions."],

  // — Household and temple poojas —
  ['satyanarayan-pooja', 'Satyanarayan Pooja', 'The Household Thanksgiving', 'pooja', 'conch', 'dawn', "The popular household worship of Vishnu as Lord of Truth, often held on a full moon or after a happy event, with the reading of a katha and a sweet prasad."],
  ['griha-pravesh', 'Griha Pravesh', 'Entering a New Home', 'pooja', 'palace', 'dawn', "The house-warming rite, usually with a Vastu Shanti and a havan, in which milk is boiled until it overflows and the family enters at an auspicious moment."],
  ['bhoomi-pooja', 'Bhoomi Pooja', 'Blessing the Ground', 'pooja', 'tree', 'forest', "The worship of Mother Earth and the Vastu Purusha before construction starts, usually at the north-east corner of the plot, where the first digging is done."],
  ['vahana-pooja', 'Vahana Pooja', 'Blessing a New Vehicle', 'pooja', 'chariot', 'royal', "The blessing of a new vehicle with a garland, kumkum and a swastika, a broken coconut, and lemons placed under the wheels to be crushed as it first moves."],
  ['navagraha-pooja', 'Navagraha Pooja', 'Worship of the Nine Planets', 'pooja', 'star', 'dusk', "The worship of the nine grahas — Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu and Ketu — to soften their influence, each with its own grain, colour and gem."],
  ['shani-pooja', 'Shani Pooja', 'Appeasing Saturn', 'pooja', 'star', 'dusk', "The Saturday worship of Shani with sesame oil, black sesame and dark cloth, done to ease the planet's hard phases such as the seven-and-a-half-year Sade Sati."],
  ['go-pooja', 'Go Pooja', 'Honouring the Cow', 'pooja', 'leaf', 'forest', "The worship of the cow, revered as Gomata and linked with the wish-granting Kamadhenu, done on Gopashtami, on Govatsa Dwadashi and at house-warmings."],
  ['ganga-aarti', 'Ganga Aarti', 'Evening on the Ghats', 'pooja', 'lamp', 'ocean', "The evening offering of many-tiered lamps to the river Ganga, famous at Dashashwamedh Ghat in Varanasi, Har Ki Pauri in Haridwar and Triveni Ghat in Rishikesh."],
  ['suprabhatam', 'Suprabhatam', 'Waking the Lord', 'pooja', 'sun', 'dawn', "The pre-dawn service of waking the deity with hymns; the best known, the Venkateswara Suprabhatam of Tirumala, was composed in the 15th century by Prativadi Bhayankaram Annan."],
  ['jagran', 'Jagran', 'The All-Night Vigil', 'pooja', 'bell', 'flame', "The all-night singing of the goddess's praises, popular in North India, in which the legend of Tara Rani is told; the shorter evening form is the Mata ki Chowki."],
  ['kumbhabhishekam', 'Kumbhabhishekam', 'Reconsecrating a Temple', 'pooja', 'temple', 'royal', "The grand consecration of a South Indian temple, traditionally renewed about every twelve years, in which sanctified water from pots is poured over the finials of its towers."],
  ['brahmotsavam', 'Brahmotsavam', 'The Great Temple Festival', 'pooja', 'garuda', 'dawn', "The chief annual festival of a South Indian temple, said to have first been conducted by Brahma; at Tirumala it runs nine days, the Lord riding out on a different vahana each time."],
  ['avani-avittam', 'Avani Avittam', 'Renewing the Sacred Thread', 'pooja', 'scroll', 'ocean', "The yearly rite, called Upakarma, of changing the sacred thread and beginning Vedic study afresh, held on the full moon of Shravana by followers of the Yajurveda."],
  ['akhand-ramayan-path', 'Akhand Ramayan Path', 'The Unbroken Recital', 'pooja', 'scroll', 'flame', "The non-stop recitation of Tulsidas's Ramcharitmanas, read in turns over about twenty-four hours and concluded with a havan and an aarti."],
  ['bhagavata-saptah', 'Bhagavata Saptah', "Seven Days of Krishna's Story", 'pooja', 'flute', 'royal', "The seven-day recital and exposition of the Bhagavata Purana, modelled on the sage Shuka narrating it to King Parikshit, who had seven days left to live."],

  // — Vrats: fasts and vows —
  ['karva-chauth', 'Karva Chauth', 'The Fast Until Moonrise', 'vrat', 'moon', 'flame', "The day-long waterless fast kept by married women in North India for their husbands' long life, four days after Sharad Purnima, broken on seeing the moon through a sieve."],
  ['vat-savitri', 'Vat Savitri Vrat', 'The Banyan and the Faithful Wife', 'vrat', 'tree', 'forest', "The fast in which married women tie threads round a banyan tree, honouring Savitri, who won her husband Satyavan back from Yama, the god of death."],
  ['teej', 'Teej', 'The Monsoon Fasts of Parvati', 'vrat', 'leaf', 'forest', "The women's festivals of the monsoon — Hariyali, Kajari and Hartalika Teej — honouring Parvati's union with Shiva, with swings, green bangles, mehndi and strict fasts."],
  ['ekadashi-vrat', 'Ekadashi Vrat', 'The Eleventh-Day Fast', 'vrat', 'conch', 'ocean', "The fast for Vishnu on the eleventh lunar day of each fortnight, about twenty-four a year, in which grains are avoided; it is broken the next morning in a rite called parana."],
  ['pradosh-vrat', 'Pradosh Vrat', 'Twilight for Shiva', 'vrat', 'trident', 'dusk', "The fast for Shiva on the thirteenth lunar day of each fortnight, with worship in the twilight around sunset; Shani Pradosh, on a Saturday, is especially prized."],
  ['shravan-somvar', 'Shravan Somvar', 'The Mondays of Shravana', 'vrat', 'trident', 'ocean', "The fast kept on the Mondays of the monsoon month of Shravana, sacred to Shiva, with offerings of water, milk and bilva leaves on the linga."],
  ['mangala-gauri-vrat', 'Mangala Gauri Vrat', 'The Tuesdays of Shravana', 'vrat', 'lotus', 'flame', "The vow kept by newly married women on the Tuesdays of Shravana, worshipping Goddess Gauri for a happy married life, traditionally for the first five years of marriage."],
  ['sankashti-chaturthi', 'Sankashti Chaturthi', "Ganesha's Monthly Fast", 'vrat', 'elephant', 'dusk', "The fast for Ganesha on the fourth day after each full moon, broken only after sighting the moon; when it falls on a Tuesday it is called Angarki."],
  ['varalakshmi-vratam', 'Varalakshmi Vratam', 'The Boon-Giving Lakshmi', 'vrat', 'lotus', 'dawn', "The vow kept by married women in South India on the Friday before the full moon of Shravana, worshipping Lakshmi in a decorated kalasha and tying on a sacred yellow thread."],
  ['santoshi-maa-vrat', 'Santoshi Maa Vrat', 'Sixteen Fridays', 'vrat', 'sweet', 'flame', "The vow of sixteen successive Fridays to Santoshi Mata, with offerings of jaggery and roasted gram and no sour food; it swept India after the 1975 film Jai Santoshi Maa."],
  ['ahoi-ashtami', 'Ahoi Ashtami', "A Mother's Fast", 'vrat', 'star', 'dusk', "The fast kept by mothers in North India for their children's well-being, four days after Karva Chauth, traditionally broken on sighting the stars."],
  ['jitiya-vrat', 'Jitiya Vrat', 'Jivitputrika', 'vrat', 'garuda', 'forest', "The strict waterless fast kept by mothers in Bihar, Jharkhand, eastern Uttar Pradesh and Nepal for their children's long life, tied to the story of Jimutavahana."],
  ['weekday-vrats', 'Weekday Vrats', 'A Deity for Every Day', 'vrat', 'sun', 'royal', "The custom of fasting on a deity's own weekday: Monday for Shiva, Tuesday for Hanuman, Thursday for Vishnu and Brihaspati, Friday for the goddess, Saturday for Shani."],
  ['mandala-vratam', 'Mandala Vratam', 'Forty-One Days for Ayyappa', 'vrat', 'mountain', 'forest', "The forty-one days of austerity kept by Sabarimala pilgrims — black or blue clothes, a bead mala, celibacy, bare feet and simple food — before the climb to Ayyappa."],
  ['chaturmas', 'Chaturmas', 'The Four Holy Months', 'vrat', 'serpent', 'ocean', "The four monsoon months from Devshayani Ekadashi in Ashadha to Prabodhini Ekadashi in Kartik, when Vishnu is said to sleep, vows are kept and weddings are not held."],

  // — Homas: worship through fire —
  ['ganapati-homa', 'Ganapati Homa', 'Fire for a Good Beginning', 'homa', 'elephant', 'flame', "The fire ritual to Ganesha performed, usually at dawn, before new ventures and house-warmings; in Kerala its offering is the ashtadravya, a mixture of eight ingredients."],
  ['mahamrityunjaya-homa', 'Mahamrityunjaya Homa', 'The Fire of Long Life', 'homa', 'trident', 'dusk', "The fire ritual to Shiva as conqueror of death, with oblations offered to the Mahamrityunjaya mantra, performed for recovery from illness and on birthdays."],
  ['chandi-homa', 'Chandi Homa', 'Fire of the Seven Hundred Verses', 'homa', 'sword', 'flame', "The fire ritual to the goddess in which the 700 verses of the Durga Saptashati, from the Markandeya Purana, are recited with an oblation for each."],
  ['sudarshana-homa', 'Sudarshana Homa', 'The Fire of the Discus', 'homa', 'chakra', 'royal', "The fire ritual invoking Sudarshana, the personified discus of Vishnu, performed for protection from enemies, illness and ill fortune."],
  ['ayush-homa', 'Ayush Homa', 'The First-Birthday Fire', 'homa', 'fire', 'dawn', "The fire ritual for long life, addressed to Ayur Devata, traditionally performed on a child's first birthday as reckoned by the birth star."],
  ['agnihotra', 'Agnihotra', 'The Dawn and Dusk Offering', 'homa', 'fire', 'dawn', "The simple Vedic offering of milk into the sacred fire, made every day at sunrise and sunset by a householder who maintains the consecrated fires."],
  ['athirathram', 'Athirathram', 'The Twelve-Day Fire Sacrifice', 'homa', 'garuda', 'flame', "The great Vedic fire ritual of Kerala's Nambudiri Brahmins, lasting twelve days around a brick altar shaped like a bird; a 1975 performance at Panjal was famously documented."],

  // — Samskaras: the rites of passage —
  ['sixteen-samskaras', 'The Sixteen Samskaras', 'Rites From Womb to Pyre', 'samskara', 'chakra', 'royal', "The shodasha samskaras, the sixteen rites of passage that mark a Hindu life from conception to cremation, described in the Grihya Sutras."],
  ['seemantham', 'Seemantham', 'Blessing the Mother-to-Be', 'samskara', 'lotus', 'dawn', "The prenatal rite of simantonnayana, the 'parting of the hair', held in the later months of pregnancy; today's godh bharai and the Tamil valaikappu bangle ceremony continue it."],
  ['namakarana', 'Namakarana', 'The Naming Ceremony', 'samskara', 'star', 'dawn', "The naming of a baby, traditionally on the eleventh or twelfth day after birth, the name often chosen by the syllable of the birth star and whispered in the child's ear."],
  ['annaprashana', 'Annaprashana', 'The First Taste of Rice', 'samskara', 'bowl', 'dawn', "The baby's first solid food, usually sweet rice or kheer, given at around six months; called mukhe bhaat in Bengal and choroonu in Kerala."],
  ['mundan', 'Mundan', 'The First Haircut', 'samskara', 'river', 'ocean', "The chudakarana, a child's first shaving of the head, usually in the first or third year, often done at a pilgrimage place with the hair offered to the deity."],
  ['vidyarambham', 'Vidyarambham', 'The First Letters', 'samskara', 'scroll', 'royal', "The initiation into learning, in which a child traces the first letters in rice or sand; in Kerala it is held on Vijayadashami and called Ezhuthiniruthu."],
  ['upanayana', 'Upanayana', 'The Sacred Thread Ceremony', 'samskara', 'sun', 'flame', "The initiation in which a boy receives the sacred thread and is taught the Gayatri mantra, becoming 'twice-born' and beginning his life as a student."],
  ['vivaha', 'Vivaha', 'The Hindu Wedding', 'samskara', 'fire', 'flame', "The marriage samskara, performed with the sacred fire as witness, with rites such as the exchange of garlands, panigrahana (taking the hand) and the seven steps."],
  ['kanyadaan', 'Kanyadaan', 'Giving Away the Bride', 'samskara', 'lotus', 'royal', "The wedding rite in which the bride's father places her hand in the groom's and entrusts her to him, counted among the greatest of all gifts."],
  ['saptapadi', 'Saptapadi', 'The Seven Steps', 'samskara', 'fire', 'dawn', "The seven steps taken together by bride and groom, each with a vow; under the Hindu Marriage Act of 1955 a marriage that includes the rite is complete and binding at the seventh step."],
  ['mangalsutra', 'Mangalsutra', 'The Auspicious Thread', 'samskara', 'star', 'royal', "The necklace the groom ties round the bride's neck, typically of black beads and gold; the South Indian thali or mangalyam is tied with three knots."],
  ['haldi-ceremony', 'Haldi Ceremony', 'The Golden Glow', 'samskara', 'sun', 'dawn', "The pre-wedding rite in which turmeric paste is smeared on the bride and groom to purify and beautify them; called gaye holud in Bengal and pithi in Gujarat."],
  ['shashtiabdapurti', 'Shashtiabdapurti', 'The Sixtieth-Birthday Rite', 'samskara', 'crown', 'dusk', "The rite marking the completion of sixty years, when the sixty-year cycle of named years comes back to that of one's birth; the couple often renew their marriage vows."],
  ['shraddha', 'Shraddha', 'Offerings to the Ancestors', 'samskara', 'river', 'dusk', "The rites for departed ancestors, with offerings of rice balls called pinda and of water with sesame (tarpana), kept especially in the dark fortnight called Pitru Paksha."],

  // — Yatras: festivals on the move —
  ['kanwar-yatra', 'Kanwar Yatra', 'Carrying the Ganga to Shiva', 'yatra', 'river', 'flame', "The Shravana pilgrimage in which saffron-clad kanwariyas carry Ganga water on shoulder poles from places such as Haridwar, Gaumukh and Sultanganj to pour on a Shiva linga."],
  ['kumbh-mela-snan', 'Kumbh Mela', 'The Greatest Gathering', 'yatra', 'vessel', 'ocean', "The vast bathing festival held in rotation at Prayagraj, Haridwar, Ujjain and Nashik, where drops of the nectar of immortality are said to have fallen; a full Kumbh comes every twelve years."],
  ['puri-rath-yatra', 'Rath Yatra', 'The Chariots of Puri', 'yatra', 'chariot', 'flame', "The festival of Puri in which Jagannath, Balabhadra and Subhadra ride three giant wooden chariots, built anew each year, to the Gundicha temple."],
  ['pandharpur-wari', 'Pandharpur Wari', 'The Walk to Vithoba', 'yatra', 'flute', 'dawn', "Maharashtra's centuries-old foot pilgrimage, in which Warkaris walk for about three weeks with the palkhis of Dnyaneshwar and Tukaram to reach Pandharpur on Ashadhi Ekadashi."],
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
  JSON.stringify({ category: 'poojas', name: 'Poojas & Vrats', questionsPerCard: 30, types: TYPES, cards }, null, 2) + '\n',
)
const by = {}
for (const c of cards) by[c.type] = (by[c.type] || 0) + 1
console.log(`Wrote ${cards.length} Poojas & Vrats cards →`, JSON.stringify(by))
