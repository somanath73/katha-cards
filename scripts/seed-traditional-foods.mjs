// Seeds public/data/traditional-foods/cards.json — the 100-card "Traditional
// Foods" deck: signature dishes of every state of India, plus Delhi, Jammu &
// Kashmir and Ladakh (cards only; questions are compiled separately by
// build-questions.mjs). Each subtitle names the dish's state so that the deck's
// search box finds a state's dishes.
// Run: node scripts/seed-traditional-foods.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/data/traditional-foods')

// This deck files its cards by course instead of the default
// character/event/… vocabulary: the key is printed on the card, the label names
// the filter chip.
const TYPES = {
  main: 'Mains',
  bread: 'Breads',
  snack: 'Snacks',
  sweet: 'Sweets',
  drink: 'Drinks',
}

// [id, title, subtitle, type, emblem, palette, description]
const C = [
  // — Jammu & Kashmir, Ladakh —
  ['rogan-josh', 'Rogan Josh', "Kashmir's Crimson Curry", 'main', 'bowl', 'flame', "The aromatic lamb curry of Kashmir, a centrepiece of the wazwan feast, whose deep red comes from mild Kashmiri chillies and, traditionally, the root called ratan jot."],
  ['wazwan', 'Wazwan', 'The Royal Feast of Kashmir', 'main', 'crown', 'royal', "Kashmir's ceremonial multi-course feast, said to run to thirty-six dishes, cooked by master chefs called wazas and eaten from a shared platter, the trami; it ends with gushtaba."],
  ['kahwa', 'Kahwa', "Kashmir's Saffron Tea", 'drink', 'cup', 'dawn', "The green tea of Kashmir brewed with saffron, cardamom and cinnamon, served with slivered almonds and traditionally made in a samovar."],
  ['skyu', 'Skyu', "Ladakh's Winter Stew", 'main', 'mountain', 'ocean', "A hearty Ladakhi stew of thumb-pressed pieces of wheat dough simmered with root vegetables, made to warm the body in the high-altitude cold."],
  ['butter-tea', 'Butter Tea', "Ladakh's Gur Gur Cha", 'drink', 'cup', 'dusk', "The salted tea of Ladakh, churned with butter in a tall wooden cylinder and known locally as gur gur cha, after the sound of the churning."],

  // — Himachal Pradesh & Uttarakhand —
  ['himachali-dham', 'Dham', "Himachal's Festive Feast", 'main', 'leaf', 'forest', "The festive midday meal of Himachal Pradesh, cooked by hereditary Brahmin cooks called botis and served on leaf plates to guests seated on the floor, with rice, dals and the yoghurt-based madra."],
  ['siddu', 'Siddu', "Himachal's Steamed Bread", 'bread', 'mountain', 'dawn', "A steamed, yeast-leavened wheat bread from the hills of Himachal Pradesh, stuffed with fillings such as poppy seeds or walnuts and eaten hot with ghee."],
  ['kafuli', 'Kafuli', "Uttarakhand's Green Curry", 'main', 'leaf', 'forest', "A thick green dish of Uttarakhand made from spinach and fenugreek leaves, thickened with rice or wheat paste and traditionally cooked in an iron kadhai."],
  ['bal-mithai', 'Bal Mithai', "Uttarakhand's Almora Fudge", 'sweet', 'sweet', 'dusk', "The fudge of roasted khoya from Almora in Uttarakhand, chocolate-brown in colour and coated with tiny white sugar balls."],

  // — Punjab, Haryana & Delhi —
  ['sarson-da-saag', 'Sarson da Saag', "Punjab's Winter Classic", 'main', 'leaf', 'forest', "Punjab's winter dish of slow-cooked mustard greens, eaten with makki di roti — a flatbread of maize flour — and a knob of white butter."],
  ['amritsari-kulcha', 'Amritsari Kulcha', "Punjab's Stuffed Tandoor Bread", 'bread', 'fire', 'flame', "The crisp, flaky stuffed flatbread of Amritsar, baked in a tandoor, brushed with butter and served with chole and a tangy onion chutney."],
  ['lassi', 'Lassi', "Punjab's Churned Yoghurt Drink", 'drink', 'cup', 'dawn', "The churned yoghurt drink of Punjab, served sweet or salted, traditionally in a tall glass or clay cup and often topped with a layer of malai."],
  ['bajra-khichdi', 'Bajra Khichdi', "Haryana's Millet Comfort", 'main', 'bowl', 'dawn', "A rustic winter porridge of Haryana made from pounded pearl millet and lentils, slow-cooked and eaten with ghee, lassi or jaggery."],
  ['butter-chicken', 'Butter Chicken', "Delhi's Gift to the World", 'main', 'bowl', 'flame', "Tandoori chicken in a silky tomato, butter and cream gravy, created at the Moti Mahal restaurant in Daryaganj, Delhi, in the years after Partition; also called murgh makhani."],
  ['chole-bhature', 'Chole Bhature', "Delhi's Favourite Breakfast", 'main', 'bowl', 'dawn', "Spiced chickpeas served with bhature — puffed, deep-fried bread of leavened maida — a Punjabi dish that became the signature breakfast of Delhi."],
  ['paranthe-wali-gali', 'Paranthe Wali Gali', "Old Delhi's Lane of Paranthas", 'bread', 'fire', 'flame', "The narrow lane off Chandni Chowk in Old Delhi, famous since the 1870s for shops selling stuffed paranthas fried in ghee, with fillings from potato to rabri."],
  ['daulat-ki-chaat', 'Daulat ki Chaat', "Old Delhi's Winter Cloud", 'sweet', 'sweet', 'dawn', "A feather-light sweet of whipped milk foam topped with saffron, khoya and nuts, sold in Old Delhi only in winter; Varanasi's malaiyo and Lucknow's makkhan malai are its cousins."],

  // — Uttar Pradesh —
  ['galouti-kebab', 'Galouti Kebab', "Uttar Pradesh's Melting Kebab", 'main', 'fire', 'royal', "The melt-in-the-mouth minced-meat kebab of Lucknow, by legend created for an ageing nawab who had lost his teeth; its name means 'soft' or 'melting'."],
  ['awadhi-biryani', 'Awadhi Biryani', "Uttar Pradesh's Dum-Cooked Rice", 'main', 'palace', 'royal', "The fragrant, delicately spiced biryani of Lucknow, in which partly cooked meat and rice are layered and finished in a sealed pot by the slow 'dum pukht' method."],
  ['agra-petha', 'Agra Petha', "Uttar Pradesh's Ash-Gourd Sweet", 'sweet', 'sweet', 'dawn', "The soft, translucent candy of Agra, made by soaking pieces of ash gourd in lime water and cooking them in sugar syrup."],
  ['mathura-peda', 'Mathura Peda', "Uttar Pradesh's Temple Sweet", 'sweet', 'sweet', 'flame', "The caramel-brown sweet of Mathura, made from slowly roasted khoya and sugar and rolled in powdered sugar; offered to Krishna, above all at Janmashtami."],
  ['banarasi-paan', 'Banarasi Paan', "Uttar Pradesh's Famous Betel", 'snack', 'leaf', 'forest', "The betel-leaf preparation of Varanasi, folded around areca nut, slaked lime, catechu and sweet fillings such as gulkand, and eaten after a meal."],
  ['thandai', 'Thandai', "Uttar Pradesh's Festival Cooler", 'drink', 'cup', 'dawn', "A chilled milk drink flavoured with a paste of almonds, fennel, melon seeds, pepper, cardamom, rose and saffron, tied to Holi and Maha Shivaratri and famous in Varanasi and Mathura."],

  // — Rajasthan —
  ['dal-baati-churma', 'Dal Baati Churma', "Rajasthan's Signature Trio", 'main', 'fire', 'flame', "Rajasthan's signature meal: hard wheat balls (baati) baked over embers and dunked in ghee, eaten with a mixed-lentil dal and churma, a sweet of crushed baati."],
  ['laal-maas', 'Laal Maas', "Rajasthan's Fiery Red Curry", 'main', 'bowl', 'flame', "The fiery red mutton curry of Rajasthan, coloured and heated by Mathania chillies from the Jodhpur region; said to have begun as a dish of royal hunting parties."],
  ['ker-sangri', 'Ker Sangri', "Rajasthan's Desert Dish", 'main', 'tree', 'dusk', "A tangy dry dish of the Thar desert made from ker, a wild berry, and sangri, the dried bean pods of the khejri tree, cooked in oil with spices."],
  ['ghevar', 'Ghevar', "Rajasthan's Honeycomb Sweet", 'sweet', 'sweet', 'dawn', "A disc-shaped Rajasthani sweet with a lacy honeycomb texture, made by pouring thin batter into hot ghee and then soaking it in sugar syrup; a favourite of Teej and Raksha Bandhan."],
  ['pyaaz-kachori', 'Pyaaz Kachori', "Rajasthan's Onion Pastry", 'snack', 'sun', 'flame', "A flaky deep-fried pastry stuffed with spiced onions, a breakfast speciality of Jodhpur in Rajasthan, eaten with tamarind and mint chutneys."],

  // — Gujarat —
  ['dhokla', 'Dhokla', "Gujarat's Steamed Sponge", 'snack', 'sun', 'dawn', "The soft, spongy steamed cake of Gujarat, made from a fermented batter of rice and split chickpeas and finished with a tempering of mustard seeds; khaman is its gram-flour cousin."],
  ['thepla', 'Thepla', "Gujarat's Travelling Flatbread", 'bread', 'leaf', 'forest', "The thin spiced flatbread of Gujarat, made of wheat flour kneaded with fenugreek leaves and yoghurt; it keeps for days, which makes it the classic food for journeys."],
  ['undhiyu', 'Undhiyu', "Gujarat's Winter Pot", 'main', 'vessel', 'forest', "The mixed winter-vegetable dish of Surat in Gujarat, traditionally cooked upside down in sealed clay pots buried under a fire; its name comes from 'undhu', meaning upside down."],
  ['khandvi', 'Khandvi', "Gujarat's Silken Rolls", 'snack', 'sun', 'dawn', "Soft, bite-sized rolls of Gujarat made from a cooked batter of gram flour and buttermilk, spread thin, rolled up and topped with mustard seeds, coconut and coriander."],
  ['fafda-jalebi', 'Fafda Jalebi', "Gujarat's Dussehra Breakfast", 'snack', 'sweet', 'flame', "Gujarat's pairing of fafda, crisp strips of fried gram flour, with hot syrupy jalebi, eaten with papaya chutney and fried chillies — above all on Dussehra morning."],

  // — Maharashtra & Goa —
  ['vada-pav', 'Vada Pav', "Maharashtra's Street Burger", 'snack', 'fire', 'flame', "Mumbai's street snack of a spiced potato fritter tucked into a soft bread roll with dry garlic chutney; widely credited to Ashok Vaidya, who sold it outside Dadar station in 1966."],
  ['pav-bhaji', 'Pav Bhaji', "Maharashtra's Buttery Mash", 'snack', 'bowl', 'flame', "A buttery mash of mixed vegetables cooked on a large griddle and eaten with toasted bread rolls; a Mumbai street dish said to have begun as a quick meal for textile-mill workers."],
  ['misal-pav', 'Misal Pav', "Maharashtra's Fiery Breakfast", 'snack', 'bowl', 'flame', "A spicy Maharashtrian curry of sprouted moth beans topped with crunchy farsan, onion and lemon and eaten with bread rolls; Kolhapur, Pune and Nashik each have their own style."],
  ['puran-poli', 'Puran Poli', "Maharashtra's Festive Flatbread", 'sweet', 'sun', 'dawn', "A soft flatbread stuffed with a sweet filling of chana dal and jaggery, made in Maharashtra for Holi and Gudi Padwa; known as holige or obbattu in Karnataka."],
  ['ukadiche-modak', 'Ukadiche Modak', "Maharashtra's Gift to Ganesha", 'sweet', 'sweet', 'flame', "Steamed rice-flour dumplings filled with fresh coconut and jaggery and pleated to a peak; Ganesha's favourite sweet, offered to him on Ganesh Chaturthi, often twenty-one at a time."],
  ['goan-fish-curry', 'Goan Fish Curry', "Goa's Everyday Staple", 'main', 'river', 'ocean', "Goa's everyday staple of fish simmered in a coconut gravy soured with kokum or tamarind and eaten with rice — the pairing Goans call xitt kodi."],
  ['vindaloo', 'Vindaloo', "Goa's Portuguese Legacy", 'main', 'bowl', 'flame', "A tangy, fiery Goan curry, classically of pork, marinated in vinegar and garlic; its name comes from the Portuguese dish carne de vinha d'alhos."],
  ['bebinca', 'Bebinca', "Goa's Layered Pudding", 'sweet', 'sweet', 'dawn', "The many-layered Goan pudding of coconut milk, egg yolks, sugar, flour and ghee, baked patiently one layer at a time; a Christmas tradition."],

  // — Madhya Pradesh & Chhattisgarh —
  ['indori-poha', 'Indori Poha', "Madhya Pradesh's Morning Plate", 'snack', 'sun', 'dawn', "Indore's breakfast of steamed flattened rice, lightly sweet and sour, topped with sev, onion and the spice mix jeeravan, and often eaten with jalebi."],
  ['bhutte-ka-kees', 'Bhutte ka Kees', "Madhya Pradesh's Corn Treat", 'snack', 'sun', 'forest', "A street dish of Indore made of grated corn cooked slowly in milk with spices, finished with coconut, coriander and lemon; 'kees' means grated."],
  ['dal-bafla', 'Dal Bafla', "Madhya Pradesh's Malwa Meal", 'main', 'bowl', 'flame', "The Malwa cousin of dal baati: wheat-dough balls that are first boiled and then baked, soaked in ghee and eaten with dal."],
  ['fara', 'Fara', "Chhattisgarh's Steamed Dumplings", 'snack', 'leaf', 'forest', "Steamed dumplings of rice flour from Chhattisgarh, shaped by hand into small cylinders and tossed in a tempering of sesame, chillies and curry leaves."],
  ['bore-baasi', 'Bore Baasi', "Chhattisgarh's Cooling Rice", 'main', 'bowl', 'ocean', "Cooked rice soaked in water — overnight, for baasi — and eaten with salt, onion, chillies and pickle; the cooling summer meal of Chhattisgarh's farm workers."],

  // — Bihar & Jharkhand —
  ['litti-chokha', 'Litti Chokha', "Bihar's Fire-Roasted Favourite", 'main', 'fire', 'flame', "Bihar's signature dish: wheat-dough balls stuffed with spiced sattu and roasted over coals, eaten with chokha, a mash of roasted brinjal, tomato and potato."],
  ['thekua', 'Thekua', "Bihar's Chhath Offering", 'sweet', 'sweet', 'dawn', "A hard, crisp biscuit of wheat flour, jaggery and ghee, pressed in a carved wooden mould and deep-fried; the essential prasad of Bihar's Chhath Pooja."],
  ['silao-khaja', 'Silao Khaja', "Bihar's Layered Crisp", 'sweet', 'sweet', 'royal', "The crisp, many-layered wheat-flour sweet of Silao, a town near Nalanda in Bihar, fried and dipped in sugar syrup; it holds a GI tag."],
  ['sattu-sharbat', 'Sattu Sharbat', "Bihar's Summer Cooler", 'drink', 'cup', 'forest', "A summer drink of Bihar made by stirring sattu, the flour of roasted gram, into water with salt, lemon and roasted cumin — or with sugar for a sweet version."],
  ['dhuska', 'Dhuska', "Jharkhand's Fried Favourite", 'snack', 'sun', 'flame', "A deep-fried savoury bread of Jharkhand made from a ground batter of rice and chana dal, eaten hot with ghugni or a potato curry."],

  // — West Bengal & Odisha —
  ['mishti-doi', 'Mishti Doi', "Bengal's Sweet Curd", 'sweet', 'vessel', 'dawn', "Bengal's sweetened yoghurt, made by setting thickened milk with caramelised sugar or jaggery in unglazed earthen pots, which draw out water and firm it up."],
  ['sandesh', 'Sandesh', "Bengal's Chhena Sweet", 'sweet', 'sweet', 'dawn', "The delicate Bengali sweet of fresh chhena kneaded with sugar and pressed in moulds; in winter it is made with nolen gur, the new date-palm jaggery."],
  ['shorshe-ilish', 'Shorshe Ilish', "Bengal's Hilsa in Mustard", 'main', 'river', 'ocean', "Hilsa, the most prized fish of Bengal, cooked in a pungent paste of mustard seeds with green chillies and mustard oil, and eaten with plain rice."],
  ['kathi-roll', 'Kathi Roll', "West Bengal's Wrapped Kebab", 'snack', 'fire', 'flame', "Skewer-grilled kebab wrapped in a paratha, the street food born at the Nizam's restaurant in Kolkata; 'kathi' refers to the bamboo skewers on which the meat was grilled."],
  ['kolkata-biryani', 'Kolkata Biryani', "West Bengal's Biryani With Potato", 'main', 'palace', 'royal', "The mild, fragrant biryani of Kolkata, known for its whole potato and often a boiled egg; it descends from the Awadhi kitchens of Nawab Wajid Ali Shah, exiled to Metiabruz in 1856."],
  ['phuchka', 'Phuchka', "West Bengal's Pani Puri", 'snack', 'sun', 'flame', "Kolkata's version of pani puri: crisp hollow shells filled with spiced mashed potato and chickpeas and dunked in sharp tamarind water."],
  ['rasgulla', 'Rasgulla', 'Bengal and Odisha in Syrup', 'sweet', 'sweet', 'dawn', "The spongy ball of chhena cooked in light sugar syrup, claimed by both Bengal and Odisha; 'Banglar Rosogolla' received a GI tag in 2017 and 'Odisha Rasagola' in 2019."],
  ['chhena-poda', 'Chhena Poda', "Odisha's Baked Cheese Sweet", 'sweet', 'fire', 'dusk', "Odisha's 'burnt cheese': fresh chhena kneaded with sugar and baked for hours until the outside caramelises brown; it is traced to Nayagarh in the early 20th century."],
  ['dalma', 'Dalma', "Odisha's Dal With Vegetables", 'main', 'bowl', 'forest', "Odisha's comforting dish of lentils cooked together with vegetables such as raw banana, pumpkin and brinjal, tempered with whole spices and finished with coconut."],
  ['pakhala', 'Pakhala', "Odisha's Fermented Rice", 'main', 'bowl', 'ocean', "Cooked rice soaked and lightly fermented in water, the cooling summer staple of Odisha, eaten with fried fish, badi and greens; Pakhala Dibasa is marked on 20 March."],
  ['dahibara-aloodum', 'Dahibara Aloodum', "Odisha's Cuttack Street Classic", 'snack', 'bowl', 'flame', "The street food of Cuttack in Odisha: lentil dumplings soaked in thin spiced curd, served with a fiery potato curry and ghuguni and topped with sev and onion."],

  // — The Northeast —
  ['masor-tenga', 'Masor Tenga', "Assam's Sour Fish Curry", 'main', 'river', 'ocean', "Assam's light, tangy fish curry, soured with tomato, lemon or elephant apple and usually made with river fish such as rohu; a summer favourite eaten with rice."],
  ['khar', 'Khar', "Assam's Alkaline Starter", 'main', 'leaf', 'forest', "The dish that opens a traditional Assamese meal, cooked with an alkaline liquid filtered through the ashes of sun-dried banana peel, most often with raw papaya."],
  ['assam-tea', 'Assam Tea', "Assam's Malty Black Tea", 'drink', 'cup', 'forest', "The strong, malty black tea of the Brahmaputra valley, made from the large-leaved assamica variety of the tea plant, which grows wild in Assam."],
  ['thukpa', 'Thukpa', "Arunachal's Noodle Soup", 'main', 'mountain', 'ocean', "The warming noodle soup with vegetables or meat eaten across the eastern Himalaya; of Tibetan origin, it is a staple of the Monpa people of Tawang in Arunachal Pradesh."],
  ['momo', 'Momo', "Sikkim's Steamed Dumplings", 'snack', 'mountain', 'dawn', "Steamed dumplings of thin flour dough filled with minced meat or vegetables and eaten with a fiery tomato-chilli chutney; a Himalayan favourite at the heart of Sikkim's food."],
  ['sel-roti', 'Sel Roti', "Sikkim's Festive Rice Ring", 'bread', 'sun', 'flame', "A ring-shaped bread of rice-flour batter deep-fried until crisp outside and soft within, made by Nepali-speaking families of Sikkim and Darjeeling for Dashain and Tihar."],
  ['pork-with-bamboo-shoot', 'Pork with Bamboo Shoot', "Nagaland's Smoky Classic", 'main', 'fire', 'forest', "Nagaland's best-known dish: smoked pork cooked with fermented bamboo shoot and fiery local chillies, with little or no oil, and eaten with rice."],
  ['axone', 'Axone', "Nagaland's Fermented Soybean", 'main', 'leaf', 'dusk', "The pungent fermented soybean of Nagaland, also spelt akhuni and linked especially with the Sumi Nagas, used to flavour pork, fish and chutneys."],
  ['eromba', 'Eromba', "Manipur's Fiery Mash", 'main', 'bowl', 'flame', "A Manipuri dish of boiled vegetables mashed with chillies and ngari, the state's fermented fish, and garnished with herbs."],
  ['chak-hao-kheer', 'Chak-Hao Kheer', "Manipur's Black Rice Pudding", 'sweet', 'sweet', 'royal', "A purple pudding made from chak-hao, the aromatic black rice of Manipur, simmered with milk and sugar; the rice holds a GI tag."],
  ['jadoh', 'Jadoh', "Meghalaya's Khasi Rice Dish", 'main', 'bowl', 'forest', "The rice-and-meat dish of the Khasi people of Meghalaya, in which rice is cooked with pork, ginger, turmeric and black pepper."],
  ['mizo-bai', 'Bai', "Mizoram's Everyday Stew", 'main', 'bowl', 'forest', "The mild boiled stew of Mizoram, made of seasonal greens and vegetables cooked with little or no oil and often flavoured with fermented pork fat or bamboo shoot."],
  ['mui-borok', 'Mui Borok', "Tripura's Traditional Table", 'main', 'bowl', 'ocean', "The traditional cuisine of the Tripuri people of Tripura, cooked largely without oil and built around berma, a fermented dried fish."],

  // — Karnataka —
  ['bisi-bele-bath', 'Bisi Bele Bath', "Karnataka's Hot Lentil Rice", 'main', 'bowl', 'flame', "Karnataka's one-pot dish of rice, toor dal and vegetables cooked with tamarind and a special spice powder; its Kannada name means 'hot lentil rice'."],
  ['mysore-pak', 'Mysore Pak', "Karnataka's Royal Sweet", 'sweet', 'sweet', 'royal', "The rich sweet of gram flour, sugar and generous ghee from Mysuru, credited by tradition to Kakasura Madappa, a cook in the palace of Krishnaraja Wodeyar IV."],
  ['ragi-mudde', 'Ragi Mudde', "Karnataka's Millet Balls", 'main', 'bowl', 'forest', "Soft steamed balls of finger-millet flour, the staple of rural southern Karnataka, pinched off, dipped in a thin curry called saaru and swallowed rather than chewed."],
  ['masala-dosa', 'Masala Dosa', "Karnataka's Udupi Classic", 'snack', 'sun', 'dawn', "A crisp crepe of fermented rice and urad dal batter wrapped round spiced potato and served with sambar and coconut chutney; its popular form is credited to the Udupi cooks of Karnataka."],
  ['pandi-curry', 'Pandi Curry', "Karnataka's Coorg Pork Curry", 'main', 'bowl', 'dusk', "The dark pork curry of the Kodavas of Coorg in Karnataka, soured with kachampuli, a thick black vinegar made from a local fruit, and eaten with rice dumplings called kadambuttu."],

  // — Kerala —
  ['sadya', 'Sadya', "Kerala's Banana-Leaf Feast", 'main', 'leaf', 'forest', "Kerala's vegetarian feast of two dozen or more dishes served on a banana leaf, from avial and sambar to payasam; the grandest is the Onasadya of Onam."],
  ['appam-stew', 'Appam and Stew', "Kerala's Lacy Pancake", 'bread', 'moon', 'dawn', "Kerala's bowl-shaped pancake of fermented rice batter and coconut milk, soft in the centre and lacy at the edge, cooked in a curved pan called an appachatti and paired with a mild coconut-milk stew."],
  ['puttu-kadala', 'Puttu and Kadala', "Kerala's Steamed Breakfast", 'main', 'vessel', 'forest', "Kerala's breakfast of puttu — cylinders of ground rice steamed in layers with grated coconut — eaten with kadala curry, made from black chickpeas."],
  ['karimeen-pollichathu', 'Karimeen Pollichathu', "Kerala's Backwater Fish", 'main', 'river', 'ocean', "Pearl spot, the fish of Kerala's backwaters, coated in spice paste, wrapped in a banana leaf and pan-roasted; a speciality of Kuttanad and Alappuzha."],
  ['palada-payasam', 'Palada Payasam', "Kerala's Feast-Day Pudding", 'sweet', 'sweet', 'dawn', "The pale-pink payasam of Kerala, made by slowly simmering milk with sugar and ada, small flakes of steamed rice; the crowning dessert of a sadya."],

  // — Tamil Nadu —
  ['idli-sambar', 'Idli Sambar', "Tamil Nadu's Steamed Staple", 'snack', 'moon', 'dawn', "Soft steamed cakes of fermented rice and urad dal batter, eaten with sambar — a lentil and vegetable stew soured with tamarind — and coconut chutney."],
  ['ven-pongal', 'Ven Pongal', "Tamil Nadu's Peppery Comfort", 'main', 'bowl', 'dawn', "A soft dish of rice and moong dal cooked together and tempered in ghee with black pepper, cumin, ginger and cashews; a Tamil breakfast and a temple offering."],
  ['chettinad-chicken', 'Chettinad Chicken', "Tamil Nadu's Spice-Laden Curry", 'main', 'bowl', 'flame', "The peppery, aromatic chicken curry of the Chettinad region of Tamil Nadu, home of the Nattukottai Chettiars, made with freshly roasted and ground spices."],
  ['filter-coffee', 'Filter Coffee', "Tamil Nadu's Morning Ritual", 'drink', 'cup', 'dusk', "South India's coffee, brewed as a strong decoction in a metal drip filter, mixed with hot milk and sugar and served frothy in a steel tumbler set in a davara."],
  ['tirunelveli-halwa', 'Tirunelveli Halwa', "Tamil Nadu's Glossy Wheat Sweet", 'sweet', 'sweet', 'dusk', "The glossy, jelly-soft halwa of Tirunelveli in Tamil Nadu, made from the milk of soaked wheat cooked for hours with sugar and ghee; the Iruttukadai shop is its most famous seller."],
  ['jigarthanda', 'Jigarthanda', "Tamil Nadu's Madurai Cooler", 'drink', 'cup', 'ocean', "The cold drink of Madurai made of milk, almond gum, sarsaparilla syrup and ice cream; its name means 'cool heart'."],

  // — Andhra Pradesh & Telangana —
  ['pesarattu', 'Pesarattu', "Andhra's Green Gram Dosa", 'snack', 'leaf', 'forest', "The crisp crepe of Andhra Pradesh made from a batter of whole green gram, which needs no fermenting, served with ginger chutney and often filled with upma."],
  ['pulihora', 'Pulihora', "Andhra's Tamarind Rice", 'main', 'bowl', 'dawn', "Rice tossed in tamarind, turmeric and a tempering of mustard seeds, peanuts, chillies and curry leaves; a festival dish and a familiar temple prasadam in the Telugu states."],
  ['gongura-pachadi', 'Gongura Pachadi', "Andhra's Sorrel Chutney", 'main', 'leaf', 'forest', "The tangy chutney of Andhra Pradesh made from the sour leaves of gongura, or roselle, ground with chillies and garlic and eaten with hot rice and ghee."],
  ['pootharekulu', 'Pootharekulu', "Andhra's Paper Sweet", 'sweet', 'sweet', 'dawn', "The 'paper sweet' of Atreyapuram in Andhra Pradesh: gossamer sheets of rice starch layered with ghee and sugar or jaggery, then folded."],
  ['tirupati-laddu', 'Tirupati Laddu', "Andhra's Sacred Sweet", 'sweet', 'sweet', 'flame', "The laddu of gram flour, sugar, ghee, cashews and raisins given as prasadam at the Venkateswara temple of Tirumala; it has held a GI tag since 2009."],
  ['hyderabadi-biryani', 'Hyderabadi Biryani', "Telangana's Crown Jewel", 'main', 'crown', 'royal', "The biryani of the Nizams' Hyderabad, in its classic kacchi form made by layering raw marinated meat with part-cooked basmati rice and cooking them together in a sealed pot."],
  ['hyderabadi-haleem', 'Hyderabadi Haleem', "Telangana's Ramzan Speciality", 'main', 'vessel', 'dusk', "A thick, slow-cooked stew of meat, wheat and lentils pounded to a paste, eaten in Hyderabad above all at Ramzan; Hyderabadi Haleem received a GI tag in 2010."],
  ['qubani-ka-meetha', 'Qubani ka Meetha', "Telangana's Apricot Dessert", 'sweet', 'sweet', 'dawn', "The classic dessert of Hyderabadi weddings, made by stewing dried apricots to a thick compote and serving it with cream or custard."],
  ['irani-chai', 'Irani Chai', "Telangana's Cafe Tea", 'drink', 'cup', 'dusk', "The milky tea of Hyderabad's Irani cafes, made by adding a strong decoction to thick sweetened milk, and famously paired with Osmania biscuits."],
]

if (C.length !== 100) throw new Error(`Expected 100 cards, got ${C.length}`)

// A card with a picture in art/ keeps its image field, the same rule
// scripts/update-cards-images.mjs applies, so re-running this seed never drops the
// pictures. This deck's pictures are generated locally (ComfyUI, text-to-image), one
// per card, not fetched from Wikimedia: scripts/fetch-wiki-images.mjs refuses to run
// for it unless told to, because it would put the photos back over them.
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
  JSON.stringify({ category: 'traditional-foods', name: 'Traditional Foods', questionsPerCard: 30, types: TYPES, cards }, null, 2) + '\n',
)
const by = {}
for (const c of cards) by[c.type] = (by[c.type] || 0) + 1
console.log(`Wrote ${cards.length} Traditional Foods cards →`, JSON.stringify(by))
