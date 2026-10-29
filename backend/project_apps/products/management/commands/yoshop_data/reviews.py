"""
YoSHop Reviews & Seed Customers Dataset
Contains verified demo customer accounts and realistic product reviews.
"""

SEED_CUSTOMERS = [
    {
        "email": "abebe.b@yoshop.et",
        "full_name": "Abebe Bikila",
        "password": "DemoPassword123!",
    },
    {
        "email": "tigist.a@yoshop.et",
        "full_name": "Tigist Assefa",
        "password": "DemoPassword123!",
    },
    {
        "email": "dawit.h@yoshop.et",
        "full_name": "Dawit Haile",
        "password": "DemoPassword123!",
    },
    {
        "email": "selam.d@yoshop.et",
        "full_name": "Selamawit Desta",
        "password": "DemoPassword123!",
    },
    {
        "email": "kidus.y@yoshop.et",
        "full_name": "Kidus Yohannes",
        "password": "DemoPassword123!",
    },
    {
        "email": "bethlehem.t@yoshop.et",
        "full_name": "Bethlehem Tilahun",
        "password": "DemoPassword123!",
    },
    {
        "email": "mahlet.g@yoshop.et",
        "full_name": "Mahlet Gebre",
        "password": "DemoPassword123!",
    },
    {
        "email": "yonas.k@yoshop.et",
        "full_name": "Yonas Kassa",
        "password": "DemoPassword123!",
    },
]

# (product_slug, customer_email, rating, comment, is_approved)
REVIEWS_DATA = [
    (
        "royal-habesha-kemis-gold-tibeb",
        "selam.d@yoshop.et",
        5,
        "Absolutely gorgeous dress! The handwoven cotton feels lightweight and the golden Tibeb embroidery shines beautifully for Timket festivities. Highly recommend!",
        True,
    ),
    (
        "royal-habesha-kemis-gold-tibeb",
        "tigist.a@yoshop.et",
        5,
        "Exquisite craftsmanship. The fit was true to size and the Netela scarf included was top quality.",
        True,
    ),
    (
        "men-traditional-shema-shirt-gabi",
        "dawit.h@yoshop.et",
        5,
        "Authentic Shema weaving and comfortable for church or holiday gatherings. Delivered within 24 hours in Addis.",
        True,
    ),
    (
        "handcrafted-anbessa-leather-boots",
        "yonas.k@yoshop.et",
        5,
        "Classic Ethiopian leather boots. Durable sole, stylish look, and extremely comfortable once broken in.",
        True,
    ),
    (
        "handcrafted-anbessa-leather-boots",
        "abebe.b@yoshop.et",
        4,
        "Great quality full-grain leather. A little stiff on day one but molded to my feet quickly.",
        True,
    ),
    (
        "yirgacheffe-single-origin-coffee-beans",
        "kidus.y@yoshop.et",
        5,
        "Unbeatable jasmine floral notes and citrus acidity. Easily the best roast I have brewed this year. Perfect for Chemex or Jebena.",
        True,
    ),
    (
        "yirgacheffe-single-origin-coffee-beans",
        "mahlet.g@yoshop.et",
        5,
        "Fresh roast date stamped on the bag. The aroma filled the entire kitchen as soon as I opened the seal.",
        True,
    ),
    (
        "sidama-artisan-medium-roast-coffee",
        "abebe.b@yoshop.et",
        5,
        "Rich berry undertones with a smooth chocolate finish. A staple for our morning coffee ritual.",
        True,
    ),
    (
        "clay-jebena-coffee-ceremony-set",
        "tigist.a@yoshop.et",
        5,
        "Authentic black clay Jebena with 6 Cini cups and Rekebot stand. Made our Sunday family Buna ceremony feel special.",
        True,
    ),
    (
        "clay-jebena-coffee-ceremony-set",
        "bethlehem.t@yoshop.et",
        4,
        "Very well packaged with bubble wrap. One cup had a slight rough edge on the base, but the Jebena itself pours cleanly without dripping.",
        True,
    ),
    (
        "artisan-berbere-spice-blend",
        "selam.d@yoshop.et",
        5,
        "The flavor profile is authentic sun-dried chili with korarima, garlic, and ginger. Made the best Doro Wat for Meskel!",
        True,
    ),
    (
        "pure-organic-teff-flour-magna",
        "mahlet.g@yoshop.et",
        5,
        "Finely ground white Magna teff. Fermented beautifully into fluffy, spongy Injera with plenty of eyes (ayen).",
        True,
    ),
    (
        "samsung-galaxy-s24-ultra",
        "dawit.h@yoshop.et",
        5,
        "Stunning display and 200MP camera. Battery easily lasts 1.5 days on 4G/5G in Addis. Fast delivery by YoSHop.",
        True,
    ),
    (
        "samsung-galaxy-s24-ultra",
        "yonas.k@yoshop.et",
        5,
        "The S-Pen is so practical for taking notes. Original sealed box with warranty.",
        True,
    ),
    (
        "apple-iphone-15-pro-max",
        "kidus.y@yoshop.et",
        5,
        "Natural Titanium finish looks incredible. Action button and USB-C make it a worthwhile upgrade.",
        True,
    ),
    (
        "sony-wh1000xm5-noise-canceling-headphones",
        "abebe.b@yoshop.et",
        5,
        "Best noise cancellation available. Blocks out street noise and office distractions completely.",
        True,
    ),
    (
        "anker-powercore-20000-power-bank",
        "yonas.k@yoshop.et",
        5,
        "Lifesaver during power outages. Charges my phone 4 to 5 times on a single charge.",
        True,
    ),
    (
        "entoto-marathon-running-shoes",
        "abebe.b@yoshop.et",
        5,
        "Incredible cushion for long-distance training at altitude. Breathable mesh and resilient foam midsole.",
        True,
    ),
    (
        "sheba-virgin-black-seed-oil",
        "selam.d@yoshop.et",
        5,
        "Cold-pressed and unrefined. Strong, authentic Habesha Tikur Azmud aroma and taste. Excellent for immune health.",
        True,
    ),
    (
        "hp-probook-450-g10-core-i7",
        "dawit.h@yoshop.et",
        4,
        "Fast performance for programming and multitasking. Solid build quality and good keyboard travel.",
        True,
    ),
    (
        "addis-leather-executive-briefcase",
        "kidus.y@yoshop.et",
        5,
        "Real Ethiopian pull-up leather with heavy brass buckles. Carries my 15-inch laptop and documents with room to spare.",
        True,
    ),
    (
        "handwoven-gabi-blanket-four-fold",
        "bethlehem.t@yoshop.et",
        5,
        "Warm, soft, and authentic four-layer woven cotton. Keeps you cozy during cold rainy months.",
        True,
    ),
]
