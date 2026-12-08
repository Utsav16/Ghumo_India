-- Ghumo India: 100 more destinations (8 December 2026), 115 in all.
--
-- Trips and saved places may only refer to destinations in this table, so the new cities have to be here before a
-- traveller can save a trip that visits them. Run it once in the SQL Editor; running it again changes nothing.

insert into public.destinations (id, name) values
  ('kolkata', 'Kolkata'), ('hyderabad', 'Hyderabad'), ('chennai', 'Chennai'), ('manali', 'Manali'),
  ('dehradun', 'Dehradun'), ('pune', 'Pune'), ('mysuru', 'Mysuru'), ('visakhapatnam', 'Visakhapatnam'),
  ('amritsar', 'Amritsar'), ('ahmedabad', 'Ahmedabad'), ('ooty', 'Ooty'), ('darjeeling', 'Darjeeling'),
  ('puducherry', 'Puducherry'), ('thiruvananthapuram', 'Thiruvananthapuram'), ('lucknow', 'Lucknow'),
  ('munnar', 'Munnar'), ('aurangabad', 'Aurangabad'), ('puri', 'Puri'), ('mangaluru', 'Mangaluru'),
  ('coimbatore', 'Coimbatore'), ('shimla', 'Shimla'), ('leh', 'Leh'), ('madurai', 'Madurai'),
  ('kozhikode', 'Kozhikode'), ('bhubaneswar', 'Bhubaneswar'), ('nashik', 'Nashik'), ('guwahati', 'Guwahati'),
  ('chandigarh', 'Chandigarh'), ('prayagraj', 'Prayagraj'), ('mcleodganj', 'McLeod Ganj'), ('patna', 'Patna'),
  ('sundarbans', 'Sundarbans'), ('santiniketan', 'Santiniketan'), ('bodhgaya', 'Bodh Gaya'), ('wayanad', 'Wayanad'),
  ('indore', 'Indore'), ('bengaluru', 'Bengaluru'), ('mahabaleshwar', 'Mahabaleshwar'), ('gangtok', 'Gangtok'),
  ('bir', 'Bir'), ('srinagar', 'Srinagar'), ('portblair', 'Port Blair'), ('vadodara', 'Vadodara'),
  ('kodaikanal', 'Kodaikanal'), ('khajuraho', 'Khajuraho'), ('haridwar', 'Haridwar'), ('shillong', 'Shillong'),
  ('udupi', 'Udupi'), ('ujjain', 'Ujjain'), ('tirupati', 'Tirupati'), ('havelock', 'Havelock Island'),
  ('bhopal', 'Bhopal'), ('jaisalmer', 'Jaisalmer'), ('warangal', 'Warangal'), ('matheran', 'Matheran'),
  ('jammu', 'Jammu'), ('ayodhya', 'Ayodhya'), ('gwalior', 'Gwalior'), ('mathura', 'Mathura'),
  ('mahabalipuram', 'Mahabalipuram'), ('mussoorie', 'Mussoorie'), ('kanyakumari', 'Kanyakumari'),
  ('kovalam', 'Kovalam'), ('thanjavur', 'Thanjavur'), ('pushkar', 'Pushkar'), ('tiruchirappalli', 'Tiruchirappalli'),
  ('ajmer', 'Ajmer'), ('kaziranga', 'Kaziranga National Park'), ('kalimpong', 'Kalimpong'),
  ('araku', 'Araku Valley'), ('nainital', 'Nainital'), ('jabalpur', 'Jabalpur'), ('varkala', 'Varkala'),
  ('pachmarhi', 'Pachmarhi'), ('badami', 'Badami'), ('thekkady', 'Thekkady'), ('pelling', 'Pelling'),
  ('bikaner', 'Bikaner'), ('mandu', 'Mandu'), ('rameswaram', 'Rameswaram'), ('dwarka', 'Dwarka'),
  ('kanha', 'Kanha National Park'), ('chittorgarh', 'Chittorgarh'), ('gulmarg', 'Gulmarg'), ('shirdi', 'Shirdi'),
  ('rajgir', 'Rajgir'), ('ranthambore', 'Ranthambore National Park'), ('cherrapunji', 'Cherrapunji'),
  ('konark', 'Konark'), ('tawang', 'Tawang'), ('bandhavgarh', 'Bandhavgarh National Park'), ('pahalgam', 'Pahalgam'),
  ('diu', 'Diu'), ('coonoor', 'Coonoor'), ('corbett', 'Corbett National Park'), ('badrinath', 'Badrinath'),
  ('majuli', 'Majuli'), ('kohima', 'Kohima'), ('orchha', 'Orchha'), ('mountabu', 'Mount Abu')
on conflict (id) do update set name = excluded.name;
