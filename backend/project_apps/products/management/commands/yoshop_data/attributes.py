"""
YoSHop Attributes & Values Dataset
Defines core attributes (Brand, Size, Color, Storage, RAM, Weight, Material, etc.)
and their corresponding attribute values with sort order.
"""

ATTRIBUTES_DATA = [
    (
        "Brand",
        [
            ("Addis Leather", True, 1),
            ("Habesha Crafts", False, 2),
            ("Buna Heritage", False, 3),
            ("Anbessa Shoes", False, 4),
            ("Sheba Organics", False, 5),
            ("Entoto Athletics", False, 6),
            ("EthioTech", False, 7),
            ("Awash Electronics", False, 8),
            ("Rift Valley Spices", False, 9),
            ("Zara Collection", False, 10),
            ("Samsung", False, 11),
            ("Apple", False, 12),
            ("Sony", False, 13),
            ("HP", False, 14),
            ("Anker", False, 15),
            ("Nike", False, 16),
            ("TefMaster", False, 17),
        ],
    ),
    (
        "Color",
        [
            ("White / Traditional Tibeb", True, 1),
            ("Black", False, 2),
            ("Navy Blue", False, 3),
            ("Charcoal Grey", False, 4),
            ("Olive Green", False, 5),
            ("Crimson Red", False, 6),
            ("Natural Tan", False, 7),
            ("Deep Brown", False, 8),
            ("Golden Yellow", False, 9),
            ("Silver / White", False, 10),
            ("Space Grey", False, 11),
        ],
    ),
    (
        "Size",
        [
            ("XS", False, 1),
            ("S", False, 2),
            ("M", True, 3),
            ("L", False, 4),
            ("XL", False, 5),
            ("XXL", False, 6),
            ("Standard Free Size", False, 7),
        ],
    ),
    (
        "Shoe Size",
        [
            ("39 EU", False, 1),
            ("40 EU", False, 2),
            ("41 EU", True, 3),
            ("42 EU", False, 4),
            ("43 EU", False, 5),
            ("44 EU", False, 6),
        ],
    ),
    (
        "Storage",
        [
            ("64 GB", False, 1),
            ("128 GB", True, 2),
            ("256 GB", False, 3),
            ("512 GB", False, 4),
            ("1 TB", False, 5),
        ],
    ),
    (
        "RAM",
        [
            ("4 GB", False, 1),
            ("6 GB", False, 2),
            ("8 GB", True, 3),
            ("12 GB", False, 4),
            ("16 GB", False, 5),
            ("32 GB", False, 6),
        ],
    ),
    (
        "Net Weight",
        [
            ("250 g", False, 1),
            ("500 g", True, 2),
            ("1 kg", False, 3),
            ("2 kg", False, 4),
            ("5 kg", False, 5),
            ("25 kg", False, 6),
        ],
    ),
    (
        "Roast Level",
        [
            ("Light Roast", False, 1),
            ("Medium Roast", True, 2),
            ("Dark Roast", False, 3),
            ("Raw Green Beans", False, 4),
        ],
    ),
    (
        "Material",
        [
            ("100% Ethiopian Handwoven Cotton", True, 1),
            ("Full-Grain Ethiopian Cowhide Leather", False, 2),
            ("Traditional Hand-Molded Clay", False, 3),
            ("Anodized Aluminum", False, 4),
            ("Stainless Steel", False, 5),
            ("Organic Cotton & Linen Blend", False, 6),
        ],
    ),
]
