"""Choose the next destinations by how much travellers read about them, and add them to destinations.json.

The candidates below are well-known places across India. Each is ranked by its English Wikivoyage guide's page
views over 12 months (Wikimedia's pageviews API), a fair sign of interest from travellers who read English. The top
ones that are not destinations yet are added, with:
    - their coordinates, from the Wikivoyage article
    - their name in the local script, from Wikidata (the article's Wikidata item, label in the local language)
    - the hub, radius, region and a one-line blurb given here

    python -I -X utf8 pipeline/pick_cities.py            # rank, and add the top 100
    python -I -X utf8 pipeline/pick_cities.py --dry-run  # rank only

The ranking is also written to data/processed/city_popularity.csv.
"""
import csv
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "pipeline" / "destinations.json"
OUT_CSV = ROOT / "data" / "processed" / "city_popularity.csv"
UA = "ghumo-data-pipeline/0.2 (personal travel prototype)"
HOW_MANY = 100
MONTHS = ("2025120100", "2026113000")  # Dec 2025 to Nov 2026

# id, name, Wikivoyage title, state, region, local-language code, hub, radius (km), blurb
C = [
    # North: Punjab, Himachal, Ladakh, Kashmir, Uttarakhand, Uttar Pradesh, Rajasthan
    ("amritsar", "Amritsar", "Amritsar", "Punjab", "North", "pa", "Golden Temple", 10, "The Golden Temple, the Wagah border ceremony and Punjab's richest food."),
    ("chandigarh", "Chandigarh", "Chandigarh", "Chandigarh", "North", "hi", "Sector 17", 10, "Le Corbusier's planned city, with the Rock Garden and Sukhna Lake."),
    ("shimla", "Shimla", "Shimla", "Himachal Pradesh", "North", "hi", "The Ridge", 10, "The old summer capital of British India: the Ridge, Mall Road and the toy train."),
    ("manali", "Manali", "Manali", "Himachal Pradesh", "North", "hi", "Mall Road", 12, "Snow peaks, apple orchards, old temples and the roads to Rohtang and Spiti."),
    ("mcleodganj", "McLeod Ganj", "McLeod Ganj", "Himachal Pradesh", "North", "hi", "Main Square", 8, "Home of the Dalai Lama: Tibetan monasteries, momos and treks above Dharamshala."),
    ("kasol", "Kasol", "Kasol", "Himachal Pradesh", "North", "hi", "Kasol market", 8, "A riverside village in the Parvati valley, loved by backpackers and trekkers."),
    ("dalhousie", "Dalhousie", "Dalhousie", "Himachal Pradesh", "North", "hi", "Gandhi Chowk", 8, "A quiet colonial hill town of pine forests and old churches."),
    ("kaza", "Kaza", "Kaza", "Himachal Pradesh", "North", "hi", "Kaza", 25, "The capital of Spiti: a high-altitude desert of ancient monasteries."),
    ("leh", "Leh", "Leh", "Ladakh", "North", "hi", "Leh Main Bazaar", 15, "High-desert Ladakh: monasteries, Pangong Lake and passes over 5,000 m."),
    ("srinagar", "Srinagar", "Srinagar", "Jammu and Kashmir", "North", "ur", "Dal Lake", 12, "Houseboats on Dal Lake, Mughal gardens and the old city's shrines."),
    ("gulmarg", "Gulmarg", "Gulmarg", "Jammu and Kashmir", "North", "ur", "Gulmarg Gondola", 8, "Meadows in summer and skiing in winter, from one of the world's highest cable cars."),
    ("pahalgam", "Pahalgam", "Pahalgam", "Jammu and Kashmir", "North", "ur", "Pahalgam market", 8, "Pine valleys on the Lidder river, and the start of Himalayan treks."),
    ("haridwar", "Haridwar", "Haridwar", "Uttarakhand", "North", "hi", "Har Ki Pauri", 8, "The evening Ganga aarti at Har Ki Pauri, in one of Hinduism's holiest towns."),
    ("mussoorie", "Mussoorie", "Mussoorie", "Uttarakhand", "North", "hi", "Mall Road", 8, "The 'Queen of the Hills': walks, Himalayan views and colonial-era cafés."),
    ("nainital", "Nainital", "Nainital", "Uttarakhand", "North", "hi", "Mall Road", 8, "A lake town in the Kumaon hills, with boating, viewpoints and old churches."),
    ("corbett", "Corbett National Park", "Corbett National Park", "Uttarakhand", "North", "hi", "Ramnagar", 25, "India's oldest national park: tiger safaris in sal forest by the Ramganga."),
    ("kedarnath", "Kedarnath", "Kedarnath", "Uttarakhand", "North", "hi", "Kedarnath Temple", 6, "A Himalayan temple at 3,583 m, reached on foot along a steep valley."),
    ("lucknow", "Lucknow", "Lucknow", "Uttar Pradesh", "North", "hi", "Hazratganj", 12, "Nawabi Lucknow: the Imambaras, kebabs and the finest chikan embroidery."),
    ("mathura", "Mathura", "Mathura", "Uttar Pradesh", "North", "hi", "Krishna Janmabhoomi", 14, "Krishna's birthplace, with Vrindavan's temples next door; wild at Holi."),
    ("ayodhya", "Ayodhya", "Ayodhya", "Uttar Pradesh", "North", "hi", "Ram Mandir", 8, "The new Ram Mandir and the ghats of the Sarayu river."),
    ("prayagraj", "Prayagraj", "Prayagraj", "Uttar Pradesh", "North", "hi", "Triveni Sangam", 10, "Where the Ganges and Yamuna meet: the Sangam, and the Kumbh Mela."),
    ("jaisalmer", "Jaisalmer", "Jaisalmer", "Rajasthan", "North", "hi", "Jaisalmer Fort", 10, "A golden sandstone fort that people still live in, and camel trips into the Thar."),
    ("pushkar", "Pushkar", "Pushkar", "Rajasthan", "North", "hi", "Pushkar Lake", 6, "A holy lake ringed by ghats and temples, and the camel fair each November."),
    ("ajmer", "Ajmer", "Ajmer", "Rajasthan", "North", "hi", "Ajmer Sharif Dargah", 8, "The Sufi shrine of Ajmer Sharif, at the foot of the Aravalli hills."),
    ("bikaner", "Bikaner", "Bikaner", "Rajasthan", "North", "hi", "Junagarh Fort", 10, "Junagarh Fort, the Karni Mata temple and the famous bhujia."),
    ("mountabu", "Mount Abu", "Mount Abu", "Rajasthan", "North", "hi", "Nakki Lake", 8, "Rajasthan's only hill station, with the marble Dilwara temples."),
    ("ranthambore", "Ranthambore National Park", "Ranthambore National Park", "Rajasthan", "North", "hi", "Sawai Madhopur", 20, "Tigers among the ruins of a thousand-year-old fort."),
    ("chittorgarh", "Chittorgarh", "Chittorgarh", "Rajasthan", "North", "hi", "Chittorgarh Fort", 8, "India's largest fort, with towers of victory and Rajput legends."),
    ("bundi", "Bundi", "Bundi", "Rajasthan", "North", "hi", "Bundi Palace", 6, "Blue lanes, stepwells and a palace of murals in a small Rajasthani town."),
    ("mandawa", "Mandawa", "Mandawa", "Rajasthan", "North", "hi", "Mandawa Fort", 6, "Painted havelis of the Shekhawati merchants."),
    # West: Gujarat, Maharashtra, Diu
    ("ahmedabad", "Ahmedabad", "Ahmedabad", "Gujarat", "West", "gu", "Bhadra Fort", 15, "A UNESCO heritage city: stepwells, old pols, Gandhi's ashram and street food."),
    ("bhuj", "Bhuj", "Bhuj", "Gujarat", "West", "gu", "Bhuj old town", 12, "The gateway to the Rann of Kutch's white salt desert and its craft villages."),
    ("sasangir", "Sasan Gir", "Sasan Gir", "Gujarat", "West", "gu", "Sasan Gir", 20, "The last home of the Asiatic lion."),
    ("dwarka", "Dwarka", "Dwarka", "Gujarat", "West", "gu", "Dwarkadhish Temple", 8, "Krishna's ancient kingdom on the Arabian Sea, a great pilgrimage town."),
    ("diu", "Diu", "Diu", "Dadra and Nagar Haveli and Daman and Diu", "West", "gu", "Diu Fort", 8, "A quiet former Portuguese island with a sea fort and beaches."),
    ("pune", "Pune", "Pune", "Maharashtra", "West", "mr", "Shivajinagar", 15, "Peshwa palaces, the Osho resort and the Western Ghats on the doorstep."),
    ("nashik", "Nashik", "Nashik", "Maharashtra", "West", "mr", "Panchavati", 12, "India's wine country, and holy ghats on the Godavari."),
    ("aurangabad", "Aurangabad", "Aurangabad", "Maharashtra", "West", "mr", "Aurangabad", 35, "The base for the Ellora caves (and Ajanta, 100 km), with Bibi Ka Maqbara in town."),
    ("lonavala", "Lonavala", "Lonavala", "Maharashtra", "West", "mr", "Lonavala", 10, "Monsoon waterfalls, forts and caves between Mumbai and Pune."),
    ("mahabaleshwar", "Mahabaleshwar", "Mahabaleshwar", "Maharashtra", "West", "mr", "Mahabaleshwar market", 8, "Strawberry farms and viewpoints over the Western Ghats."),
    ("shirdi", "Shirdi", "Shirdi", "Maharashtra", "West", "mr", "Sai Baba Temple", 6, "The town of Sai Baba, one of India's busiest pilgrimages."),
    # Central: Madhya Pradesh
    ("khajuraho", "Khajuraho", "Khajuraho", "Madhya Pradesh", "Central", "hi", "Western Group of Temples", 8, "Thousand-year-old temples famous for their carvings."),
    ("orchha", "Orchha", "Orchha", "Madhya Pradesh", "Central", "hi", "Orchha Fort", 6, "Palaces and royal cenotaphs on the Betwa river, in a quiet village."),
    ("gwalior", "Gwalior", "Gwalior", "Madhya Pradesh", "Central", "hi", "Gwalior Fort", 10, "A great hill fort, a palace museum and Tansen's music festival."),
    ("bhopal", "Bhopal", "Bhopal", "Madhya Pradesh", "Central", "hi", "Upper Lake", 12, "The city of lakes, close to the ancient stupas of Sanchi."),
    ("sanchi", "Sanchi", "Sanchi", "Madhya Pradesh", "Central", "hi", "Great Stupa", 5, "The Great Stupa, among the oldest stone buildings in India."),
    ("mandu", "Mandu", "Mandu", "Madhya Pradesh", "Central", "hi", "Jahaz Mahal", 8, "Afghan-era palaces on a plateau: the ship palace and Roopmati's pavilion."),
    ("ujjain", "Ujjain", "Ujjain", "Madhya Pradesh", "Central", "hi", "Mahakaleshwar Temple", 8, "One of India's seven holy cities, around the Mahakaleshwar temple."),
    ("indore", "Indore", "Indore", "Madhya Pradesh", "Central", "hi", "Rajwada", 12, "India's street-food capital, with the Sarafa night market."),
    ("kanha", "Kanha National Park", "Kanha National Park", "Madhya Pradesh", "Central", "hi", "Kisli", 25, "Sal forests and meadows of tigers and barasingha deer."),
    ("bandhavgarh", "Bandhavgarh National Park", "Bandhavgarh National Park", "Madhya Pradesh", "Central", "hi", "Tala", 20, "Some of the best odds of seeing a tiger in India."),
    ("pachmarhi", "Pachmarhi", "Pachmarhi", "Madhya Pradesh", "Central", "hi", "Pachmarhi", 10, "A green hill station of caves, waterfalls and forest walks."),
    # East: West Bengal, Odisha, Bihar
    ("kolkata", "Kolkata", "Kolkata", "West Bengal", "East", "bn", "Esplanade", 15, "Colonial grandeur, the Howrah Bridge, sweets, books and the arts."),
    ("darjeeling", "Darjeeling", "Darjeeling", "West Bengal", "East", "bn", "Chowrasta", 8, "Tea gardens, the toy train and sunrise over Kanchenjunga."),
    ("sundarbans", "Sundarbans", "Sundarbans National Park", "West Bengal", "East", "bn", "Gosaba", 30, "Mangrove creeks by boat, home of the Bengal tiger."),
    ("puri", "Puri", "Puri", "Odisha", "East", "or", "Jagannath Temple", 8, "The Jagannath temple, the Rath Yatra and a long beach."),
    ("bhubaneswar", "Bhubaneswar", "Bhubaneswar", "Odisha", "East", "or", "Old Town", 12, "The temple city: hundreds of carved temples, and Odisha's crafts."),
    ("konark", "Konark", "Konark", "Odisha", "East", "or", "Sun Temple", 5, "The 13th-century Sun Temple, a stone chariot for the sun god."),
    ("bodhgaya", "Bodh Gaya", "Bodh Gaya", "Bihar", "East", "hi", "Mahabodhi Temple", 6, "Where the Buddha found enlightenment: the Mahabodhi Temple and monasteries."),
    ("rajgir", "Rajgir", "Rajgir", "Bihar", "East", "hi", "Rajgir", 10, "Hills of Buddhist history, near the ruins of Nalanda university."),
    # North-East
    ("gangtok", "Gangtok", "Gangtok", "Sikkim", "North-East", "ne", "MG Marg", 10, "Sikkim's capital: monasteries, Kanchenjunga views and MG Marg."),
    ("pelling", "Pelling", "Pelling", "Sikkim", "North-East", "ne", "Pelling", 8, "Close-up views of Kanchenjunga and the Pemayangtse monastery."),
    ("shillong", "Shillong", "Shillong", "Meghalaya", "North-East", "en", "Police Bazaar", 10, "Pine hills, waterfalls and the music scene of Meghalaya's capital."),
    ("cherrapunji", "Cherrapunji", "Cherrapunji", "Meghalaya", "North-East", "en", "Sohra", 12, "Living root bridges and some of the wettest hills on earth."),
    ("kaziranga", "Kaziranga National Park", "Kaziranga National Park", "Assam", "North-East", "as", "Kohora", 25, "One-horned rhinos, elephants and wild buffalo in tall grass."),
    ("guwahati", "Guwahati", "Guwahati", "Assam", "North-East", "as", "Pan Bazaar", 12, "The gateway to the north-east, on the Brahmaputra, with the Kamakhya temple."),
    ("tawang", "Tawang", "Tawang", "Arunachal Pradesh", "North-East", "hi", "Tawang Monastery", 10, "A great Buddhist monastery high in the eastern Himalaya (a permit is needed)."),
    ("majuli", "Majuli", "Majuli", "Assam", "North-East", "as", "Garamur", 20, "A river island of Vaishnavite monasteries and mask makers."),
    # South
    ("bengaluru", "Bengaluru", "Bangalore", "Karnataka", "South", "kn", "MG Road", 15, "India's tech capital: gardens, breweries and the food of Karnataka."),
    ("mysuru", "Mysuru", "Mysore", "Karnataka", "South", "kn", "Mysore Palace", 10, "The lit-up Mysore Palace, Dasara, and the Devaraja market."),
    ("badami", "Badami", "Badami", "Karnataka", "South", "kn", "Badami cave temples", 12, "Cave temples in red sandstone cliffs, near Aihole and Pattadakal."),
    ("udupi", "Udupi", "Udupi", "Karnataka", "South", "kn", "Krishna Temple", 8, "The Krishna temple, the home of masala dosa, and Malpe beach."),
    ("hyderabad", "Hyderabad", "Hyderabad", "Telangana", "South", "te", "Charminar", 15, "The Charminar, Golconda Fort and India's most famous biryani."),
    ("tirupati", "Tirupati", "Tirupati", "Andhra Pradesh", "South", "te", "Tirupati", 15, "The gateway to Tirumala, one of the world's most visited temples."),
    ("visakhapatnam", "Visakhapatnam", "Visakhapatnam", "Andhra Pradesh", "South", "te", "RK Beach", 12, "Beaches, a submarine museum, and the Araku hills nearby."),
    ("chennai", "Chennai", "Chennai", "Tamil Nadu", "South", "ta", "Egmore", 15, "Marina Beach, Mylapore's temple, and the music and food of the south."),
    ("mahabalipuram", "Mahabalipuram", "Mamallapuram", "Tamil Nadu", "South", "ta", "Shore Temple", 6, "Seventh-century stone temples by the sea."),
    ("kanchipuram", "Kanchipuram", "Kanchipuram", "Tamil Nadu", "South", "ta", "Ekambareswarar Temple", 8, "A city of a thousand temples, and India's finest silk saris."),
    ("puducherry", "Puducherry", "Pondicherry", "Puducherry", "South", "ta", "White Town", 8, "French-quarter streets, cafés, and the Auroville community nearby."),
    ("thanjavur", "Thanjavur", "Thanjavur", "Tamil Nadu", "South", "ta", "Brihadeeswarar Temple", 8, "The thousand-year-old Brihadeeswarar Temple, a UNESCO site."),
    ("tiruchirappalli", "Tiruchirappalli", "Tiruchirappalli", "Tamil Nadu", "South", "ta", "Rockfort", 10, "The Rockfort temple, and the vast Srirangam temple on a river island."),
    ("madurai", "Madurai", "Madurai", "Tamil Nadu", "South", "ta", "Meenakshi Temple", 10, "The great Meenakshi Temple, at the heart of Tamil culture."),
    ("rameswaram", "Rameswaram", "Rameswaram", "Tamil Nadu", "South", "ta", "Ramanathaswamy Temple", 8, "An island temple town with India's longest temple corridors."),
    ("kanyakumari", "Kanyakumari", "Kanyakumari", "Tamil Nadu", "South", "ta", "Vivekananda Rock", 6, "India's southern tip, where three seas meet at sunrise and sunset."),
    ("ooty", "Ooty", "Ooty", "Tamil Nadu", "South", "ta", "Charing Cross", 10, "A Nilgiri hill station of tea estates and the mountain railway."),
    ("kodaikanal", "Kodaikanal", "Kodaikanal", "Tamil Nadu", "South", "ta", "Kodai Lake", 8, "A misty lake town in the Palani hills."),
    ("munnar", "Munnar", "Munnar", "Kerala", "South", "ml", "Munnar town", 12, "Rolling tea estates in the Western Ghats."),
    ("thekkady", "Thekkady", "Thekkady", "Kerala", "South", "ml", "Kumily", 12, "Periyar's lake and forest: boat rides, spice gardens and wildlife."),
    ("wayanad", "Wayanad", "Wayanad", "Kerala", "South", "ml", "Kalpetta", 25, "Misty hills, spice farms, wildlife and caves with ancient carvings."),
    ("varkala", "Varkala", "Varkala", "Kerala", "South", "ml", "North Cliff", 6, "Red cliffs over a beach, with yoga and seafood cafés."),
    ("kovalam", "Kovalam", "Kovalam", "Kerala", "South", "ml", "Lighthouse Beach", 6, "Crescent beaches near Thiruvananthapuram, known for Ayurveda."),
    ("thiruvananthapuram", "Thiruvananthapuram", "Thiruvananthapuram", "Kerala", "South", "ml", "East Fort", 10, "Kerala's capital: palaces, museums and the Padmanabhaswamy Temple."),
    ("kumarakom", "Kumarakom", "Kumarakom", "Kerala", "South", "ml", "Kumarakom", 8, "Backwater resorts and a bird sanctuary on Vembanad Lake."),
    ("havelock", "Havelock Island", "Havelock Island", "Andaman and Nicobar Islands", "South", "hi", "Havelock jetty", 10, "White-sand beaches and diving in the Andaman Sea."),
    ("portblair", "Port Blair", "Port Blair", "Andaman and Nicobar Islands", "South", "hi", "Aberdeen Bazaar", 8, "The Andamans' capital: the Cellular Jail, and boats to the islands."),
    ("neil", "Neil Island", "Neil Island", "Andaman and Nicobar Islands", "South", "hi", "Neil Kendra", 6, "A small, slow island of coral reefs and natural rock bridges."),
    # more candidates, so the ranking has a real choice
    ("bir", "Bir", "Bir", "Himachal Pradesh", "North", "hi", "Bir Tibetan Colony", 8, "Paragliding over the Kangra valley from one of the world's best sites."),
    ("kullu", "Kullu", "Kullu", "Himachal Pradesh", "North", "hi", "Dhalpur", 10, "The valley of the gods, with rafting on the Beas and the Dussehra fair."),
    ("dehradun", "Dehradun", "Dehradun", "Uttarakhand", "North", "hi", "Clock Tower", 12, "Uttarakhand's capital below Mussoorie, with the Forest Research Institute."),
    ("auli", "Auli", "Auli", "Uttarakhand", "North", "hi", "Auli", 8, "Ski slopes and meadows facing Nanda Devi."),
    ("badrinath", "Badrinath", "Badrinath", "Uttarakhand", "North", "hi", "Badrinath Temple", 6, "One of the four Char Dham shrines, beneath the Neelkanth peak."),
    ("jammu", "Jammu", "Jammu", "Jammu and Kashmir", "North", "hi", "Raghunath Bazaar", 10, "The city of temples, and the way to Vaishno Devi."),
    ("katra", "Katra", "Katra", "Jammu and Kashmir", "North", "hi", "Katra", 8, "The base for the Vaishno Devi pilgrimage."),
    ("sonamarg", "Sonamarg", "Sonamarg", "Jammu and Kashmir", "North", "ur", "Sonamarg", 8, "The 'meadow of gold', at the foot of Himalayan glaciers."),
    ("alwar", "Alwar", "Alwar", "Rajasthan", "North", "hi", "City Palace", 12, "Palaces and lakes, with the Sariska tiger reserve nearby."),
    ("kumbhalgarh", "Kumbhalgarh", "Kumbhalgarh", "Rajasthan", "North", "hi", "Kumbhalgarh Fort", 8, "A fort with one of the world's longest walls, deep in the Aravallis."),
    ("ranakpur", "Ranakpur", "Ranakpur", "Rajasthan", "North", "hi", "Ranakpur Jain Temple", 5, "A marble Jain temple of 1,444 carved pillars."),
    ("vadodara", "Vadodara", "Vadodara", "Gujarat", "West", "gu", "Laxmi Vilas Palace", 12, "A palace city, near the UNESCO site of Champaner-Pavagadh."),
    ("somnath", "Somnath", "Somnath", "Gujarat", "West", "gu", "Somnath Temple", 6, "The first of the twelve Jyotirlinga temples, by the sea."),
    ("alibag", "Alibag", "Alibag", "Maharashtra", "West", "mr", "Alibag beach", 8, "Beaches and a sea fort, a ferry ride from Mumbai."),
    ("matheran", "Matheran", "Matheran", "Maharashtra", "West", "mr", "Matheran market", 6, "A car-free hill station reached by a toy train."),
    ("jabalpur", "Jabalpur", "Jabalpur", "Madhya Pradesh", "Central", "hi", "Bhedaghat", 15, "Marble cliffs on the Narmada at Bhedaghat, and the Dhuandhar falls."),
    ("pench", "Pench National Park", "Pench National Park", "Madhya Pradesh", "Central", "hi", "Turia", 20, "The Jungle Book forest: tigers, leopards and wild dogs."),
    ("maheshwar", "Maheshwar", "Maheshwar", "Madhya Pradesh", "Central", "hi", "Ahilya Fort", 6, "Ghats on the Narmada, a riverside fort and handwoven saris."),
    ("patna", "Patna", "Patna", "Bihar", "East", "hi", "Gandhi Maidan", 12, "Bihar's capital on the Ganges, with Golghar and the Bihar Museum."),
    ("nalanda", "Nalanda", "Nalanda", "Bihar", "East", "hi", "Nalanda Mahavihara", 5, "The ruins of the ancient Nalanda university, a UNESCO site."),
    ("kalimpong", "Kalimpong", "Kalimpong", "West Bengal", "East", "bn", "Kalimpong town", 8, "A quieter hill town than Darjeeling, with monasteries and flower nurseries."),
    ("santiniketan", "Santiniketan", "Santiniketan", "West Bengal", "East", "bn", "Visva-Bharati", 6, "Tagore's university town, with its Poush Mela fair."),
    ("chilika", "Chilika Lake", "Chilika Lake", "Odisha", "East", "or", "Satapada", 25, "Asia's largest brackish lagoon: dolphins and migrating birds."),
    ("dawki", "Dawki", "Dawki", "Meghalaya", "North-East", "en", "Umngot River", 8, "Boats on the glass-clear Umngot river by the Bangladesh border."),
    ("ziro", "Ziro", "Ziro", "Arunachal Pradesh", "North-East", "en", "Hapoli", 12, "A valley of the Apatani people, and an autumn music festival (a permit is needed)."),
    ("kohima", "Kohima", "Kohima", "Nagaland", "North-East", "en", "Kohima", 10, "Nagaland's capital, and the Hornbill Festival every December."),
    ("lachung", "Lachung", "Lachung", "Sikkim", "North-East", "ne", "Lachung", 10, "A mountain village on the way to the Yumthang valley (a permit is needed)."),
    ("mangaluru", "Mangaluru", "Mangalore", "Karnataka", "South", "kn", "Hampankatta", 10, "A coastal city of temples, beaches and fish curry."),
    ("bandipur", "Bandipur National Park", "Bandipur National Park", "Karnataka", "South", "kn", "Bandipur", 20, "Elephants and tigers in the Nilgiri biosphere."),
    ("murudeshwar", "Murudeshwar", "Murudeshwar", "Karnataka", "South", "kn", "Murudeshwar Temple", 5, "A giant Shiva statue on a headland, and diving at Netrani island."),
    ("kozhikode", "Kozhikode", "Kozhikode", "Kerala", "South", "ml", "Mananchira", 10, "Spice-trade history, beaches and Malabar biryani."),
    ("bekal", "Bekal", "Bekal", "Kerala", "South", "ml", "Bekal Fort", 8, "A seaside fort and quiet beaches in north Kerala."),
    ("coonoor", "Coonoor", "Coonoor", "Tamil Nadu", "South", "ta", "Sim's Park", 8, "A quieter Nilgiri town of tea estates and viewpoints."),
    ("coimbatore", "Coimbatore", "Coimbatore", "Tamil Nadu", "South", "ta", "Gandhipuram", 12, "The gateway to the Nilgiris, near the Isha yoga centre."),
    ("warangal", "Warangal", "Warangal", "Telangana", "South", "te", "Warangal Fort", 10, "Kakatiya temples, and the UNESCO Ramappa temple nearby."),
    ("araku", "Araku Valley", "Araku Valley", "Andhra Pradesh", "South", "te", "Araku", 15, "Coffee hills reached by a scenic railway from Visakhapatnam."),
]
CANDIDATES = C


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code == 429 or e.code >= 500:
                time.sleep(4 * (attempt + 1))
                continue
            raise
        except OSError:
            time.sleep(4 * (attempt + 1))
    raise RuntimeError("failed: " + url)


def wikivoyage_info(titles):
    """Canonical title, coordinates and Wikidata item for each Wikivoyage title (50 at a time)."""
    out = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        q = urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "coordinates|pageprops",
                                    "ppprop": "wikibase_item", "titles": "|".join(chunk), "colimit": "max"})
        data = get("https://en.wikivoyage.org/w/api.php?" + q) or {}
        qd = data.get("query", {})
        back = {t: t for t in chunk}
        for n in qd.get("normalized", []):
            back[n["to"]] = n["from"]
        for r in qd.get("redirects", []):
            back[r["to"]] = back.get(r["from"], r["from"])
        for page in qd.get("pages", {}).values():
            if "missing" in page:
                continue
            asked = back.get(page["title"], page["title"])
            co = (page.get("coordinates") or [{}])[0]
            out[asked] = {"title": page["title"], "lat": co.get("lat"), "lon": co.get("lon"),
                          "wikidata": page.get("pageprops", {}).get("wikibase_item")}
        time.sleep(1)
    return out


def pageviews(title):
    t = urllib.parse.quote(title.replace(" ", "_"), safe="")
    data = get(f"https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikivoyage/all-access/user/{t}/monthly/{MONTHS[0]}/{MONTHS[1]}")
    return sum(i["views"] for i in (data or {}).get("items", []))


def local_names(items):
    """{wikidata id: {lang: label}} for the languages asked."""
    out = {}
    ids = list(items)
    for i in range(0, len(ids), 40):
        chunk = ids[i:i + 40]
        langs = sorted({lang for q in chunk for lang in items[q]})
        q = urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": "|".join(chunk), "props": "labels",
                                    "languages": "|".join(langs)})
        data = get("https://www.wikidata.org/w/api.php?" + q) or {}
        for qid, ent in data.get("entities", {}).items():
            out[qid] = {lang: v["value"] for lang, v in ent.get("labels", {}).items()}
        time.sleep(1)
    return out


def dump(config):
    """destinations.json in its compact style: who and where on one line, the centre and size on the next, the blurb last."""
    j = lambda v: json.dumps(v, ensure_ascii=False)
    out = ["{", '  "regions": ' + j(config["regions"]) + ",", '  "destinations": [']
    for n, d in enumerate(config["destinations"]):
        keys = list(d)
        first, rest = keys[:6], [k for k in keys[6:] if k != "blurb"]
        out.append("    {")
        out.append("      " + ", ".join(j(k) + ": " + j(d[k]) for k in first) + ",")
        out.append("      " + ", ".join(j(k) + ": " + j(d[k]) for k in rest) + ("," if "blurb" in d else ""))
        if "blurb" in d:
            out.append('      "blurb": ' + j(d["blurb"]))
        out.append("    }" + ("," if n < len(config["destinations"]) - 1 else ""))
    out += ["  ]", "}", ""]
    return "\n".join(out)


def main(argv):
    dry = "--dry-run" in argv
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    have = {d["id"] for d in config["destinations"]}
    cands = [c for c in CANDIDATES if c[0] not in have]
    print(f"{len(cands)} candidates; looking them up on Wikivoyage", flush=True)
    info = wikivoyage_info([c[2] for c in cands])
    rows = []
    for c in cands:
        i = info.get(c[2])
        if not i or i["lat"] is None:
            print(f"  {c[1]}: no Wikivoyage article with coordinates ({c[2]}), skipped", flush=True)
            continue
        views = pageviews(i["title"])
        rows.append((c, i, views))
        time.sleep(0.3)
    rows.sort(key=lambda r: -r[2])
    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["rank", "id", "name", "state", "region", "wikivoyage_title", "pageviews_12m", "chosen"])
        for k, (c, i, v) in enumerate(rows, 1):
            w.writerow([k, c[0], c[1], c[3], c[4], i["title"], v, "yes" if k <= HOW_MANY else "no"])
    chosen = rows[:HOW_MANY]
    print(f"ranked {len(rows)}; top {len(chosen)} chosen. Lowest chosen: {chosen[-1][0][1]} ({chosen[-1][2]} views)", flush=True)
    for c, i, v in rows[HOW_MANY:]:
        print(f"  not chosen: {c[1]} ({v} views)")
    if dry:
        return
    wanted = {i["wikidata"]: [c[5]] for c, i, v in chosen if i["wikidata"] and c[5] != "en"}
    labels = local_names(wanted)
    for c, i, v in chosen:
        local = labels.get(i["wikidata"], {}).get(c[5], "") if c[5] != "en" else ""
        config["destinations"].append({
            "id": c[0], "name": c[1], "local": local, "lang": c[5], "state": c[3], "region": c[4], "hub": c[6],
            "lat": round(i["lat"], 4), "lon": round(i["lon"], 4), "radius_km": c[7], "wikivoyage": i["title"], "blurb": c[8],
        })
    config["regions"] = ["North", "West", "Central", "East", "North-East", "South"]
    CONFIG.write_text(dump(config), encoding="utf-8")
    print(f"added {len(chosen)} destinations to {CONFIG.name}; ranking in {OUT_CSV.relative_to(ROOT)}")


if __name__ == "__main__":
    main(sys.argv[1:])
