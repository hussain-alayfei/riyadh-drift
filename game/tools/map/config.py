"""One small block per level. Boxes are lon0, lat0, lon1, lat1. Ids are OpenStreetMap ways."""
NAMES = {   # one clean spelling for names that OpenStreetMap spells in several ways: English -> (Arabic, English)
    'Al Uaroba Road': ('طريق العروبة', 'Al Urubah Road'), 'Al Uaroba Branch Road': ('طريق العروبة الفرعي', 'Al Urubah Branch Road'),
    'King Fahad Branch Road': ('طريق الملك فهد الفرعي', 'King Fahd Branch Road'), 'Al Olaya Street': ('شارع العليا', 'Olaya Street'),
    'Prince Mohammed Bin Abdul Aziz Road': ('شارع الأمير محمد بن عبدالعزيز (التحلية)', 'Prince Mohammed bin Abdulaziz Road (Tahlia)'),
    'King Abdullah Rd': ('طريق الملك عبدالله', 'King Abdullah Road'), 'Al Thoumamah Rd': ('طريق الثمامة', 'Thumamah Road'), 'Thumamah Road': ('طريق الثمامة', 'Thumamah Road'),
}
METRO = [('محطة مترو مكتبة الملك فهد', 'King Fahad Library Metro', 46.68697, 24.6902), ('محطة مترو بنك البلاد', 'Bank Albilad Metro', 46.6837, 24.69651), ('محطة مترو مصرف الإنماء', 'Alinma Bank Metro', 46.6802, 24.70344), ('محطة مترو العروبة', 'Al Urubah Metro', 46.67515, 24.71347),
    ('محطة مترو الورود 2', 'Al Wurud 2 Metro', 46.67127, 24.72128), ('محطة مترو stc', 'stc Metro', 46.66826, 24.7272), ('محطة مترو حي الملك فهد 2', 'King Fahad District 2 Metro', 46.66363, 24.73632), ('محطة مترو حي الملك فهد', 'King Fahad District Metro', 46.6593, 24.74494), ('محطة مترو المروج', 'Al Murooj Metro', 46.6545, 24.75426)]   # research/king_fahd_road.json
KAFD_IN = [(46.6345, 24.7590), (46.6420, 24.7590), (46.6450, 24.7640), (46.6425, 24.7700), (46.6390, 24.7705), (46.6345, 24.7650)]
KAFD_ZONE = dict(p=KAFD_IN, s=['glass', 'panel', 'glass', 'dark'], h=[36, 47, 54, 65, 76, 90], low=[18, 25, 32])   # heights in the financial district: guesses between its measured neighbours
LEVELS = {
    'king_fahd': dict(
        ar='طريق الملك فهد', en='King Fahd Road', origin=(46.6605, 24.7255), names=NAMES,
        spine=('King Fahd Road', 'motorway'), clip=(24.6665, 24.8260), side=(350, 385),   # the road the level follows, from the Ministry of Interior to Tamkeen Tower; Olaya Street runs 330 m to the east
        more=[[(46.6320, 24.7585), (46.6350, 24.7560), (46.6440, 24.7570), (46.6470, 24.7600), (46.6440, 24.7715), (46.6385, 24.7712)]],   # KAFD inside its ring road
        traffic_minor=[KAFD_IN],   # the inner streets of KAFD have traffic too
        zones=[KAFD_ZONE], places=METRO, metro=(4, 6, 1), metro_low=[(-1769, 4660, 118, 4, 7.3), (-1769, 4660, 118, 1, 19)],   # the lower line first; in KAFD station Line 1 runs above Lines 4 and 6 (layers of the map), heights there are those of the station's model and of js/metro.js
        metro_names={'King Abdullah Financial District': ('كافد', 'KAFD'), 'Dr. Sulaiman Al Habib Group': ('د. سليمان الحبيب', 'Dr. Sulaiman Al Habib'), 'SAB Bank': ('ساب', 'SAB'), 'STC': ('stc', 'stc')},
        start=(2553.0, -4497.0, 2.007),                              # northbound, Al Faisaliah ahead on the right
        # Short bridges (up to about 120 m) are read as a level road over a cut, long ones as flyovers. So King Fahd Road runs in a cut under Makkah Road and
        # King Salman Road, and only the long ramps climb. The map says which road is above, not how high: these heights are guesses.
        force={710673706: 'ground', **{i: 'ground' for i in (39363758, 39363760, 39363761, 53823321, 53823322)}}, zreq={(592883518, 710673706): -5.4, (710508486, 710673706): -5.4, 710670085: 5.4,   # the ramp of KAFD Ring Road is too short for 6.5 m
            (39363766, 40924152): 4.0, (39363766, 266903611): 4.0},   # King Fahd Road lies in its cut here: a lower bridge will do, so its ramp is still on the ground where the other ramp crosses above
        # Towers from satellite pictures of September 2025, newer than the map (TOWERS_NEW.md): lon, lat, length, width, turn, height. Plan about right, height
        # about 15 per cent off, the turn is a guess: that of the neighbours.
        known={1220645869: ('stone', 26), 1545699806: ('glass', 50), 412921957: ('dark', 45)},   # look and height seen on photos and from above, not measured (TOWERS_NEW.md): two at the foot of Tadawul and SNB, one beside Al Waseel Tower
        boxes=[(46.63740, 24.78470, 35, 30, .39, 160), (46.63620, 24.78750, 38, 18, .39, 115), (46.63420, 24.78865, 30, 25, .39, 150), (46.63760, 24.78190, 45, 40, .39, 110)],
        fetch=[(46.678, 24.6585, 46.7045, 24.6745), (46.669, 24.671, 46.694, 24.697), (46.663, 24.697, 46.687, 24.713), (46.655, 24.713, 46.682, 24.727), (46.645, 24.727, 46.675, 24.742), (46.637, 24.742, 46.667, 24.757), (46.627, 24.757, 46.659, 24.777),
            (46.6225, 24.777, 46.6485, 24.795), (46.6155, 24.795, 46.6415, 24.810), (46.6055, 24.810, 46.6345, 24.8325)]),
    'kafd': dict(ar='كافد', en='KAFD', origin=(46.6405, 24.7640), names=NAMES, side=0, cars=110, zones=[KAFD_ZONE], shops=dict(share=.3, kinds=['cafe', 'cafe', 'market'], rank=9, row=3), look='pif_tower', look_d=(160, 480),
        more=[[(46.6335, 24.7590), (46.6350, 24.7578), (46.6420, 24.7578), (46.6462, 24.7605), (46.6446, 24.7690), (46.6428, 24.7712), (46.6385, 24.7712), (46.6345, 24.7650)]],
        traffic_minor=[KAFD_IN],
        force={710673706: 'ground'}, zreq={(592883518, 710673706): -5.4, (710508486, 710673706): -5.4},
        fetch=[(46.627, 24.752, 46.652, 24.777)]),
    'anas': dict(ar='شارع أنس بن مالك', en='Anas bin Malik Road', origin=(46.6350, 24.8155), names={**NAMES, 'Anas Bin Malik Street': ('شارع أنس بن مالك', 'Anas bin Malik Road'), 'Anas Bin Malik Branch Street': ('شارع أنس بن مالك الفرعي', 'Anas bin Malik Branch Road')},
        spine=('Anas Bin Malik Street', 'primary'), clip_by='lon', clip=(46.6195, 46.6510), side=230, palm=.6, look=(46.6335, 24.8147), look_d=(150, 420),     # the lively part: most mapped shops lie between 46.624 and 46.646 E
        fetch=[(46.6101, 24.7951, 46.6599, 24.8349)]),
    # the hill of At-Turaif, Bujairi and the closed loop of streets around them (research/diriyah.md); the models bring their own hill, the ground is flat
    'diriyah': dict(ar='الدرعية', en='Diriyah', origin=(46.5725, 24.7340), rect=[(-260, -330, 760, 640)], margin=260, palm=1,
        # guesses for the look: Wadi Hanifah is a valley of date palms, the old houses around it are low and sand-coloured
        groves=[dict(way=332193042, d=(10, 95), box=(-560, 120, -4, 620)), dict(way=332193042, d=(10, 80), box=(430, -600, 1000, 20)), dict(p=[(-112, -50), (-30, -122), (60, -132), (150, -198), (236, -234), (318, -246), (350, -236), (406, -130), (470, -150), (560, -330), (400, -420), (180, -380), (-60, -250), (-200, -140)])],
        filler=[dict(p=[(-560, -600), (620, -600), (420, -430), (180, -392), (-70, -262), (-215, -140), (-130, -40), (-125, 100), (-560, 330)], a=.35), dict(p=[(-560, 480), (-40, 330), (-120, 640), (-60, 760), (-560, 900)], a=-.25), dict(p=[(250, 560), (560, 640), (1020, 700), (1020, 900), (100, 900)], a=.27), dict(p=[(620, 230), (1020, 330), (1020, -600), (780, -560), (600, -120), (640, 100)], a=-.7, share=.6)], parked=.3, cars=60, level=dict(kit='najdi'),
        names={**NAMES, **{k: ('طريق الإمام عبدالعزيز بن محمد بن سعود', 'Imam Abdulaziz bin Mohammed bin Saud Road') for k in ("Al Imam Abdul Aziz Bin Muhammed Bin S'aud Street", "Al imam Abdul Aziz Bin Muhammed Bin S'aud")}, 'Alemam Mohamed Bin Masoud': ('طريق الإمام محمد بن سعود', 'Imam Mohammed bin Saud Road')},
        roadnames={332193042: ('طريق وادي حنيفة', 'Wadi Hanifah Road'), 978220429: ('طريق الملك فيصل', 'King Faisal Road')},
        zones=[dict(p=[(46.55, 24.72), (46.60, 24.72), (46.60, 24.75), (46.55, 24.75)], s=['najdi'], h=[7, 8, 8.5, 9.5], low=[4.5, 6, 7, 7.5])], shops=dict(share=.15, kinds=['cafe'], rank=4, row=2),
        traffic_minor=[[(46.5760, 24.7335), (46.5800, 24.7335), (46.5800, 24.7360), (46.5760, 24.7360)]], look=(46.57583, 24.7344), look_d=(110, 330),
        fetch=[(46.5695, 24.7305, 46.5805, 24.7405)]),
    # Prince Mohammed bin Abdulaziz Road (Tahlia) and south of it the piece of King Fahd Road and Olaya Street that leads to Al Faisaliah
    'tahlia': dict(ar='التحلية', en='Tahlia Street', origin=(46.6865, 24.6960), names=NAMES, spine=('Prince Mohammed Bin Abdul Aziz Road', 'secondary'), clip_by='lon', clip=(46.6745, 46.7000), side=210, palm=1,
        more=[[(46.6795, 24.6985), (46.6838, 24.6880), (46.6912, 24.6905), (46.6880, 24.6985)]], places=METRO, look='al_faisaliah', look_d=(330, 720), look_road='Olaya', shops=dict(share=.7, kinds=['cafe', 'cafe', 'cafe', 'market'], rank=4, row=3),
        fetch=[(46.6700, 24.6845, 46.7045, 24.7080)]),
    # the streets of version 1: Olaya, Kingdom Centre and the crossing with Al Urubah Road
    'olaya': dict(ar='العليا', en='Olaya', origin=(46.6765, 24.7112), names=NAMES, rect=[(-470, -480, 330, 480)], places=METRO, look='kingdom_centre', look_d=(220, 480), look_road='Olaya', fetch=[(46.6690, 24.7045, 46.6825, 24.7175)]),
    # Al Sinaiyah, the old industrial quarter: streets and outline are on the map (way 714489386), its buildings are not, so the rows of workshops are invented
    'workshops': dict(ar='الصناعية', en='Al Sinaiyah (old industrial quarter)', origin=(46.7440, 24.6352), names=NAMES, more=[[(46.7374, 24.6303), (46.7374, 24.6397), (46.7509, 24.6401), (46.7511, 24.6325), (46.7465, 24.6313)]], traffic_minor=[[(46.7374, 24.6303), (46.7374, 24.6397), (46.7509, 24.6401), (46.7511, 24.6325), (46.7465, 24.6313)]], street=10.8, parked=.6, cars=170, palm=0, yards=True,
        rows=[dict(p=[(46.7340, 24.6285), (46.7340, 24.6425), (46.7540, 24.6425), (46.7540, 24.6285)], d=17, w=(16, 36), set=5.2, kind='industrial')], zones=[dict(p=[(46.7374, 24.6303), (46.7374, 24.6397), (46.7509, 24.6401), (46.7511, 24.6325), (46.7465, 24.6313)], s=['sandy', 'sandy', 'stone', 'panel'], h=[5.6, 6.2, 7, 8.4], low=[5, 5.6, 6.2])],
        shops=dict(share=.72, kinds=['workshop', 'workshop', 'tyres', 'workshop', 'tyres', 'workshop', 'market', 'cafe'], rank=9, row=3), look=(46.7440, 24.6350), look_d=(150, 420), fetch=[(46.7340, 24.6280, 46.7545, 24.6425)]),
    # Boulevard Riyadh City. The outlines are from the map; its foot streets are opened for cars here (`lay`, moved to the middle between the buildings), and the
    # lake is a lawn with palms around the smaller fountain of the model (guess)
    'boulevard': dict(ar='البوليفارد', en='Boulevard Riyadh City', origin=(46.6035, 24.7675), names=NAMES, poly=[[(-134, -674), (-186, -566), (-215, -480), (-400, -60), (-470, -20), (-445, 90), (-600, 440), (-380, 545), (220, 790), (400, 875), (470, 730), (520, 690), (560, 640), (470, 560), (650, 190), (830, -60), (900, -190), (850, -330), (740, -420), (300, -640), (170, -690), (230, -850), (100, -910), (0, -700)]],
        extra=[dict(p=[(643, -252), (629, -222)], join=[1353183610, 328733360], n=2)],
        cars=80, parked=.3, palm=1, yards=True, nobuild=[1218662285], shade={'boulevard_screens': 19, 'boulevard_fountain': 7}, start=(131.0, 130.0, 2.68), tarmac=[[(-56, 262), (-50, 244), (-20, 226), (0, 211), (15, 202), (40, 193), (63, 184), (78, 172), (82, 160), (80, 146), (70, 140), (45, 147), (20, 161), (3, 164), (-16, 174), (-40, 178), (-68, 189), (-98, 177), (-112, 176), (-114, 214), (-98, 240), (-84, 252), (-66, 262)], [(147, 136), (146.1, 143.6), (143.6, 150.8), (139.6, 157.2), (134.2, 162.6), (127.8, 166.6), (120.6, 169.1), (113, 170), (105.4, 169.1), (98.2, 166.6), (91.8, 162.6), (86.4, 157.2), (82.4, 150.8), (79.9, 143.6), (79, 136), (79.9, 128.4), (82.4, 121.2), (86.4, 114.8), (91.8, 109.4), (98.2, 105.4), (105.4, 102.9), (113, 102), (120.6, 102.9), (127.8, 105.4), (134.2, 109.4), (139.6, 114.8), (143.6, 121.2), (146.1, 128.4)]],
        rows=[dict(m=[(300, -545), (740, -330), (860, -330), (1000, -700), (500, -1050), (150, -950), (150, -640)], d=19, w=(15, 24), set=4, share=.75, kind='house'), dict(m=[(600, 170), (440, 560), (520, 640), (1000, 800), (1000, 0), (830, -110), (760, -120)], d=19, w=(15, 24), set=4, share=.75, kind='house')],   # villas of the quarters beside it: not on the map
        lawn=[[(-128, -160), (-60, -162), (0, -180), (36, -212), (30, -245), (58, -270), (60, -340), (40, -372), (20, -392), (-30, -386), (-85, -318), (-118, -215)]], groves=[dict(p=[(-122, -190), (-70, -172), (-30, -182), (-20, -230), (-60, -232), (-85, -260), (-86, -300), (-112, -222)])],
        zones=[dict(p=[(46.5985, 24.7628), (46.6060, 24.7628), (46.6090, 24.7735), (46.6000, 24.7735)], s=['glass', 'panel', 'dark', 'sandy', 'stone'], h=[8.5, 10, 11, 12.5], low=[5, 6, 7, 8.5])], shops=dict(share=.8, kinds=['cafe', 'cafe', 'market', 'cafe'], rank=9, row=3),
        lay=[dict(p=[(135, 136), (133.9, 142.8), (130.8, 148.9), (125.9, 153.8), (119.8, 156.9), (113, 158), (106.2, 156.9), (100.1, 153.8), (95.2, 148.9), (92.1, 142.8), (91, 136), (92.1, 129.2), (95.2, 123.1), (100.1, 118.2), (106.2, 115.1), (113, 114), (119.8, 115.1), (125.9, 118.2), (130.8, 123.1), (133.9, 129.2), (135, 136)], w=12),
             dict(p=[(110.8, 36.3), (106.1, 35.6), (102.2, 33.3), (99.8, 29.6), (98.5, 25.1), (98.9, 15.8), (100.7, 11.8), (104, 8.9), (108.3, 7.6), (112.9, 7.8), (117.3, 9.4), (120.9, 12.2), (123.5, 16.1), (124.6, 20.6), (124.3, 25.2), (122.5, 29.5), (119.4, 32.9), (115.4, 35.3), (110.8, 36.3)], w=10),
             dict(p=[(88, -69), (80, -58), (68, -59), (60, -70), (64, -83), (76, -87), (87, -80), (88, -69)], w=11),
             dict(p=[(82.9, -242.8), (85, -237.3), (85.2, -231.7), (83.9, -226.2), (78.5, -216.4), (74.7, -212.3), (70, -209.8), (64.5, -208.9), (58.8, -209.3), (53.3, -210.9), (48.3, -214.1), (44.4, -218.4), (41.7, -223.9), (40.6, -229.8), (41, -236), (42.8, -241.8), (46.3, -246.8), (51.1, -250.7), (56.8, -253.3), (62.9, -254.1), (68.9, -253.2), (74.5, -250.9), (79.3, -247.4), (82.9, -242.8)], w=12),
             dict(p=[(58, -415), (66, -405), (66, -392), (58, -381), (45, -377), (32, -383), (26, -396), (28, -409), (39, -418), (52, -419), (58, -415)], w=11),
             dict(p=[(-61, -155), (-53, -145), (-51, -132), (-58, -118), (-72, -111), (-88, -113), (-98, -125), (-100, -141), (-91, -154), (-76, -159), (-61, -155)], w=11),
             dict(p=[(124.5, 243), (122.8, 250.6), (117.9, 256.7), (110.9, 260.1), (103.1, 260.1), (96.1, 256.7), (91.2, 250.6), (89.5, 243), (91.2, 235.4), (96.1, 229.3), (103.1, 225.9), (110.9, 225.9), (117.9, 229.3), (122.8, 235.4), (124.5, 243)], w=9),
             dict(p=[(182, 412), (180.3, 418.5), (175.5, 423.3), (169, 425), (162.5, 423.3), (157.7, 418.5), (156, 412), (157.7, 405.5), (162.5, 400.7), (169, 399), (175.5, 400.7), (180.3, 405.5), (182, 412)], w=9),
             dict(p=[(-3.6, -277), (-5.1, -266.2), (-7.1, -261.1), (-9.8, -256.4), (-17.4, -248.6), (-21.9, -245.6), (-26.9, -243.7), (-42.8, -243.6), (-52.9, -246.2), (-57.4, -248.7), (-65, -255.5), (-70.3, -264.4), (-71.7, -269.3), (-72.4, -279.5), (-69.9, -289.4), (-64.5, -298), (-60.9, -301.5), (-52.5, -307), (-47.7, -308.6), (-32.3, -309.5), (-22.2, -307.8), (-13.5, -301.5), (-7.4, -292.7), (-5.3, -287.7), (-3.6, -277)], w=11),
             dict(p=[(8, 190), (-2.1, 193), (-6.6, 195.6), (-20.8, 210.7), (-46.9, 227.4), (-56.3, 231.7), (-81.3, 239.6), (-86.5, 239.9), (-91.2, 238.1), (-94.6, 234.1), (-106, 210)], w=9, one=True, ar='ساحة الشاشات', en='Screen Street'),
             dict(p=[(-106, 210), (-77.4, 207.1), (-72.5, 206), (-53.4, 198.7), (-28.9, 191.7), (-13.5, 192.5), (3, 188.1), (7.9, 188.3), (8, 190)], w=9, one=True, ar='ساحة الشاشات', en='Screen Street'),
             dict(p=[(8, 190), (10.5, 186.5), (24.2, 178.3), (35.6, 166.9), (49.4, 157.6), (56, 155), (76, 153.5), (92, 143)], w=9, ar='ساحة الشاشات', en='Screen Street'),
             dict(p=[(-106, 210), (-116, 193.7), (-119.1, 184.8), (-120.2, 170.3), (-119, 150)], w=12),
             dict(p=[(118, 115), (117.4, 96), (118.3, 85.5), (130, 50.4), (129.5, 45.4), (121.5, 31)], w=11),
             dict(p=[(99.5, 15), (80, -56)], w=13),
             dict(p=[(77, -86), (84.1, -106.5), (85, -111.4), (84.8, -121.5), (86.2, -126.2), (100.2, -147.1), (104.9, -155.7), (108.2, -164.9), (109.8, -174.5), (108.7, -179.1), (105.8, -183.1), (89.2, -194.8), (74.7, -212.3)], w=11),
             dict(p=[(62.9, -254), (68.2, -295.9), (66.8, -321.4), (61.6, -346.2), (48, -378)], w=11, ar='شارع النافورة', en='Fountain Street'),
             dict(p=[(27, -398), (15.6, -406.3), (7.5, -409.2), (3.4, -409.5), (-5.3, -407.9), (-14.2, -404.4), (-31.1, -394.5), (-38.4, -388.1), (-47.4, -376.4), (-59.2, -354.3), (-73, -333.6), (-90.5, -304.3), (-97.9, -285.8), (-106.5, -251.8), (-117.7, -229.2), (-121.2, -219.9), (-124.2, -205.7), (-124.2, -196), (-123, -186.2), (-117.4, -162.1), (-111.6, -148.8), (-100, -133)], w=11, ar='شارع النافورة', en='Fountain Street'),
             dict(p=[(-53, -140), (-50.4, -144.7), (-46.4, -148.1), (-12.7, -163.9), (9, -177.9), (24.2, -192), (44, -216)], w=11, ar='شارع النافورة', en='Fountain Street'),
             dict(p=[(60, -68), (42.9, -57.6), (24.5, -48.4), (19.5, -47.8), (4.5, -49.5), (-5.3, -48.9), (-38.5, -39.3), (-62.8, -34.1), (-86.4, -26.2), (-110.6, -20), (-120.1, -18.7), (-134.2, -20.1), (-148, -25.2), (-165.5, -34.7), (-186, -49)], w=11),
             dict(p=[(-31, -394), (-36.3, -419.8), (-47, -432)], w=10),
             dict(p=[(109, 158), (111.5, 174), (109, 192), (107.4, 212), (106, 224)], w=10),
             dict(p=[(104, 262), (97.8, 270.1), (93, 279.2), (82.2, 302.4), (76.9, 316.6), (74.8, 326.2), (74.5, 336), (77.6, 350.1), (85.2, 362.2), (92.2, 369.2), (104.2, 378.6), (121.6, 389.2), (158, 408)], w=11),
             dict(p=[(126, 239), (150, 237), (153.3, 244.9), (155.4, 253.6), (155, 258.3), (147, 281.2), (145.2, 300.6), (133.7, 328.5), (122.9, 345.4), (115.9, 358.6), (107, 382)], w=9),
             dict(p=[(168, 400), (177.7, 395), (181.1, 391), (196.6, 358.5), (207.6, 330.3), (247.6, 249.5), (274, 190)], w=12),
             dict(p=[(-3.6, -277), (30, -284), (67.8, -290)], w=14)],
        fetch=[(46.5950, 24.7600, 46.6130, 24.7760)]),
}

# Towers that are built by hand in js/landmarks/<id>.js, with their OpenStreetMap outlines (first one = the tower itself). Ids come from
# research/king_fahd_road.json. Any other OSM building that lies mostly inside these outlines is left out too.
W, REL = 'way', 'relation'
LANDMARKS = {
    'ministry_of_interior': [40870804, 1380326959], 'al_nakhlah': [671450160], 'burj_rafal': [636647624], 'tamkeen': [327896580],
    'king_fahd_national_library': [53447619], 'al_faisaliah': [1445986915], 'hamad': [1380326966], 'al_ibdaa': [1300522076], 'islamic_affairs': [1380326965],
    'boudl_narcissus': [1380326964], 'olaya_tower_2': [1380326962], 'olaya_tower_1': [1380326961], 'al_swailem_hyatt': [1470059608], 'al_anoud_2': [1380326960],
    'al_anoud_1': [1301241780], 'damac_tower_south': [1012414578], 'damac_tower_north': [1012414579], 'burj_damac_hilton': [1012414580],
    'kingdom_centre': [264745922, 264745924, 264745925, 984443070], 'moon_tower': [1304643950], 'sky_gardens_rafal': [1380326950], 'al_majdoul': [1305968730],
    'al_nakheel': [1304839121], 'al_rajhi_bank': [1318599960], 'kafd_parcel_304': [1355137717], 'kafd_conference': [1220645872], 'riyad_bank_hq': [1355137723],
    'snb_hq': [1220645873], 'kafd_wtc': [1355137725, 1355137724], 'crystal_tower_1': [21156111], 'tadawul': [21161092], 'pif_tower': [1318596527], 'kafd_skywalks': [],
    'wyndham_grand': [1355145509], 'kafd_mosque': [1317517403], 'kafd_metro_station': [380080481], 'kafd_parcel_408': [1355137741], 'aramco_tower': [1355137738], 'kafd_parcel_409': [1355137752],
}
