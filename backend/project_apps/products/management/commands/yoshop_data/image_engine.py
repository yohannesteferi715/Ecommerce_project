"""
YoSHop Cloudinary Image Engine
Handles intelligent, idempotent image sourcing, generation, and Cloudinary upload.
Features:
- Checks if asset already exists in Cloudinary before uploading (prevents duplicates)
- Downloads legitimate, high-resolution product photography from curated open sources
- Graceful offline fallback to generated studio mockup images using Pillow
- Strict folder structure: yoshop/categories/{slug} and yoshop/products/{cat}/{slug}/
- Support for dry-run and skip-images flags
"""

import io
import urllib.request
import urllib.error
import logging
from typing import Optional, Tuple

import cloudinary
import cloudinary.uploader
import cloudinary.api
from cloudinary.exceptions import NotFound
from PIL import Image, ImageDraw

logger = logging.getLogger(__name__)

# Curated direct URLs for realistic Ethiopian & international products
CATEGORY_IMAGE_URLS = {
    "fashion-apparel": "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&q=80",
    "traditional-habesha-wear": "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&q=80",
    "mens-clothing": "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&q=80",
    "womens-clothing": "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&q=80",
    "shoes-footwear": "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80",
    "bags-accessories": "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    "phones-accessories": "https://images.unsplash.com/photo-1511707171634-5f897ff02560?w=800&q=80",
    "smartphones": "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=800&q=80",
    "feature-phones": "https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&q=80",
    "chargers-cables": "https://images.unsplash.com/photo-1622445262464-84b14e32355f?w=800&q=80",
    "cases-protection": "https://images.unsplash.com/photo-1601784551446-20c9e07cdbdb?w=800&q=80",
    "electronics-gadgets": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    "audio-headphones": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
    "smart-tvs-video": "https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=800&q=80",
    "wearable-technology": "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
    "computers-office": "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=800&q=80",
    "laptops-notebooks": "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=800&q=80",
    "computer-accessories": "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80",
    "storage-drives": "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=800&q=80",
    "home-living": "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&q=80",
    "coffee-ceremony-sets": "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&q=80",
    "home-decor-art": "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?w=800&q=80",
    "bedding-linen": "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=800&q=80",
    "cookware-kitchen": "https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=800&q=80",
    "groceries-gourmet-food": "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=800&q=80",
    "ethiopian-specialty-coffee": "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&q=80",
    "authentic-spices": "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=800&q=80",
    "teff-grains": "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800&q=80",
    "honey-preserves": "https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=800&q=80",
    "beauty-personal-care": "https://images.unsplash.com/photo-1608248597359-5975549efdf9?w=800&q=80",
    "traditional-wellness-oils": "https://images.unsplash.com/photo-1608248597359-5975549efdf9?w=800&q=80",
    "skincare-body": "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&q=80",
    "hair-care": "https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=800&q=80",
    "sports-outdoors": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80",
    "running-athletics": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80",
    "fitness-gym": "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=800&q=80",
    "toys-games": "https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=800&q=80",
    "educational-toys": "https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=800&q=80",
    "board-games-puzzles": "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=800&q=80",
    "books-stationery": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&q=80",
    "ethiopian-literature": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&q=80",
    "school-office-supplies": "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=800&q=80",
}


class CloudinaryImageEngine:
    """Manages idempotent image seeding to Cloudinary."""

    def __init__(self, stdout=None, stderr=None, verbosity=1):
        self.stdout = stdout
        self.stderr = stderr
        self.verbosity = verbosity
        self.checked_assets = set()
        self.uploaded_count = 0
        self.skipped_count = 0
        self.error_count = 0

    def log(self, message: str, level: int = 1):
        if self.stdout and self.verbosity >= level:
            self.stdout.write(message)

    def log_err(self, message: str):
        if self.stderr:
            self.stderr.write(message)
        else:
            logger.error(message)

    def asset_exists(self, public_id: str) -> bool:
        """Check if an asset already exists in Cloudinary to avoid redundant uploads."""
        if public_id in self.checked_assets:
            return True
        try:
            cloudinary.api.resource(public_id)
            self.checked_assets.add(public_id)
            return True
        except NotFound:
            return False
        except Exception as e:
            # If network error or API error, log and return False
            return False

    def generate_placeholder_image(self, title: str, category: str, bg_color: Tuple[int, int, int] = (248, 249, 250)) -> bytes:
        """Generate a clean, high-resolution product mockup canvas using Pillow."""
        width, height = 800, 800
        image = Image.new("RGB", (width, height), color=bg_color)
        draw = ImageDraw.Draw(image)

        # Draw elegant borders and accent bars (Ethiopian heritage green/yellow/red subtle trim)
        draw.rectangle([(24, 24), (width - 24, height - 24)], outline=(226, 232, 240), width=4)
        
        # Subtle header badge
        draw.rectangle([(30, 30), (width - 30, 75)], fill=(15, 23, 42))
        draw.text((45, 45), "YoSHop Ethiopian Marketplace", fill=(255, 255, 255))
        
        # Ethiopian tri-color accent strip
        accent_y = 75
        draw.rectangle([(30, accent_y), (width // 3, accent_y + 4)], fill=(7, 137, 48))       # Green
        draw.rectangle([(width // 3, accent_y), (2 * width // 3, accent_y + 4)], fill=(254, 213, 0)) # Yellow
        draw.rectangle([(2 * width // 3, accent_y), (width - 30, accent_y + 4)], fill=(218, 18, 26)) # Red

        # Category pill
        draw.rectangle([(60, 140), (60 + len(category) * 12 + 40, 180)], fill=(241, 245, 249), outline=(203, 213, 225))
        draw.text((80, 152), category.upper(), fill=(71, 85, 105))

        # Main product title box
        draw.text((60, 240), title[:45], fill=(15, 23, 42))
        if len(title) > 45:
            draw.text((60, 275), title[45:90], fill=(15, 23, 42))

        # Decorative studio centerpiece frame
        draw.rounded_rectangle([(150, 340), (650, 680)], radius=16, fill=(255, 255, 255), outline=(226, 232, 240), width=2)
        draw.text((310, 500), "YoSHop Official Asset", fill=(148, 163, 184))

        # Footer security seal
        draw.text((60, 740), "Authentic Merchandise • Verified Quality • Addis Ababa, Ethiopia", fill=(100, 116, 139))

        buffer = io.BytesIO()
        image.save(buffer, format="JPEG", quality=88, optimize=True)
        return buffer.getvalue()

    def fetch_image_data(self, category_slug: str, title: str) -> bytes:
        """Fetch real product photo from remote source or fallback to generated canvas."""
        url = CATEGORY_IMAGE_URLS.get(category_slug)
        if url:
            try:
                req = urllib.request.Request(
                    url,
                    headers={"User-Agent": "YoSHop-Seed-System/1.0"},
                )
                with urllib.request.urlopen(req, timeout=4) as response:
                    if response.status == 200:
                        data = response.read()
                        if len(data) > 1000:
                            return data
            except Exception as e:
                self.log(f"    (Remote download notice for {category_slug}: using fallback studio canvas)", level=2)

        # Fallback to Pillow studio mock
        return self.generate_placeholder_image(title=title, category=category_slug)

    def upload_image(
        self,
        public_id: str,
        title: str,
        category_slug: str,
        dry_run: bool = False,
        skip_images: bool = False,
    ) -> Optional[str]:
        """
        Idempotently ensure an image is uploaded to Cloudinary.
        Returns the public_id string on success, or None if skipped/failed.
        """
        if skip_images:
            return None

        # Check existing asset
        if self.asset_exists(public_id):
            self.skipped_count += 1
            self.log(f"  [Cloudinary] Existing asset found: {public_id}", level=2)
            return public_id

        if dry_run:
            self.log(f"  [Dry-Run] Would upload asset to Cloudinary: {public_id}", level=2)
            return public_id

        try:
            image_bytes = self.fetch_image_data(category_slug, title)
            # Upload buffer directly to Cloudinary
            upload_result = cloudinary.uploader.upload(
                image_bytes,
                public_id=public_id,
                overwrite=False,
                resource_type="image",
            )
            self.uploaded_count += 1
            self.checked_assets.add(public_id)
            self.log(f"  [Cloudinary] Uploaded: {public_id}", level=2)
            return public_id
        except Exception as e:
            self.error_count += 1
            self.log_err(f"  [Cloudinary Error] Failed to upload {public_id}: {e}")
            return None
