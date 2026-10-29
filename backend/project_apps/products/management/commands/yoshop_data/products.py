"""
YoSHop Realistic Product Catalog Dataset
Combines Part 1 and Part 2 to provide 89 curated products across 10 categories
with authentic Ethiopian merchandise, variants, SKUs, inventory, and ETB pricing.
"""

from .products_part1 import PRODUCTS_PART1
from .products_part2 import PRODUCTS_PART2

PRODUCTS_DATA = PRODUCTS_PART1 + PRODUCTS_PART2
