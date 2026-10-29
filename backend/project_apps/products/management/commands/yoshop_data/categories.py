"""
YoSHop Categories Dataset
Contains 10 top-level categories and 27 subcategories for an Ethiopian marketplace.
"""

CATEGORIES_DATA = [
    # =========================================================================
    # Top-Level Categories (name, slug, parent_slug, description, sort_order, featured, image_seed)
    # =========================================================================
    (
        "Fashion & Apparel",
        "fashion-apparel",
        None,
        "Modern clothing, traditional Habesha wear, footwear, and accessories crafted with authentic cotton and leather.",
        1,
        True,
        "habesha-fashion",
    ),
    (
        "Phones & Accessories",
        "phones-accessories",
        None,
        "Latest smartphones, feature phones, protective cases, fast chargers, and mobile accessories.",
        2,
        True,
        "smartphones",
    ),
    (
        "Electronics & Gadgets",
        "electronics-gadgets",
        None,
        "Smart TVs, audio systems, wireless earbuds, smartwatches, and everyday consumer tech.",
        3,
        True,
        "electronics",
    ),
    (
        "Computers & Office",
        "computers-office",
        None,
        "Business laptops, desktop PCs, monitors, printers, networking hardware, and office essentials.",
        4,
        False,
        "laptops",
    ),
    (
        "Home & Living",
        "home-living",
        None,
        "Traditional Ethiopian coffee ceremony sets, home decor, cookware, bedding, and living room furniture.",
        5,
        True,
        "coffee-ceremony",
    ),
    (
        "Groceries & Gourmet Food",
        "groceries-gourmet-food",
        None,
        "Single-origin Ethiopian coffee beans, authentic spices, teff flour, organic honey, and pantry staples.",
        6,
        True,
        "coffee-beans",
    ),
    (
        "Beauty & Personal Care",
        "beauty-personal-care",
        None,
        "Organic black seed oil, skincare, natural perfumes, haircare, and personal hygiene essentials.",
        7,
        False,
        "cosmetics",
    ),
    (
        "Sports & Outdoors",
        "sports-outdoors",
        None,
        "Running shoes, activewear, gym equipment, and outdoor gear inspired by Ethiopia's athletic heritage.",
        8,
        False,
        "running-shoes",
    ),
    (
        "Toys & Games",
        "toys-games",
        None,
        "Educational toys, board games, puzzles, building blocks, and entertainment for children of all ages.",
        9,
        False,
        "toys",
    ),
    (
        "Books & Stationery",
        "books-stationery",
        None,
        "Ethiopian literature, academic textbooks, notebooks, office paper, and premium writing instruments.",
        10,
        False,
        "books",
    ),

    # =========================================================================
    # Subcategories under Fashion & Apparel
    # =========================================================================
    (
        "Traditional Habesha Wear",
        "traditional-habesha-wear",
        "fashion-apparel",
        "Authentic Habesha Kemis, Netela, Gabi, and handwoven cultural attire.",
        1,
        True,
        "traditional-dress",
    ),
    (
        "Men's Clothing",
        "mens-clothing",
        "fashion-apparel",
        "Formal shirts, trousers, jackets, casual t-shirts, and activewear for men.",
        2,
        False,
        "mens-wear",
    ),
    (
        "Women's Clothing",
        "womens-clothing",
        "fashion-apparel",
        "Modern dresses, blouses, skirts, and tailored fashion for women.",
        3,
        False,
        "womens-wear",
    ),
    (
        "Shoes & Footwear",
        "shoes-footwear",
        "fashion-apparel",
        "Genuine Ethiopian leather shoes, casual sneakers, sandals, and boots.",
        4,
        False,
        "leather-shoes",
    ),
    (
        "Bags & Accessories",
        "bags-accessories",
        "fashion-apparel",
        "Ethiopian leather briefcases, totes, messenger bags, and accessories.",
        5,
        False,
        "leather-bags",
    ),

    # =========================================================================
    # Subcategories under Phones & Accessories
    # =========================================================================
    (
        "Smartphones",
        "smartphones",
        "phones-accessories",
        "Flagship and budget Android and iOS smartphones with local warranty.",
        1,
        True,
        "flagship-phone",
    ),
    (
        "Feature Phones",
        "feature-phones",
        "phones-accessories",
        "Durable, long-battery dual-SIM feature phones with torches and FM radios.",
        2,
        False,
        "feature-phone",
    ),
    (
        "Chargers & Cables",
        "chargers-cables",
        "phones-accessories",
        "Fast chargers, high-speed braided USB-C and Lightning cables.",
        3,
        False,
        "fast-chargers",
    ),
    (
        "Cases & Protection",
        "cases-protection",
        "phones-accessories",
        "Heavy-duty protective phone cases and 9H tempered glass screen protectors.",
        4,
        False,
        "phone-cases",
    ),

    # =========================================================================
    # Subcategories under Electronics & Gadgets
    # =========================================================================
    (
        "Audio & Headphones",
        "audio-headphones",
        "electronics-gadgets",
        "Noise-canceling headphones, wireless earbuds, and portable Bluetooth speakers.",
        1,
        True,
        "wireless-headphones",
    ),
    (
        "Smart TVs & Video",
        "smart-tvs-video",
        "electronics-gadgets",
        "Frameless 4K UHD Smart TVs, satellite LED televisions, and projectors.",
        2,
        True,
        "smart-tv",
    ),
    (
        "Wearable Technology",
        "wearable-technology",
        "electronics-gadgets",
        "Smartwatches, fitness bands, and health tracking activity monitors.",
        3,
        False,
        "smartwatch",
    ),

    # =========================================================================
    # Subcategories under Computers & Office
    # =========================================================================
    (
        "Laptops & Notebooks",
        "laptops-notebooks",
        "computers-office",
        "Business laptops, ultrabooks, student notebooks, and performance workstations.",
        1,
        True,
        "business-laptop",
    ),
    (
        "Computer Accessories",
        "computer-accessories",
        "computers-office",
        "Monitors, ergonomic keyboards, silent mice, USB hubs, and cooling pads.",
        2,
        False,
        "computer-mouse",
    ),
    (
        "Storage & Drives",
        "storage-drives",
        "computers-office",
        "High-speed NVMe external portable SSDs and high-capacity flash drives.",
        3,
        False,
        "portable-ssd",
    ),

    # =========================================================================
    # Subcategories under Home & Living
    # =========================================================================
    (
        "Coffee Ceremony Sets",
        "coffee-ceremony-sets",
        "home-living",
        "Authentic black clay Jebena pots, Cini cups, Rekebot trays, and roasting pans.",
        1,
        True,
        "jebena-set",
    ),
    (
        "Home Decor & Art",
        "home-decor-art",
        "home-living",
        "Handwoven Mesobs, Harari wall baskets, Coptic wooden crosses, and pottery.",
        2,
        False,
        "ethiopian-mesob",
    ),
    (
        "Bedding & Linen",
        "bedding-linen",
        "home-living",
        "Pure Ethiopian handwoven cotton Gabi blankets, duvet covers, and sheet sets.",
        3,
        False,
        "cotton-bedding",
    ),
    (
        "Cookware & Kitchen",
        "cookware-kitchen",
        "home-living",
        "Injera electric mitad pans, heavy Doro Wat stewpots, and cutting boards.",
        4,
        False,
        "injera-mitad",
    ),

    # =========================================================================
    # Subcategories under Groceries & Gourmet Food
    # =========================================================================
    (
        "Ethiopian Specialty Coffee",
        "ethiopian-specialty-coffee",
        "groceries-gourmet-food",
        "Single-origin Yirgacheffe, Sidama, Harrar, and Kaffa roasted and raw green beans.",
        1,
        True,
        "yirgacheffe-beans",
    ),
    (
        "Authentic Spices",
        "authentic-spices",
        "groceries-gourmet-food",
        "Handmade Berbere blends, fiery Mitmita, whole Korarima, and Shiro flour.",
        2,
        True,
        "berbere-spice",
    ),
    (
        "Teff & Grains",
        "teff-grains",
        "groceries-gourmet-food",
        "Certified organic white Magna and red Teff flours stone-ground in Bishoftu.",
        3,
        False,
        "teff-flour",
    ),
    (
        "Honey & Preserves",
        "honey-preserves",
        "groceries-gourmet-food",
        "Pure highland white crystallized honey and wild Kaffa rainforest honey.",
        4,
        False,
        "white-honey",
    ),

    # =========================================================================
    # Subcategories under Beauty & Personal Care
    # =========================================================================
    (
        "Traditional Wellness & Oils",
        "traditional-wellness-oils",
        "beauty-personal-care",
        "Pure Ethiopian cold-pressed black seed oil, frankincense resin, and herbal soaps.",
        1,
        True,
        "black-seed-oil",
    ),
    (
        "Skincare & Body",
        "skincare-body",
        "beauty-personal-care",
        "Nilotica shea butter, organic Qasil leaf powder face masks, and rose mist.",
        2,
        False,
        "shea-butter",
    ),
    (
        "Hair Care",
        "hair-care",
        "beauty-personal-care",
        "Natural rosemary oils, Ethiopian wild castor oil, and fortifying scalp elixirs.",
        3,
        False,
        "hair-oil",
    ),

    # =========================================================================
    # Subcategories under Sports & Outdoors
    # =========================================================================
    (
        "Running & Athletics",
        "running-athletics",
        "sports-outdoors",
        "Elite marathon road racing shoes, moisture-wicking singlets, and running caps.",
        1,
        True,
        "marathon-shoes",
    ),
    (
        "Fitness & Gym",
        "fitness-gym",
        "sports-outdoors",
        "Hex dumbbells, thick non-slip yoga mats, speed ropes, and resistance bands.",
        2,
        False,
        "gym-weights",
    ),

    # =========================================================================
    # Subcategories under Toys & Games
    # =========================================================================
    (
        "Educational Toys",
        "educational-toys",
        "toys-games",
        "Amharic Fidel alphabet puzzle blocks, shape sorters, and geography maps.",
        1,
        True,
        "wooden-blocks",
    ),
    (
        "Board Games & Puzzles",
        "board-games-puzzles",
        "toys-games",
        "Authentic carved olive wood Gebeta (Mancala) games and wildlife jigsaw puzzles.",
        2,
        False,
        "gebeta-board",
    ),

    # =========================================================================
    # Subcategories under Books & Stationery
    # =========================================================================
    (
        "Ethiopian Literature",
        "ethiopian-literature",
        "books-stationery",
        "Classic Ethiopian fiction novels, historical chronicles, and cookbooks.",
        1,
        True,
        "amharic-books",
    ),
    (
        "School & Office Supplies",
        "school-office-supplies",
        "books-stationery",
        "Addis leather refillable journals, spiral notebooks, gel pens, and calligraphy sets.",
        2,
        False,
        "leather-journal",
    ),
]
