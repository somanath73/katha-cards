// Seeds public/data/pooja-vidhi/cards.json — the 100-card "Pooja Process" deck
// (deck id pooja-vidhi; it was first published under the name "Pooja Vidhi"):
// the steps, materials, mantras and ideas of Hindu worship
// (cards only; questions are compiled separately by build-questions.mjs).
// Run: node scripts/seed-pooja-vidhi.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/data/pooja-vidhi')

// This deck files its cards by what they are in a pooja instead of the default
// character/event/… vocabulary: the key is printed on the card, the label names
// the filter chip.
const TYPES = {
  step: 'Steps',
  item: 'Samagri',
  mantra: 'Mantras',
  concept: 'Concepts',
}

// [id, title, subtitle, type, emblem, palette, description]
const C = [
  // — The steps of a pooja, in order —
  ['sankalpa', 'Sankalpa', 'The Vow That Begins It', 'step', 'scroll', 'dawn', "The solemn statement of intent that opens a pooja: the worshipper names the time, the place, their gotra and name, and the purpose of the rite, often holding water, rice and flowers in the right hand."],
  ['achamana', 'Achamana', 'Three Sips of Purity', 'step', 'vessel', 'ocean', "The purifying rite of sipping water three times from the right palm while reciting three names of Vishnu — Keshava, Narayana and Madhava — done before worship begins."],
  ['pranayama', 'Pranayama', 'Stilling the Breath', 'step', 'moon', 'dusk', "The regulated breathing done before worship or japa to steady the mind, in three phases: puraka (breathing in), kumbhaka (holding) and rechaka (breathing out)."],
  ['vighneshwara-pooja', 'Ganesha First', 'Vighneshwara Pooja', 'step', 'elephant', 'flame', "The short worship of Ganesha, remover of obstacles, that opens almost every Hindu rite; in the south he is often invoked in a small cone of turmeric paste."],
  ['dhyana-avahana', 'Dhyana & Avahana', 'Calling the Deity', 'step', 'eye', 'royal', "The opening services of a full pooja: meditating on the deity's form (dhyana) and then inviting the divine presence into the image, pot or picture (avahana)."],
  ['asana-padya-arghya', 'Asana, Padya, Arghya', 'Welcoming the Guest', 'step', 'throne', 'royal', "The services of hospitality offered to the deity as to an honoured guest: a seat (asana), water to wash the feet (padya) and water for the hands (arghya)."],
  ['abhisheka', 'Abhisheka', 'The Sacred Bath', 'step', 'river', 'ocean', "The ceremonial bathing of a deity with water, milk, curd, honey, ghee and other liquids while mantras are chanted; the Shiva linga is especially honoured this way."],
  ['vastra-alankara', 'Vastra & Alankara', 'Robes and Adornment', 'step', 'crown', 'royal', "The offering of fresh clothes (vastra), the sacred thread and ornaments to the deity after the bath, followed by decoration with flowers and jewels (alankara)."],
  ['gandha', 'Gandha', 'The Offering of Sandal Paste', 'step', 'tree', 'forest', "The offering of fragrant sandalwood paste (chandana) to the deity; in the five-fold pooja it stands for the element earth."],
  ['pushpa', 'Pushpa', 'The Offering of Flowers', 'step', 'lotus', 'dawn', "The offering of fresh flowers and petals to the deity; in the five-fold pooja flowers stand for the element ether, or akasha."],
  ['dhupa', 'Dhupa', 'The Offering of Incense', 'step', 'fire', 'dusk', "The waving of fragrant smoke before the deity — from incense sticks, or from resins such as sambrani and guggul on live coals; it stands for the element air."],
  ['deepa', 'Deepa', 'Showing the Lamp', 'step', 'lamp', 'flame', "The showing of a lit ghee or oil lamp to the deity, one of the five core offerings of a pooja; it stands for the element fire."],
  ['naivedya', 'Naivedya', 'Food for the Gods', 'step', 'bowl', 'dawn', "The offering of freshly cooked food, fruit or sweets to the deity, never tasted beforehand; once offered it returns to the worshippers as prasada."],
  ['tambula', 'Tambula', 'Betel Leaf and Nut', 'step', 'leaf', 'forest', "The offering of betel leaves and areca nut made after the food offering, as one would to a guest after a meal."],
  ['aarti', 'Aarti', 'The Circling Flame', 'step', 'lamp', 'flame', "The waving of lit lamps or burning camphor in clockwise circles before the deity while a hymn is sung, after which devotees pass their hands over the flame."],
  ['pradakshina', 'Pradakshina', 'Walking Round the Sacred', 'step', 'chakra', 'ocean', "Walking clockwise around a deity, shrine or sacred tree so that it stays always on one's right; also called parikrama."],
  ['namaskara', 'Namaskara', 'The Bow of Surrender', 'step', 'star', 'dusk', "The bow that closes worship; in sashtanga ('eight-limbed') namaskara the worshipper lies flat on the ground, while women traditionally perform the five-limbed panchanga form."],
  ['mantra-pushpanjali', 'Mantra Pushpanjali', 'Flowers and Forgiveness', 'step', 'lotus', 'royal', "The closing prayers of a pooja: a final handful of flowers offered with Vedic verses, followed by kshama prarthana, a prayer asking pardon for any mistakes in the worship."],
  ['visarjana', 'Visarjana', 'The Farewell', 'step', 'river', 'ocean', "The respectful send-off that ends a pooja, releasing the deity invoked into a temporary image; clay images of Ganesha and Durga are then immersed in water."],
  ['archana', 'Archana', 'A Name With Every Flower', 'step', 'lotus', 'flame', "Worship by reciting the deity's names — typically the 108 of an ashtottara shatanamavali — offering a flower, a tulsi leaf or a pinch of kumkum with each name."],
  ['prana-pratishtha', 'Prana Pratishtha', 'Breathing Life Into the Image', 'step', 'eye', 'dawn', "The consecration rite that establishes the divine presence in a new image; it includes netronmilana, the ceremonial opening of the image's eyes."],
  ['ahuti-purnahuti', 'Ahuti & Purnahuti', 'Offerings Into the Fire', 'step', 'fire', 'flame', "The oblations of a fire ritual: each ahuti of ghee or grain is offered into the flames with the word 'svaha', and the purnahuti is the full, final offering that concludes the homa."],
  ['japa', 'Japa', 'The Repeated Name', 'step', 'moon', 'dusk', "The meditative repetition of a mantra or divine name, counted on a mala; it may be spoken aloud (vachika), whispered (upamshu) or silent in the mind (manasika)."],

  // — Samagri: the things used in worship —
  ['kalasha', 'Kalasha', 'The Pot of Plenty', 'item', 'vessel', 'dawn', "A metal or clay pot filled with water, ringed with mango leaves and crowned with a coconut, set up at poojas as a seat for the deity and a sign of abundance."],
  ['coconut', 'Coconut', 'Shriphala, the Auspicious Fruit', 'item', 'tree', 'forest', "The 'shriphala' offered whole or broken at almost every rite; its three 'eyes' are popularly linked with three-eyed Shiva, and breaking it is read as the breaking of the ego."],
  ['toran', 'Toran', 'The Doorway Garland', 'item', 'leaf', 'forest', "The festoon of fresh mango leaves and marigolds strung across a doorway on auspicious days to welcome gods and guests; also called a bandhanwar."],
  ['akshata', 'Akshata', 'Unbroken Rice', 'item', 'bowl', 'dawn', "Whole, unbroken grains of raw rice, usually tinted with turmeric or kumkum, offered in worship and showered as a blessing; the word means 'unbroken'."],
  ['kumkum', 'Kumkum & Sindoor', 'The Red of Auspiciousness', 'item', 'sun', 'flame', "The red powder of worship, traditionally made from turmeric treated with slaked lime, offered to goddesses and worn on the forehead; sindoor is worn in the hair parting by married women."],
  ['haldi', 'Haldi', 'Sacred Turmeric', 'item', 'sun', 'dawn', "Turmeric, the golden root of auspiciousness: used as powder, paste and whole root in worship, to tint rice and threads, and to anoint the bride and groom before a wedding."],
  ['vibhuti', 'Vibhuti', 'The Sacred Ash', 'item', 'trident', 'dusk', "The sacred ash, also called bhasma, worn by devotees of Shiva, typically as three horizontal lines across the forehead known as the tripundra."],
  ['tilaka', 'Tilaka', 'The Mark on the Brow', 'item', 'eye', 'flame', "The mark worn on the forehead: Vaishnavas wear the vertical urdhva pundra and Shaivas the three horizontal lines of the tripundra, in sandal paste, kumkum, ash or sacred clay."],
  ['tulsi', 'Tulsi', 'The Holy Basil', 'item', 'leaf', 'forest', "The holy basil plant, revered as a goddess and dear to Vishnu and Krishna, grown in a courtyard planter called a Tulsi Vrindavan and offered in their worship."],
  ['bilva', 'Bilva', 'The Leaf Dear to Shiva', 'item', 'leaf', 'forest', "The three-lobed leaf of the bael tree (Aegle marmelos), the offering most beloved of Shiva, placed on the linga especially on Mondays and at Maha Shivaratri."],
  ['durva', 'Durva', 'The Grass of Ganesha', 'item', 'leaf', 'forest', "The tender blades of durva grass (Cynodon dactylon) offered to Ganesha, traditionally in bunches of twenty-one."],
  ['diya', 'Diya', 'The Lamp of Clay', 'item', 'lamp', 'flame', "The small oil or ghee lamp with a cotton wick, of clay or brass, lit before every act of worship and set out in rows at Diwali."],
  ['karpura', 'Karpura', 'Camphor', 'item', 'fire', 'dawn', "The white crystalline camphor burnt at the close of worship; it burns away leaving no residue, a symbol of the ego dissolving without trace."],
  ['ghanta', 'Ghanta', 'The Pooja Bell', 'item', 'bell', 'royal', "The handbell rung during worship and the larger bell struck on entering a temple; its sound is said to welcome the gods and drown out distracting noise."],
  ['shankha', 'Shankha', 'The Conch', 'item', 'conch', 'ocean', "The conch shell blown at the start of worship and used to pour sacred water; the rare right-turning dakshinavarti shankha is prized and linked with Lakshmi."],
  ['pooja-thali', 'Pooja Thali', 'The Vessels of Worship', 'item', 'vessel', 'royal', "The tray and small vessels of daily worship: the panchapatra cup and uddharani spoon for holy water, the lamp, bell and incense holder, and bowls of kumkum, rice and flowers."],
  ['ganga-jal', 'Ganga Jal', 'Water of the Ganga', 'item', 'river', 'ocean', "Water of the Ganga, carried home from places such as Haridwar, Gangotri and Varanasi and kept for years, sprinkled to purify people and places and given to the dying."],
  ['mauli', 'Mauli', 'The Sacred Wrist Thread', 'item', 'chakra', 'flame', "The red-and-yellow cotton thread, also called kalava, tied on the wrist at the start of a rite — by custom on the right wrist for men and the left for married women."],
  ['yajnopavita', 'Yajnopavita', 'The Sacred Thread', 'item', 'scroll', 'dawn', "The sacred thread of three strands worn over the left shoulder and across the chest, first received at the upanayana ceremony; called janeu in Hindi and poonal in Tamil."],
  ['rudraksha', 'Rudraksha', 'Tears of Shiva', 'item', 'trident', 'dusk', "The seeds of the Elaeocarpus tree, worn as beads by devotees of Shiva and said to have sprung from his tears; they are graded by their number of faces, or mukhis."],
  ['japa-mala', 'Japa Mala', 'The String of 108', 'item', 'chakra', 'dusk', "The rosary of 108 beads plus a larger 'meru' or guru bead, which the fingers never cross: on reaching it the chanter turns the mala and goes back."],
  ['yantra', 'Yantra', 'Geometry of the Divine', 'item', 'chakra', 'royal', "A sacred geometric diagram used as a focus of worship; the most famous, the Sri Yantra, is built of nine interlocking triangles around a central point, the bindu."],
  ['shaligrama', 'Shaligrama', 'The Stone of Vishnu', 'item', 'conch', 'ocean', "The black ammonite fossil stones from the Kali Gandaki river in Nepal, worshipped as natural, uncarved forms of Vishnu."],
  ['shiva-linga', 'Shiva Linga', 'The Sign of Shiva', 'item', 'trident', 'dusk', "The aniconic emblem of Shiva: a rounded upright set in a base called the yoni or pitha, whose spout carries off the water of the abhisheka, traditionally towards the north."],
  ['murti', 'Murti', 'The Sacred Image', 'item', 'temple', 'royal', "The consecrated image through which a deity is worshipped, made to the rules of the Shilpa Shastras in stone, wood or metal such as panchaloha, the five-metal alloy."],
  ['rangoli-kolam', 'Rangoli & Kolam', 'Art at the Threshold', 'item', 'star', 'dawn', "Patterns drawn on the ground at the doorway or before the altar: rangoli in coloured powders, kolam in rice flour in Tamil homes, alpana in rice paste in Bengal."],
  ['swastika', 'Swastika', 'The Mark of Well-Being', 'item', 'chakra', 'flame', "The ancient hooked cross drawn in kumkum or turmeric on doorways, pots and account books; its name comes from the Sanskrit 'svasti', meaning well-being."],
  ['havan-kund', 'Havan Kund', 'The Fire Altar', 'item', 'fire', 'flame', "The fire pit, of brick or copper, in which a homa is performed; the fire is fed with ghee, a herbal mixture called samagri and sticks of sacred wood known as samidha."],
  ['ghee', 'Ghee', 'The Golden Offering', 'item', 'cup', 'dawn', "Clarified butter, the chief fuel of sacred lamps and the principal oblation poured into the homa fire; by tradition ghee from cow's milk is preferred."],
  ['darbha', 'Darbha', 'The Purifying Grass', 'item', 'leaf', 'forest', "The sharp-bladed kusha grass used as a purifier in Vedic rites — spread as a seat, laid around the fire and twisted into the ring called a pavitra, worn on the ring finger."],
  ['panchamrita', 'Panchamrita', 'The Five Nectars', 'item', 'cup', 'dawn', "The 'five nectars' — milk, curd, ghee, honey and sugar — mixed to bathe the deity in abhisheka and then shared with the worshippers as prasada."],
  ['tirtha', 'Tirtha', 'The Holy Water', 'item', 'cup', 'ocean', "The sanctified water given out after worship, often scented with tulsi and camphor and sipped from the right palm; it is called charanamrita when it has washed the deity's feet."],
  ['prasada', 'Prasada', 'The Gift Returned', 'item', 'sweet', 'dawn', "Whatever has been offered to the deity and comes back as a blessing to be shared — food, flowers, ash or water; the word means grace or favour."],
  ['bhog', 'Bhog', 'The Feast of the Gods', 'item', 'bowl', 'royal', "The cooked meal offered to a deity, at its grandest in the Chhappan Bhog of fifty-six dishes for Krishna and the Mahaprasad of Puri's Jagannath temple."],
  ['navadhanya', 'Navadhanya', 'The Nine Grains', 'item', 'bowl', 'forest', "The nine grains and pulses offered in worship of the nine planets, each matched to a graha — wheat for the Sun, rice for the Moon, black sesame for Saturn."],
  ['nirmalya', 'Nirmalya', "Yesterday's Offerings", 'item', 'lotus', 'dusk', "The flowers, leaves and garlands already offered to a deity; removed before fresh worship, they are treated as sacred and returned to a river, a tree or the soil."],
  ['padma', 'Padma', 'The Sacred Lotus', 'item', 'lotus', 'dawn', "The lotus, seat of Lakshmi and Brahma and India's national flower, prized in worship as a sign of purity because it rises unstained from muddy water."],
  ['famous-prasadams', 'Famous Prasadams', 'A Taste of the Temples', 'item', 'sweet', 'flame', "The offerings that have become bywords for their temples: Tirupati's laddu, Palani's panchamirtham, Sabarimala's aravana payasam and Ambalapuzha's pal payasam."],

  // — Mantras, hymns and aartis —
  ['om', 'Om', 'The Primal Sound', 'mantra', 'sun', 'dawn', "The sacred syllable, also called pranava, that opens most mantras; the Mandukya Upanishad analyses it as the three sounds A, U and M, followed by silence."],
  ['gayatri-mantra', 'Gayatri Mantra', 'Mother of the Vedas', 'mantra', 'sun', 'flame', "The verse to the solar deity Savitr from the Rigveda (3.62.10), revealed to the sage Vishvamitra; composed in the Gayatri metre of 24 syllables and chanted at dawn and dusk."],
  ['mahamrityunjaya-mantra', 'Mahamrityunjaya Mantra', 'The Death-Conquering Verse', 'mantra', 'trident', 'dusk', "The Rigvedic verse (7.59.12) to Tryambaka, the three-eyed Shiva, attributed to the sage Vasishtha and chanted for health, long life and freedom from the fear of death."],
  ['shanti-mantra', 'Shanti Mantras', 'Peace, Peace, Peace', 'mantra', 'moon', 'ocean', "The peace invocations of the Upanishads, such as 'Om sahana vavatu' and 'Om purnamadah purnamidam', each ending with the word shanti said three times."],
  ['vakratunda-mahakaya', 'Vakratunda Mahakaya', 'The Prayer Before Beginning', 'mantra', 'elephant', 'flame', "The popular verse to Ganesha recited before starting any work, praising the god of the curved trunk and mighty body who shines like ten million suns."],
  ['om-jai-jagdish-hare', 'Om Jai Jagdish Hare', 'The Best-Known Aarti', 'mantra', 'lamp', 'dawn', "The Hindi aarti sung in homes and temples across North India, composed around 1870 by the Punjabi scholar Shardha Ram Phillauri."],
  ['sahasranama', 'Sahasranama', 'A Thousand Names', 'mantra', 'scroll', 'royal', "Hymns that praise a deity through a thousand names: the Vishnu Sahasranama is spoken by Bhishma in the Mahabharata, the Lalita Sahasranama comes from the Brahmanda Purana."],
  ['bija-mantras', 'Bija Mantras', 'The Seed Syllables', 'mantra', 'star', 'dusk', "The single-syllable 'seed' sounds held to carry a deity's power, such as Shrim for Lakshmi, Aim for Saraswati and Gam for Ganesha."],
  ['hanuman-chalisa', 'Hanuman Chalisa', 'Forty Verses to Hanuman', 'mantra', 'mace', 'flame', "The forty-verse hymn in Awadhi to Hanuman, composed by the 16th-century poet-saint Tulsidas and recited especially on Tuesdays and Saturdays."],
  ['sri-rudram', 'Sri Rudram', 'Namakam and Chamakam', 'mantra', 'trident', 'ocean', "The Vedic hymn to Rudra from the Krishna Yajurveda, in two parts called Namakam and Chamakam, chanted during the abhisheka of Shiva."],
  ['vedic-suktas', 'Purusha & Sri Sukta', 'Two Hymns of Temple Worship', 'mantra', 'scroll', 'dawn', "Two Vedic hymns central to worship: the Purusha Sukta (Rigveda 10.90), on the cosmic being, and the Sri Sukta, in praise of Lakshmi."],
  ['om-namah-shivaya', 'Om Namah Shivaya', 'The Five-Syllable Mantra', 'mantra', 'trident', 'dusk', "The best-known mantra of Shiva; without the opening Om its five syllables — na, mah, shi, va, ya — give it the name Panchakshara."],

  // — Concepts and customs —
  ['shodashopachara', 'Shodashopachara', 'The Sixteen Services', 'concept', 'throne', 'royal', "The full form of pooja, in which the deity is honoured like a royal guest with sixteen services running from invocation and a seat to the lamp, food and farewell."],
  ['panchopachara', 'Panchopachara', 'The Five Offerings', 'concept', 'lotus', 'dawn', "The short daily pooja of five offerings — sandal paste, flowers, incense, lamp and food — each matched to one of the five elements."],
  ['manasa-pooja', 'Manasa Pooja', 'Worship in the Mind', 'concept', 'eye', 'dusk', "Worship performed entirely in the imagination, with every offering visualised rather than physical; Adi Shankaracharya's Shiva Manasa Pooja is its best-known hymn."],
  ['dakshina-dana', 'Dakshina & Dana', 'The Gift That Completes', 'concept', 'vessel', 'flame', "Dakshina is the offering given to the priest or teacher to complete a rite; dana is charitable giving — of food, cows, land or learning — praised as a householder's duty."],
  ['agni-deva', 'Agni', 'The Divine Messenger', 'concept', 'fire', 'flame', "The god of fire, who carries offerings from humans to the gods and witnesses the wedding vows; his consort is Svaha, the word spoken with every oblation."],
  ['mudras', 'Mudras', 'Gestures of Worship', 'concept', 'star', 'royal', "The symbolic hand gestures used in worship and seen on images of the gods, from the joined palms of anjali to abhaya, the raised hand that grants fearlessness."],
  ['bhajan-kirtan', 'Bhajan & Kirtan', 'Worship in Song', 'concept', 'flute', 'dawn', "Devotional singing: the bhajan is a hymn of praise, while kirtan is call-and-response chanting led by a singer, spread by saints such as Chaitanya Mahaprabhu."],
  ['muhurta', 'Muhurta', 'The Auspicious Moment', 'concept', 'sun', 'dawn', "The auspicious time chosen for a rite; as a unit a muhurta is 48 minutes, one-thirtieth of a day, and the Brahma Muhurta before sunrise is prized for prayer."],
  ['panchanga', 'Panchanga', 'The Five-Limbed Almanac', 'concept', 'scroll', 'royal', "The Hindu almanac, named for its five 'limbs' — tithi, vara, nakshatra, yoga and karana — consulted to fix festival dates and auspicious times."],
  ['tithi', 'Tithi', 'The Lunar Day', 'concept', 'moon', 'ocean', "The lunar day: fifteen in the waxing fortnight (shukla paksha) and fifteen in the waning (krishna paksha), ending in purnima, the full moon, or amavasya, the new moon."],
  ['rahu-kala', 'Rahu Kala', 'The Hour to Avoid', 'concept', 'serpent', 'dusk', "A period of about ninety minutes each day, ruled by the shadow planet Rahu, that many — especially in South India — avoid for starting anything new; its timing changes with the weekday."],
  ['pooja-room', 'The Pooja Room', 'The Shrine at Home', 'concept', 'temple', 'dawn', "The household shrine; Vastu tradition places it in the north-east corner, called Ishanya, with the worshipper ideally facing east or north."],
  ['gotra', 'Gotra', 'The Lineage Named in Worship', 'concept', 'tree', 'forest', "The clan lineage traced to an ancient sage, such as Bharadvaja or Kashyapa, recited in the sankalpa of a rite; marriage within the same gotra is traditionally avoided."],
  ['purohit-yajamana', 'Purohit & Yajamana', 'Priest and Patron', 'concept', 'scroll', 'flame', "The two roles in a rite: the purohit is the priest who conducts it, the yajamana the householder on whose behalf it is done and to whom its merit goes."],
  ['upavasa', 'Upavasa', 'The Sacred Fast', 'concept', 'moon', 'dusk', "Fasting as a religious observance, from going without any food or water (nirjala) to a diet of fruit and milk (phalahar); the word literally means 'staying near'."],
  ['darshan', 'Darshan', 'Seeing and Being Seen', 'concept', 'eye', 'royal', "The heart of temple-going: beholding the deity and being seen in return; the word means 'sight' and is also used for meeting a saint or teacher."],
  ['temple-parts', 'Parts of a Temple', 'From Gateway to Sanctum', 'concept', 'temple', 'flame', "The plan of a Hindu temple: the garbhagriha or 'womb chamber' holding the deity, the tower above it, the pillared mandapa hall, the flagstaff and, in the south, the gopuram gateway."],
  ['agamas', 'Agamas', 'The Manuals of Worship', 'concept', 'scroll', 'ocean', "The scriptures that lay down temple building, image-making and ritual: the Shaiva Agamas for Shiva temples, the Pancharatra and Vaikhanasa texts for Vishnu temples."],
  ['number-108', 'The Number 108', 'The Sacred Count', 'concept', 'chakra', 'royal', "The number that recurs through Hindu worship: 108 beads on a mala, 108 names in an ashtottara, the 108 Divya Desams of Vishnu and the 108 Upanishads of the Muktika canon."],
  ['vrat-katha', 'Vrat Katha', 'The Story That Seals the Vow', 'concept', 'scroll', 'dawn', "The story read aloud or heard to complete a fast or pooja, telling how the observance began and what it grants, as in the Satyanarayan Katha."],
  ['sattvic-food', 'Sattvic Food', 'The Diet of Worship', 'concept', 'leaf', 'forest', "The pure vegetarian diet thought fit for offering and for fasting days, which avoids meat, eggs, onion and garlic; the Gita classes food as sattvic, rajasic or tamasic."],
  ['panchayatana-pooja', 'Panchayatana Pooja', 'Five Deities, One Worship', 'concept', 'star', 'flame', "The Smarta form of worship credited to Adi Shankaracharya, honouring five deities together — Ganesha, Surya, Vishnu, Shiva and Devi — with the chosen one at the centre."],
  ['atithi-devo-bhava', 'Atithi Devo Bhava', 'The Guest Is God', 'concept', 'palace', 'dawn', "The teaching of the Taittiriya Upanishad to treat the guest as divine; pooja itself follows this model, receiving the deity as an honoured guest."],
  ['navadha-bhakti', 'Navadha Bhakti', 'Nine Ways of Devotion', 'concept', 'flute', 'royal', "The nine forms of devotion taught by Prahlada in the Bhagavata Purana, from hearing and singing of the Lord to worship (archana), friendship and total self-surrender."],
  ['homa', 'Homa', 'Worship Through Fire', 'concept', 'fire', 'flame', "The fire ritual, also called havan or yajna, in which offerings are placed in a consecrated fire with mantras, each ending in 'svaha'."],
  ['utsava-murti', 'Utsava Murti', 'The God Who Goes Out', 'concept', 'chariot', 'dawn', "The portable festival image of a temple, usually of bronze, carried in procession on palanquins, vahanas and chariots, while the fixed mula murti stays in the sanctum."],
  ['pancha-mahayajna', 'Pancha Mahayajna', 'Five Daily Duties', 'concept', 'fire', 'forest', "The five 'great sacrifices' a householder owes each day: to the gods, to the ancestors, to all living creatures, to fellow humans as guests, and to the sages through study."],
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
  JSON.stringify({ category: 'pooja-vidhi', name: 'Pooja Process', questionsPerCard: 30, types: TYPES, cards }, null, 2) + '\n',
)
const by = {}
for (const c of cards) by[c.type] = (by[c.type] || 0) + 1
console.log(`Wrote ${cards.length} Pooja Process cards →`, JSON.stringify(by))
